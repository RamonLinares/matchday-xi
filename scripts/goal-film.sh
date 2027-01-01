#!/bin/sh
# Capture first with scripts/celebration-check.mjs --frames and --cup-video.
# The step-controlled renderer does not advance the browser's audio clock.
set -eu
ffmpeg -v error -y -framerate 24 -i .assets/goal/%03d.jpg -ss 11.7 -i public/audio/terrace.mp3 -ss 11.7 -i public/audio/stadium.mp3 -i public/audio/tackle.mp3 -i public/audio/touch.mp3 -i public/audio/strike.mp3 -i public/audio/goal.mp3 -filter_complex "[1:a]volume=0.75[a1];[2:a]volume=0.37[a2];[3:a]volume=0.60,adelay=242:all=1[a3];[4:a]volume=0.26,asplit=2[ta][tb];[ta]adelay=467:all=1[a4];[tb]adelay=925:all=1[a5];[5:a]volume=0.72,adelay=1067:all=1[a6];[6:a]volume=0.68,adelay=1767:all=1[a7];[a1][a2][a3][a4][a5][a6][a7]amix=inputs=7:normalize=0,alimiter=limit=0.94:latency=1,afade=in:d=0.12,afade=out:st=7.6:d=0.56[a]" -map 0:v -map "[a]" -t 8.1667 -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart -c:a aac -b:a 192k -metadata comment="$(cat public/Player-credits.txt)" artifacts/goal-celebration.mp4
ffmpeg -v error -y -framerate 24 -i .assets/cup/%03d.jpg -i public/audio/goal.mp3 -i public/audio/terrace.mp3 -filter_complex '[1:a]volume=0.68[a1];[2:a]volume=0.51[a2];[a1][a2]amix=inputs=2:normalize=0,alimiter=limit=0.94:latency=1,afade=in:d=0.09,afade=out:st=4.8:d=0.53[a]' -map 0:v -map '[a]' -t 5.333333 -c:v libx264 -pix_fmt yuv420p -crf 18 -movflags +faststart -c:a aac -b:a 192k -metadata comment="$(cat public/Player-credits.txt)" artifacts/trophy-lift.mp4
for clip in artifacts/goal-celebration.mp4 artifacts/trophy-lift.mp4; do
  ffmpeg -v error -i "$clip" -f null -
  ffprobe -v error -show_entries stream=codec_name,width,height,duration,nb_frames -of csv=p=0 "$clip"
done
