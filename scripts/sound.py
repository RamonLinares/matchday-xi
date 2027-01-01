"""Prepare match effects and title music from the private Sound masters. Requires ffmpeg."""
import subprocess,pathlib
for clip,start,end,gain in [('strike',.127,.68,0),('touch',1.125,1.4,8),('whistle',.038,1.58,-1),('goal',.21,9,3),('miss',.39,4.7,6),('tackle',.136,1.2,3),('catch',.135,.65,2),('terrace',0,28,18),('stadium',0,24,14)]:
    path=pathlib.Path('public/audio',clip+'.mp3')
    cmd=['ffmpeg','-loglevel','error','-y','-i','.sound/'+clip+'.wav']
    if clip in ('terrace','stadium'):
        # Rotate the first second onto the tail. The new boundary is the original continuous splice at 1s.
        cmd+=['-filter_complex',f'[0]asplit=2[head][body];[head]atrim=end=1[h];[body]atrim=start=1,asetpts=PTS-STARTPTS[b];[b][h]acrossfade=d=1:c1=qsin:c2=qsin,volume={gain}dB']
    else:
        cmd+=['-af',f'atrim=start={start}:end={end},asetpts=PTS-STARTPTS,volume={gain}dB,afade=in:d=0.005,afade=out:st={end-start-.05}:d=0.05']
    subprocess.run(cmd+['-codec:a','libmp3lame','-q:a','2',str(path)],check=True)
    subprocess.run(['ffmpeg','-v','error','-i',str(path),'-f','null','-'],check=True)

# The 52-second take spans 26 bars. Soften the edges without changing the loop period.
theme = pathlib.Path('artifacts/Matchday-XI-Theme.wav')
theme.parent.mkdir(exist_ok=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', '.sound/title.wav',
                '-af', 'afade=in:d=0.005,afade=out:st=51.97:d=0.03', str(theme)], check=True)
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(theme), '-codec:a', 'libmp3lame',
                '-q:a', '2', '-metadata', 'title=Matchday XI Theme', 'public/audio/title.mp3'], check=True)
