"""Render original procedural scene to deterministic MP4 frames via Playwright/FFmpeg.
Usage: python render.py --format vertical --output demo.mp4 --fps 24
You can pass --project project.json and an optional authorized local --audio WAV.
"""
import argparse,base64,http.server,json,os,pathlib,subprocess,threading,time,shutil
from playwright.sync_api import sync_playwright
HERE=pathlib.Path(__file__).resolve().parent
def main():
 p=argparse.ArgumentParser();p.add_argument('--format',choices=('vertical','horizontal'),default='vertical');p.add_argument('--output',default='demo.mp4');p.add_argument('--fps',type=int,default=24);p.add_argument('--project');p.add_argument('--audio');p.add_argument('--preview',action='store_true');p.add_argument('--scale',type=float,default=1.0);p.add_argument('--chromium',default=os.environ.get('CHROMIUM_PATH'));args=p.parse_args()
 w,h=(1080,1920) if args.format=='vertical' else (1920,1080)
 rw,rh=[max(2,round(x*args.scale/2)*2) for x in (w,h)]
 handler=lambda *a,**k:http.server.SimpleHTTPRequestHandler(*a,directory=str(HERE),**k)
 class Quiet(http.server.SimpleHTTPRequestHandler):
  def __init__(self,*a,**k):super().__init__(*a,directory=str(HERE),**k)
  def log_message(self,*a):pass
 server=http.server.ThreadingHTTPServer(('127.0.0.1',0),Quiet);threading.Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(headless=True,executable_path=args.chromium,args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage'])
   page=browser.new_page(viewport={'width':1080,'height':900})
   page.on('pageerror',lambda exc:print('PAGE ERROR:',exc,flush=True))
   page.goto(f'http://127.0.0.1:{server.server_port}/',wait_until='load');page.wait_for_function('window.M2?.ready',timeout=30000)
   if args.project:page.evaluate('(p)=>M2.setProject(p)',json.loads(pathlib.Path(args.project).read_text(encoding='utf8')))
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
