// Original minimal ISO-BMFF muxer for constant-rate AVC video (no B-frames).
const bytes=(...v)=>new Uint8Array(v);
const ascii=s=>bytes(...[...s].map(c=>c.charCodeAt(0)));
const u16=n=>bytes((n>>>8)&255,n&255);
const u32=n=>bytes((n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255);
const zero=n=>new Uint8Array(n);
const join=(...a)=>{const out=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let k=0;for(const x of a){out.set(x,k);k+=x.length}return out};
const box=(n,...a)=>{const payload=join(...a);return join(u32(payload.length+8),ascii(n),payload)};
const full=(n,flags,...a)=>box(n,u32(flags),...a);
const matrix=join(u32(65536),zero(4),zero(4),zero(4),u32(65536),zero(4),zero(4),zero(4),u32(1073741824));
function mux(samples,avcc,w,h,fps,audio=null){
 const timeScale=24000,delta=timeScale/fps,duration=samples.length*delta;
 const ftyp=box('ftyp',ascii('isom'),u32(512),ascii('isomiso2avc1mp41'));
 const videoBytes=samples.reduce((n,x)=>n+x.data.length,0),audioBytes=audio?.samples.reduce((n,x)=>n+x.data.length,0)||0;const mdatHeader=join(u32(8+videoBytes+audioBytes),ascii('mdat'));
 const mvhd=full('mvhd',0,zero(8),u32(timeScale),u32(duration),u32(65536),u16(256),zero(10),matrix,zero(24),u32(audio?3:2));
 const tkhd=full('tkhd',7,zero(8),u32(1),zero(4),u32(duration),zero(8),zero(8),matrix,u32(w*65536),u32(h*65536));
 const mdhd=full('mdhd',0,zero(8),u32(timeScale),u32(duration),u16(0x55c4),zero(2));
 const hdlr=full('hdlr',0,zero(4),ascii('vide'),zero(12),ascii('M2 Video'),zero(1));
 const vmhd=full('vmhd',1,zero(8));
 const dinf=box('dinf',full('dref',0,u32(1),full('url ',1)));
 const visual=join(zero(6),u16(1),zero(16),u16(w),u16(h),u32(0x00480000),u32(0x00480000),zero(4),u16(1),zero(32),u16(24),u16(0xffff));
 const stsd=full('stsd',0,u32(1),box('avc1',visual,box('avcC',avcc)));
 const stts=full('stts',0,u32(1),u32(samples.length),u32(delta));
 const stsc=full('stsc',0,u32(1),u32(1),u32(samples.length),u32(1));
 const stsz=full('stsz',0,zero(4),u32(samples.length),...samples.map(x=>u32(x.data.length)));
 const stco=full('stco',0,u32(1),u32(ftyp.length+mdatHeader.length));
 const keys=samples.map((x,i)=>x.key?i+1:0).filter(Boolean);
 const stss=full('stss',0,u32(keys.length),...keys.map(u32));
 const stbl=box('stbl',stsd,stts,stsc,stsz,stco,stss);
 const audioTrack=audio?makeAudioTrack(audio,duration,ftyp.length+mdatHeader.length+videoBytes,dinf):zero(0);
 const moov=box('moov',mvhd,box('trak',tkhd,box('mdia',mdhd,hdlr,box('minf',vmhd,dinf,stbl))),audioTrack);
 return new Blob([ftyp,mdatHeader,...samples.map(x=>x.data),...(audio?.samples.map(x=>x.data)||[]),moov],{type:'video/mp4'});
}
function makeAudioTrack(audio,videoDuration,offset,dinf){
 const {samples,config,rate}=audio, mediaDuration=samples.length*1024;
 const tkhd=full('tkhd',7,zero(8),u32(2),zero(4),u32(videoDuration),zero(8),zero(4),u16(256),zero(2),matrix,zero(8));
 const mdhd=full('mdhd',0,zero(8),u32(rate),u32(mediaDuration),u16(0x55c4),zero(2));
 const hdlr=full('hdlr',0,zero(4),ascii('soun'),zero(12),ascii('M2 Audio'),zero(1));
 const smhd=full('smhd',0,zero(4));
 const desc=(tag,...parts)=>{let data=join(...parts);if(data.length>=128)throw Error('Descriptor AAC demasiado largo');return join(bytes(tag,data.length),data)};
 const esds=full('esds',0,desc(3,u16(2),bytes(0),desc(4,bytes(0x40,0x15),zero(3),u32(160000),u32(160000),desc(5,config)),desc(6,bytes(2))));
 const mp4a=box('mp4a',zero(6),u16(1),zero(8),u16(2),u16(16),zero(4),u32(rate*65536),esds);
 const stbl=box('stbl',full('stsd',0,u32(1),mp4a),full('stts',0,u32(1),u32(samples.length),u32(1024)),full('stsc',0,u32(1),u32(1),u32(samples.length),u32(1)),full('stsz',0,zero(4),u32(samples.length),...samples.map(x=>u32(x.data.length))),full('stco',0,u32(1),u32(offset)));
 const priming=Math.max(0,Math.round(-samples[0].timestamp*rate/1e6));
 const edts=box('edts',full('elst',0,u32(1),u32(videoDuration),u32(priming),u16(1),u16(0)));
 return box('trak',tkhd,edts,box('mdia',mdhd,hdlr,box('minf',smhd,dinf,stbl)));
}
async function encodeAudio(audioInput,duration){
 if(!globalThis.AudioEncoder)throw Error('No está disponible el codificador AAC. Exporta sin audio y mezcla después.');
 const rate=48000,n=Math.round(duration*rate);
 let pcm;
 if(audioInput&&typeof audioInput.getChannelData==='function'){
  pcm=audioInput;
 }else{
  const ctx=new OfflineAudioContext(2,n,rate);
  const source=await ctx.decodeAudioData(await audioInput.arrayBuffer());
  const node=ctx.createBufferSource();node.buffer=source;node.connect(ctx.destination);node.start();
  pcm=await ctx.startRendering();
 }
 const left=pcm.getChannelData(0),right=pcm.numberOfChannels>1?pcm.getChannelData(1):left;
 const total=Math.min(n,left.length);
 const cfg={codec:'mp4a.40.2',sampleRate:rate,numberOfChannels:2,bitrate:160000};
 if(!(await AudioEncoder.isConfigSupported(cfg)).supported)throw Error('AAC no disponible en este navegador.');
 const samples=[];let error=null,config=bytes(0x11,0x90);
 const enc=new AudioEncoder({output:(chunk,m)=>{const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);samples.push({data,timestamp:chunk.timestamp});if(m?.decoderConfig?.description)config=new Uint8Array(m.decoderConfig.description)},error:e=>error=e});
 enc.configure(cfg);
 try{for(let start=0;start<total;start+=1024){if(error)throw error;const count=Math.min(1024,total-start),data=new Float32Array(2048);data.set(left.subarray(start,start+count),0);data.set(right.subarray(start,start+count),1024);const frame=new AudioData({format:'f32-planar',sampleRate:rate,numberOfFrames:1024,numberOfChannels:2,timestamp:Math.round(start*1e6/rate),data});enc.encode(frame);frame.close();if(enc.encodeQueueSize>16)await enc.flush()}await enc.flush();if(error)throw error;if(!samples.length)throw Error('Audio vacío');return {samples,config,rate}}finally{enc.close()}
}
async function chooseVideoConfig(canvas,base,preferGPU){
 // Prove that the real dimensions produce ordered AVC before a long export.
 if(preferGPU){
  const candidate={...base,hardwareAcceleration:'prefer-hardware'};
  let probe;
  try{
   if((await VideoEncoder.isConfigSupported(candidate)).supported){
    const timestamps=[];let error=null,hasAvcc=false;
    probe=new VideoEncoder({output:(chunk,meta)=>{timestamps.push(chunk.timestamp);if(meta?.decoderConfig?.description)hasAvcc=true;},error:e=>{error=e;}});
    probe.configure(candidate);
    for(let i=0;i<3;i++){const frame=new VideoFrame(canvas,{timestamp:Math.round(i*1e6/base.framerate)});try{probe.encode(frame,{keyFrame:i===0})}finally{frame.close()}}
    await probe.flush();
    if(!error&&hasAvcc&&timestamps.length===3&&timestamps.every((t,i)=>!i||t>timestamps[i-1]))return candidate;
   }
  }catch{}finally{if(probe&&probe.state!=='closed')probe.close()}
 }
 if(!(await VideoEncoder.isConfigSupported(base)).supported)throw Error('Encoder H.264 no disponible.');
 return base;
}
export async function exportDeterministic(engine,duration,progress=()=>{},fps=24,audioFile=null,startTime=0){
 const canvas=engine.canvas,w=canvas.width,h=canvas.height;
 if(!globalThis.VideoEncoder)throw Error('WebCodecs no disponible; utiliza Chrome/Edge actualizado.');
 const base={codec:'avc1.42002a',width:w,height:h,framerate:fps,bitrate:6500000,latencyMode:'realtime',avc:{format:'avc'}};
 const config=await chooseVideoConfig(canvas,base,engine.config?.metadata?.m2UnifiedRig?.visualBackend==='gpu');engine.lastExportEncoderPreference=config.hardwareAcceleration??'default';
 let avcc=null,error=null;const samples=[];
 const encoder=new VideoEncoder({output:(chunk,metadata)=>{const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);samples.push({data,key:chunk.type==='key',timestamp:chunk.timestamp});if(metadata?.decoderConfig?.description)avcc=new Uint8Array(metadata.decoderConfig.description)},error:e=>{error=e}});
 encoder.configure(config);const count=Math.max(1,Math.round(duration*fps));
 try{for(let i=0;i<count;i++){
  if(error)throw error;engine.renderAt(startTime+i/fps);
  const timestamp=Math.round(i*1000000/fps),frame=new VideoFrame(canvas,{timestamp,duration:Math.round((i+1)*1000000/fps)-timestamp});
  encoder.encode(frame,{keyFrame:i%(fps*2)===0});frame.close();
  while(encoder.encodeQueueSize>5){await new Promise(r=>setTimeout(r,5));if(error)throw error}
  if(i%4===0){progress(i/count,i,count);await new Promise(r=>setTimeout(r,0))}
 }await encoder.flush();if(error)throw error;if(!avcc||samples.length!==count)throw Error('Codificación incompleta: '+samples.length+'/'+count);
 if(samples.some((x,i)=>i&&x.timestamp<samples[i-1].timestamp))throw Error('El encoder reordenó fotogramas.');
 const audio=audioFile?await encodeAudio(audioFile,count/fps):null;progress(1,count,count);return mux(samples,avcc,w,h,fps,audio);
 }finally{encoder.close()}
}

