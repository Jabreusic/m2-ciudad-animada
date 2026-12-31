// Fixed 24 Hz joint-history lane. Only the authored same-set dialogue rail
// uses this. A seek reconstructs the same prefix, never the last displayed pose.
const FPS=24;
export class DialogueIKTrack {
 constructor(start,end){this.start=start;this.end=end;this.frames=new Map();this.last=-1;}
 time(i){return this.start+i/FPS;}
 index(t){return Math.max(0,Math.floor((t-this.start)*FPS+1e-6));}
 context(t){
  const i=this.index(t),exact=Math.abs(t-this.time(i))<1e-6,previous=exact?i-1:i;
  return {track:this,i,exact,previous,dt:previous>=0?Math.max(1e-5,t-this.time(previous)):1/FPS};
 }
 record(i,poses){this.frames.set(i,poses);if(i===this.last+1)this.last=i;}
 ensure(t,solve){
  const ctx=this.context(t);
  while(this.last<ctx.previous){const i=this.last+1;solve(this.time(i),this.context(this.time(i)));if(this.last<i)throw Error('Dialogue IK warmup did not record frame '+i);}
  return ctx;
 }
}
