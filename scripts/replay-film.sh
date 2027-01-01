#!/bin/sh
# Run node scripts/replay-check.mjs --frames first. This controlled capture
# advances the match clock frame by frame, independently of Web Audio.
set -eu
file=artifacts/fantasy-replay.mp4
frames=.assets/replay
goal=2333
line=11792
if [ "${1:-}" = "--bicycle" ]; then
  frames=.assets/bicycle
  file=artifacts/bicycle-kick.mp4
  goal=2292
  line=11750
fi
ffmpeg -v error -y -framerate 24 -i "$frames/%03d.jpg" \
  -ss 5 -i public/audio/terrace.mp3 -ss 3 -i public/audio/stadium.mp3 \
  -i public/audio/touch.mp3 -i public/audio/strike.mp3 -i public/audio/goal.mp3 \
  -filter_complex '
  [1:a]volume=.66[crowd];
  [2:a]volume=.42[stadium];
  [3:a]asplit=2[liveTouch][replayTouch];
  [liveTouch]volume=.31,adelay=583:all=1[touch];
  [replayTouch]asetrate=32160,aresample=48000,volume=.25,adelay=4042:all=1[soft];
  [4:a]asplit=4[cross][kick][repeat][slow];
  [cross]asetrate=56160,aresample=48000,volume=.46,adelay=583:all=1[pass];
  [repeat]asetrate=45120,aresample=48000,volume=.4,adelay=4042:all=1[assist];
  [kick]volume=.86,adelay=1833:all=1[shot];
  [slow]asetrate=31200,aresample=48000,volume=.48,asplit=3[a][b][c];
  [a]adelay=7042:all=1[skill];
  [b]adelay=9833:all=1[chase];
  [c]adelay='"$line"':all=1[line];
  [5:a]volume=.72,adelay='"$goal"':all=1[goal];
  [crowd][stadium][touch][pass][shot][goal][soft][assist][skill][chase][line]amix=inputs=11:normalize=0,alimiter=limit=.94:latency=1,afade=in:d=0.12,afade=out:st=13.07:d=0.64[audio]
  ' -map 0:v -map '[audio]' -t 13.75 -c:v libx264 -pix_fmt yuv420p -crf 17 \
  -movflags +faststart -c:a aac -b:a 192k -metadata comment="$(cat public/Player-credits.txt)" "$file"
ffmpeg -v error -i "$file" -f null -
ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames -of csv=p=0 "$file"
