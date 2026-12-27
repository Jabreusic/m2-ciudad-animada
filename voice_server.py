"""M2 Voice Engine: same-origin localhost-only Chatterbox V3 service.

Run through Abrir-Editor-Con-Voces.cmd using the existing Voice Lab environment.
No network calls, uploads to third parties, or access to arbitrary reference paths.
"""
import argparse, base64, hashlib, io, json, math, os, random, re, subprocess, threading, wave
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, unquote

ROOT=Path(__file__).resolve().parent
LAB=Path(os.getenv("M2_VOICE_LAB",r"F:\Jabreu-Voice-Lab"))
DATA=Path(os.getenv("M2_VOICE_DATA",str(Path(os.getenv("LOCALAPPDATA",str(Path.home())))/"M2VoiceEngine")))
REF=DATA/"voices"; CACHE=DATA/"cache"
PROFILE_RE=re.compile(r"^[a-z0-9][a-z0-9_-]{0,47}$")
PRESETS={
 "studio-neutral":{"label":"Estudio neutro (sintético)","pitch":1.0},
 "studio-grave":{"label":"Estudio grave (sintético)","pitch":.87},
 "studio-aguda":{"label":"Estudio aguda (sintético)","pitch":1.26},
 "studio-calma":{"label":"Estudio suave (sintético)","pitch":.96},
 "studio-clara":{"label":"Estudio clara (sintético)","pitch":1.12},
}
STYLE={"normal":.45,"whisper":.30,"shout":.72,"inner":.35,"offscreen":.45,"phone":.45}
LOCK=threading.Lock(); MODEL=None; DEVICE=None
VERSION="m2voice-1"
def setup_env():
    os.environ.update(PKUSEG_HOME=str(LAB/"pkuseg-cache"),HF_HUB_OFFLINE="1",HF_HOME=str(LAB/"models"),TORCH_HOME=str(LAB/"torch"),HF_HUB_DISABLE_TELEMETRY="1",HF_HUB_DISABLE_IMPLICIT_TOKEN="1",PYTHONDONTWRITEBYTECODE="1",NUMBA_CACHE_DIR=str(LAB/"numba-cache"),TEMP=str(LAB/"temp"),TMP=str(LAB/"temp"))
def profiles():
    result=[{"id":k,"label":v["label"],"kind":"synthetic"} for k,v in PRESETS.items()]
    for p in sorted(REF.glob("*.json")):
        if not p.is_file() or not PROFILE_RE.fullmatch(p.stem):continue
        try:
            x=json.loads(p.read_text(encoding="utf-8"))
            if x.get("consent") is True and (REF/(p.stem+".wav")).is_file():
                result.append({"id":p.stem,"label":str(x["label"])[:48],"kind":"authorized-reference"})
        except Exception:continue
    return result
def lookup(key):
    if key in PRESETS:return PRESETS[key]["pitch"],None
    if not isinstance(key,str) or not PROFILE_RE.fullmatch(key):raise ValueError("Perfil de voz inválido.")
    if not any(p["id"]==key and p["kind"]=="authorized-reference" for p in profiles()):raise ValueError("Perfil de voz no instalado.")
    return 1.0,REF/(key+".wav")
def wav_info(data):
    try:
        with wave.open(io.BytesIO(data),"rb") as f:
            n=f.getnframes(); sr=f.getframerate()
            if f.getnchannels() not in (1,2) or f.getsampwidth()!=2 or not 16000<=sr<=48000 or not 3<=n/sr<=30:
                raise ValueError("Referencia: WAV PCM16, mono o estéreo, 16–48 kHz, de 3 a 30 segundos.")
            if len(f.readframes(n))!=n*f.getnchannels()*2:raise ValueError("WAV incompleto.")
    except (wave.Error,EOFError):raise ValueError("Referencia WAV PCM16 inválida.")
def register(obj):
    if obj.get("consent") is not True:raise ValueError("Confirma autorización de la voz.")
    label=str(obj.get("label","")).strip()
    if not 1<=len(label)<=48:raise ValueError("Escribe un nombre de voz (1–48 caracteres).")
    try: data=base64.b64decode(obj.get("wav",""),validate=True)
    except Exception:raise ValueError("No se pudo leer el WAV.")
    if not 1<=len(data)<=6000000:raise ValueError("Archivo WAV demasiado grande.")
    wav_info(data); key="ref-"+hashlib.sha256(data+b"\0"+label.encode()).hexdigest()[:16]
    REF.mkdir(parents=True,exist_ok=True)
    (REF/(key+".wav")).write_bytes(data)
    (REF/(key+".json")).write_text(json.dumps({"label":label,"consent":True},ensure_ascii=False),encoding="utf-8")
    return {"id":key,"label":label,"kind":"authorized-reference"}
