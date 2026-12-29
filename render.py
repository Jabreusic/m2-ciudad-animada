"""Render original procedural scene to deterministic MP4 frames via Playwright/FFmpeg.
Usage: python render.py --format vertical --output demo.mp4 --fps 24
You can pass --project project.json, an optional authorized local --audio WAV,
and --wav-dir ./voces to feed real per-cue/interrupt WAV envelopes for exact lip-sync.
"""
import argparse,base64,http.server,json,math,os,pathlib,struct,subprocess,threading,time,wave
HERE=pathlib.Path(__file__).resolve().parent

def compute_wav_envelope(wav_path,env_fps=30):
 """Compute 30 Hz RMS + ZCR envelope matching src/dubbing.js computeEnvelope."""
 with wave.open(str(wav_path),'rb') as wf:
  ch=wf.getnchannels();sw=wf.getsampwidth();sr=wf.getframerate();nframes=wf.getnframes()
  raw=wf.readframes(nframes)
 if sw!=2 or nframes<=0 or sr<=0:
  return None
 total_samples=nframes*ch
 vals=struct.unpack('<'+str(total_samples)+'h',raw)
 mono=[vals[i*ch]/32768.0 for i in range(nframes)]
 hop=max(1,int(sr/env_fps))
 frames=max(1,math.ceil(nframes/hop))
 env=[];zcr=[];peak=0.0
 for f in range(frames):
  s=f*hop;e=min(nframes,s+hop);ln=max(1,e-s)
  sq=0.0;cross=0
  for i in range(s,e):
   v=mono[i];sq+=v*v
   if i>s and ((v>=0.0)!=(mono[i-1]>=0.0)):
    cross+=1
  rms=math.sqrt(sq/ln)
  env.append(rms)
  if rms>peak:peak=rms
  zcr.append(round(cross/ln,4))
 norm=max(0.04,peak)
 env=[round(min(1.0,(v/norm)**0.72),4) for v in env]
 return {'id':wav_path.stem,'envelope':env,'zcr':zcr,'duration':round(nframes/sr,4)}

def main():
 from playwright.sync_api import sync_playwright
 p=argparse.ArgumentParser();p.add_argument('--format',choices=('vertical','horizontal'),default='vertical');p.add_argument('--output',default='demo.mp4');p.add_argument('--fps',type=int,default=24);p.add_argument('--project');p.add_argument('--audio');p.add_argument('--wav-dir');p.add_argument('--preview',action='store_true');p.add_argument('--scale',type=float,default=1.0);p.add_argument('--chromium',default=os.environ.get('CHROMIUM_PATH'));p.add_argument('--gpu',choices=('auto','software'),default='auto',help='Use native browser GPU when available, or force SwiftShader');p.add_argument('--strict-json',action='store_true',help='Reject all JSON warnings and normalization changes');args=p.parse_args()
 w,h=(1080,1920) if args.format=='vertical' else (1920,1080)
 rw,rh=[max(2,round(x*args.scale/2)*2) for x in (w,h)]
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def __init__(self,*a,**k):super().__init__(*a,directory=str(HERE),**k)
  def log_message(self,*a):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   flags=['--no-sandbox','--enable-unsafe-swiftshader','--disable-dev-shm-usage']
   if args.gpu=='software':flags+=['--use-gl=angle','--use-angle=swiftshader']
   browser=pw.chromium.launch(headless=True,executable_path=args.chromium,args=flags)
   page=browser.new_page(viewport={'width':1080,'height':900})
   page.on('pageerror',lambda exc:print('PAGE ERROR:',exc,flush=True))
   page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='load');page.wait_for_function('window.M2?.ready',timeout=30000)
   if args.project:
    raw=pathlib.Path(args.project).read_text(encoding='utf-8-sig')
    inspection=page.evaluate('(text)=>M2.inspectProjectText(text)',raw)
    report=inspection['report']
    print('JSON preflight:',json.dumps(report,ensure_ascii=True),flush=True)
    if not report['ok'] or (args.strict_json and (report['warnings'] or report['adjustments'])):
     raise ValueError('JSON preflight blocked rendering. Correct the report before exporting.')
    page.evaluate('(p)=>M2.setProject(p)',inspection['raw'])
   adapter=page.evaluate('() => { const g=document.createElement("canvas").getContext("webgl2"); const e=g?.getExtension("WEBGL_debug_renderer_info"); return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):"unknown adapter"; }')
   print('WebGL adapter:',adapter,flush=True)
   if args.wav_dir:
    wav_dir=pathlib.Path(args.wav_dir)
    loaded=0
    for wf in sorted(wav_dir.glob('*.wav')):
     item=compute_wav_envelope(wf)
     if item:
      page.evaluate('(d)=>M2.dubbing.loadClipEnvelope(d.id,d.envelope,d.duration,d.zcr)',item)
      loaded+=1
    print(f'Loaded {loaded} WAV lip-sync envelope(s) from {wav_dir}',flush=True)
   page.evaluate('([w,h])=>M2.resize(w,h)',[rw,rh]);duration=page.evaluate('M2.engine.config.duration')
   frame=lambda t:base64.b64decode(page.evaluate('(t)=>{M2.renderAt(t);return M2.engine.canvas.toDataURL("image/jpeg",.93).split(",")[1]}',t))
   if args.preview:
    out=pathlib.Path(args.output);out.mkdir(parents=True,exist_ok=True)
    for t in [0.8,3.5,7.4,11.7,14.4]:
     start=time.monotonic();(out/f'{t:04.1f}.jpg').write_bytes(frame(min(t,duration-.01)));print(t,'sec, rendered',round(time.monotonic()-start,2),flush=True)
   else:
    out=pathlib.Path(args.output).resolve();out.parent.mkdir(parents=True,exist_ok=True)
    command=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',str(args.fps),'-vcodec','mjpeg','-i','pipe:0']
    if args.audio:command+=['-i',args.audio,'-map','0:v','-map','1:a','-af','apad','-c:a','aac','-b:a','144k']
    else:command+=['-an']
    command+=['-vf',f'scale={w}:{h}:flags=lanczos','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart','-t',str(duration),str(out)]
    proc=subprocess.Popen(command,stdin=subprocess.PIPE)
    try:
     start=time.monotonic();n=round(duration*args.fps)
     for i in range(n):
      proc.stdin.write(frame(i/args.fps))
      if i%30==0:print(f'{i}/{n} frames, {time.monotonic()-start:.1f}s',flush=True)
     proc.stdin.close();rc=proc.wait()
     if rc:raise RuntimeError(f'ffmpeg exited {rc}')
    except BaseException:
     proc.kill();raise
   browser.close()
 finally:server.shutdown()
if __name__=='__main__':main()
