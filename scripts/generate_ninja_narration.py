"""Author optional local character narration; large tools/models are not bundled.
See notification-ninja/assets/narration/README.md for sources and attribution.
This authoring step may produce different audio samples across model runtimes;
the normal reproducible game build uses the committed MP3 bytes.
"""
from pathlib import Path
import argparse,json,subprocess,hashlib,tempfile
parser=argparse.ArgumentParser(description="Render the original bilingual Ninja character lines with separately installed Piper models.")
parser.add_argument("--piper",required=True)
parser.add_argument("--de-model",required=True)
parser.add_argument("--en-model",required=True)
args=parser.parse_args()
root=Path(__file__).resolve().parents[1];output=root/'notification-ninja/assets/narration';output.mkdir(parents=True,exist_ok=True);tmp=Path(tempfile.mkdtemp(prefix='ninja-narration-authoring-'))
lines={
'de':[
('arrival',4,"Psst! Ich bin dein Ninja. Dein Ziel? Du entscheidest!"),
('focus',5,"Ablenkung? Weg damit! Was dir hilft, lässt du durch."),
('play',5,"Mein Team zählt. Der Endlos-Feed wartet. Fokus macht meine Moves stärker!"),
('rest',6,"Mission geschafft? Pause an! Auch Aufhören ist ein Ninja-Move.")],
'en':[
('arrival',4,"Psst! Your ninja's ready. Pick your goal. Let's move!"),
('focus',5,"Distraction? Slice it! Anything that helps gets through."),
('play',5,"Team first. The endless feed can wait. Focus powers my moves!"),
('rest',6,"Mission done? Take a break! Stopping is a ninja move, too.")]
}
models={'de':args.de_model,'en':args.en_model}
report=[]
for lang,steps in lines.items():
 for step,duration,line in steps:
  wav=tmp/f'{lang}-{step}.wav';mp3=output/f'ninja-{lang}-{step}.mp3'
  subprocess.run([args.piper,'-m',models[lang],'-f',str(wav),'--length-scale','0.87','--noise-scale','0.70','--noise-w','0.80'],input=line+'\n',text=True,check=True,capture_output=True)
  length=float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(wav)],text=True))
  tempo=max(1,length/(duration-.25));assert tempo<1.4,(lang,step,length)
  filters=f'atempo={tempo:.6f},highpass=f=85,equalizer=f=2500:t=q:w=1:g=2,loudnorm=I=-18:TP=-2:LRA=7'
  subprocess.run(['ffmpeg','-v','error','-y','-i',str(wav),'-af',filters,'-ar','24000','-codec:a','libmp3lame','-b:a','80k','-map_metadata','-1',str(mp3)],check=True)
  probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration,size','-of','json',str(mp3)],text=True))['format']
  assert float(probe['duration'])<=duration+.05,(lang,step,probe)
  mp3.chmod(0o644)
  report.append({'language':lang,'step':step,'script':line,'bytes':mp3.stat().st_size,'duration':float(probe['duration']),'sha256':hashlib.sha256(mp3.read_bytes()).hexdigest(),'tempo':round(tempo,6)})
(tmp/'manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('Authoring manifest:',tmp/'manifest.json')
print(json.dumps({'files':len(report),'bytes':sum(x['bytes'] for x in report),'durations':[(x['language'],x['step'],x['duration']) for x in report]},ensure_ascii=False))