def load_model():
    global MODEL,DEVICE
    if MODEL is None:
        setup_env()
        import torch
        from chatterbox.mtl_tts import ChatterboxMultilingualTTS
        DEVICE="cuda" if torch.cuda.is_available() else "cpu"
        MODEL=ChatterboxMultilingualTTS.from_pretrained(device=DEVICE,t3_model="v3")
    return MODEL
def ffmpeg_path():
    binary=LAB/"media"/"imageio_ffmpeg"/"binaries"/"ffmpeg-win-x86_64-v9.0.2.exe"
    return str(binary) if binary.is_file() else "ffmpeg"
def generate(obj):
    text=obj.get("text")
    if not isinstance(text,str) or not 1<=len(text.strip())<=180:raise ValueError("Diálogo de 1–180 caracteres requerido.")
    text=text.strip(); profile=obj.get("profile","studio-neutral"); pitch,ref=lookup(profile)
    style=obj.get("style","normal")
    if style not in STYLE:raise ValueError("Estilo no válido.")
    tempo=float(obj.get("rate",1))
    if not math.isfinite(tempo) or not .7<=tempo<=1.4:raise ValueError("Velocidad entre 0.7 y 1.4.")
    key=hashlib.sha256(json.dumps([VERSION,text,profile,style,tempo,hashlib.sha256(ref.read_bytes()).hexdigest() if ref else "builtin"],ensure_ascii=False).encode()).hexdigest()
    CACHE.mkdir(parents=True,exist_ok=True); dest=CACHE/(key+".wav")
    with LOCK:
        if dest.is_file():return dest.read_bytes(),key,True
        import numpy as np
        import torch
        import soundfile as sf
        # Load separately after setup_env; preserve the model's original built-in conditioning.
        model=load_model()
        global BASE_CONDS
        import copy
        if BASE_CONDS is None:BASE_CONDS=copy.deepcopy(model.conds)
        model.conds=copy.deepcopy(BASE_CONDS)
        seed=int(key[:8],16); torch.manual_seed(seed);np.random.seed(seed);random.seed(seed)
        kwargs={"language_id":"es","exaggeration":STYLE[style],"cfg_weight":.45,"temperature":.72}
        if ref:kwargs["audio_prompt_path"]=str(ref)
        try:
            with torch.inference_mode(): raw=model.generate(text,**kwargs)
        finally:model.conds=copy.deepcopy(BASE_CONDS)
        x=raw.detach().cpu().numpy().reshape(-1);sr=int(model.sr)
        if x.size==0 or not np.isfinite(x).all():raise RuntimeError("Salida de voz inválida.")
        rawio=io.BytesIO();sf.write(rawio,x,sr,format="WAV",subtype="PCM_16")
        if abs(pitch-1)>.0001 or abs(tempo-1)>.0001:
            proc=subprocess.run([ffmpeg_path(),"-v","error","-i","pipe:0","-af",f"rubberband=pitch={pitch}:tempo={tempo}:formant=shifted:pitchq=quality","-ar",str(sr),"-ac","1","-f","wav","pipe:1"],input=rawio.getvalue(),stdout=subprocess.PIPE,stderr=subprocess.PIPE,timeout=60,check=True)
            x,_=sf.read(io.BytesIO(proc.stdout),dtype="float32")
        peak=float(np.max(np.abs(x))); ix=np.flatnonzero(np.abs(x)>max(.004,peak*.012))
        if len(ix):x=x[max(0,ix[0]-int(sr*.05)):min(len(x),ix[-1]+int(sr*.13))]
        if not x.size or not np.isfinite(x).all():raise RuntimeError("Voz vacía.")
        rms=float(np.sqrt(np.mean(x*x))); peak=float(np.max(np.abs(x)))
        x=x*min(10**(-20/20)/max(rms,1e-8),10**(-2/20)/max(peak,1e-8))
        fade=min(int(.008*sr),len(x)//2)
        if fade:x[:fade]*=np.linspace(0,1,fade);x[-fade:]*=np.linspace(1,0,fade)
        tmp=dest.with_suffix(".tmp")
        sf.write(str(tmp),x,sr,format="WAV",subtype="PCM_16")
        tmp.replace(dest)
        return dest.read_bytes(),key,False
BASE_CONDS=None
def release_model():
    global MODEL,BASE_CONDS,DEVICE
    with LOCK:
        MODEL=None;BASE_CONDS=None;DEVICE=None
        import gc,sys
        gc.collect()
        torch=sys.modules.get("torch")
        if torch is not None and torch.cuda.is_available():torch.cuda.empty_cache()
    return {"released":True}
class Handler(SimpleHTTPRequestHandler):
    def __init__(self,*a,**kw):super().__init__(*a,directory=str(ROOT),**kw)
    def log_message(self,fmt,*args):print("M2",self.command,urlsplit(self.path).path,flush=True)
    def local(self):
        port=self.server.server_address[1]
        return self.headers.get("Host","").lower() in (f"127.0.0.1:{port}",f"localhost:{port}")
    def json(self,status,value):
        data=json.dumps(value,ensure_ascii=False).encode()
        self.send_response(status);self.send_header("Content-Type","application/json; charset=utf-8");self.send_header("Content-Length",str(len(data)));self.send_header("Cache-Control","no-store");self.end_headers();self.wfile.write(data)
    def do_GET(self):
        if not self.local():return self.json(403,{"error":"Solo localhost."})
        p=unquote(urlsplit(self.path).path)
        if p=="/api/voice/status":
            return self.json(200,{"engine":"Chatterbox Multilingual V3","version":VERSION,"ready":MODEL is not None,"device":DEVICE,"profiles":profiles(),"local":True})
        # Serve only the files the static editor needs, never local cache or references.
        if p in ("/","/index.html","/lab.html","/capabilities.json") or any(p.startswith("/"+x+"/") for x in ("src","assets","vendor","demos")):
            target=(ROOT/p.lstrip("/")).resolve()
            if target==ROOT or target.is_relative_to(ROOT):
                if any(part.startswith(".") for part in Path(p).parts if part not in ("/","")):return self.json(403,{"error":"Ruta no permitida."})
                return super().do_GET()
        return self.json(404,{"error":"Ruta no permitida."})
    def do_HEAD(self):return self.json(405,{"error":"Usa GET."})
    def do_POST(self):
        if not self.local() or self.headers.get("Origin")!=("http://"+self.headers.get("Host","")) or self.headers.get("X-M2-Voice")!="1":
            return self.json(403,{"error":"Solicitud ajena al editor local."})
        p=urlsplit(self.path).path
        if p not in ("/api/voice/generate","/api/voice/register","/api/voice/release"):return self.json(404,{"error":"Ruta no permitida."})
        try:
            size=int(self.headers.get("Content-Length",0));limit=8200000 if p.endswith("register") else 4096
            if not 1<=size<=limit or "application/json" not in self.headers.get("Content-Type",""):raise ValueError("Solicitud inválida.")
            obj=json.loads(self.rfile.read(size))
            if not isinstance(obj,dict):raise ValueError("Solicitud inválida.")
            if p.endswith("register"):return self.json(200,register(obj))
            if p.endswith("release"):return self.json(200,release_model())
            data,key,cached=generate(obj)
            self.send_response(200);self.send_header("Content-Type","audio/wav");self.send_header("Content-Length",str(len(data)));self.send_header("X-M2-Cache","hit" if cached else "miss");self.send_header("Cache-Control","no-store");self.end_headers();self.wfile.write(data)
        except (ValueError,TypeError,KeyError,json.JSONDecodeError) as e:self.json(400,{"error":str(e)})
        except (BrokenPipeError,ConnectionResetError):return
        except Exception as e:
            print("M2 voz:",type(e).__name__,str(e),flush=True)
            try:self.json(500,{"error":"No se pudo generar la voz. Comprueba Voice Lab y la consola local."})
            except (BrokenPipeError,ConnectionResetError):pass
def main():
    parser=argparse.ArgumentParser();parser.add_argument("--port",type=int,default=8767);args=parser.parse_args()
    REF.mkdir(parents=True,exist_ok=True);CACHE.mkdir(parents=True,exist_ok=True);setup_env()
    print(f"M2 Voice Engine: http://127.0.0.1:{args.port}/ (solo local)",flush=True)
    ThreadingHTTPServer(("127.0.0.1",args.port),Handler).serve_forever()
if __name__=="__main__":main()