function srtTime(sec){
 const ms=Math.max(0,Math.round(sec*1000));
 const hh=String(Math.floor(ms/3600000)).padStart(2,'0');
 const mm=String(Math.floor((ms%3600000)/60000)).padStart(2,'0');
 const ss=String(Math.floor((ms%60000)/1000)).padStart(2,'0');
 const rem=String(ms%1000).padStart(3,'0');
 return `${hh}:${mm}:${ss},${rem}`;
}

export function exportSrt(project){
 const lines=[];
 let idx=1;
 const overlays=(project.events??[]).filter(e=>['interrupt','silence'].includes(e.type));
 const entries=[];
 for(const q of project.captions??[]){
  const active=overlays.filter(e=>e.start<q.end&&e.end>q.start);
  const times=[q.start,...new Set(active.flatMap(e=>[e.start,e.end]).filter(t=>t>q.start&&t<q.end)),q.end].sort((a,b)=>a-b);
  for(let i=1;i<times.length;i++){
   const start=times[i-1],end=times[i];
   const now=active.filter(e=>e.start<=start&&start<e.end);
   if(now.some(e=>e.type==='silence'))continue;
   const interrupt=now.at(-1);
   entries.push({start,end,speaker:interrupt?.actor??q.speaker,text:interrupt?.text||q.text});
  }
  entries.push(...(q.subDialogue??[]));
 }
 for(const {text,speaker,start,end} of entries.sort((a,b)=>a.start-b.start)){
  const txt=String(text??'').trim();
  if(!txt||start>=end)continue;
  const name=project.characters?.[speaker]?.name;
  lines.push(`${idx++}\n${srtTime(start)} --> ${srtTime(end)}\n${name?name+': ':''}${txt}\n`);
 }
 return lines.join('\n');
}
