#!/usr/bin/env bash
# Downloads the stock clips used on the Home page (free Mixkit licence), trims and
# compresses them, and stores them in assets/video/ so the site serves its own copies.
#
# GitHub runs this once when you start "Prepare hero videos" in the Actions tab.
# You can also run it on any computer with curl and ffmpeg:  bash scripts/prepare_videos.sh
#
# For testing without the internet, set SOURCE_DIR to a folder holding <id>.mp4 files.
set -euo pipefail
cd "$(dirname "$0")/.."
OUT=assets/video
mkdir -p "$OUT"
TMP=$(mktemp -d)
trap 'rm -rf "$TMP"' EXIT

# The Home page clip (Mixkit 30307, looking up through palm fronds): id : start second : length
HERO="30307:0:14"

fetch() {   # fetch <id> <file>
  local id=$1 file=$2
  if [ -n "${SOURCE_DIR:-}" ]; then cp "$SOURCE_DIR/$id.mp4" "$file"; return; fi
  for q in 1080 720 360; do
    if curl -fsSL --retry 2 -o "$file" "https://assets.mixkit.co/videos/$id/$id-$q.mp4"; then return 0; fi
  done
  return 1
}

encode() {  # encode <in> <start> <length> <out-name>
  local in=$1 ss=$2 len=$3 name=$4
  ffmpeg -loglevel error -y -ss "$ss" -i "$in" -t "$len" -an \
    -vf "scale=-2:720:flags=lanczos,fps=30" \
    -c:v libx264 -preset veryfast -crf 27 -profile:v high -pix_fmt yuv420p -movflags +faststart \
    "$OUT/$name.mp4"
  ffmpeg -loglevel error -y -ss 0.4 -i "$OUT/$name.mp4" -frames:v 1 -vf "scale=-2:720" -q:v 4 "$OUT/$name.jpg"
  printf '  %-12s %s\n' "$name" "$(du -h "$OUT/$name.mp4" | cut -f1)"
}

# The opening verse screen: calm footage under the words, one picked at random each visit.
# id : start second : length. 7491 sunrise over gentle waves, 51490 birds across a soft sunset sky,
# 34363 sunlight glittering on the sea. Each is stored twice (1080p for larger screens, 720p for phones)
# with a still of its first frame, which shows straight away while the video loads.
LOADER="7491:0:10 51490:0:10 34363:0:10"

encode_loader() {  # encode_loader <in> <start> <length> <id>
  local in=$1 ss=$2 len=$3 id=$4
  ffmpeg -loglevel error -y -ss "$ss" -i "$in" -t "$len" -an \
    -vf "scale=-2:1080:flags=lanczos,fps=30" \
    -c:v libx264 -preset slow -crf 23 -profile:v high -pix_fmt yuv420p -movflags +faststart "$OUT/ld-$id-1080.mp4"
  ffmpeg -loglevel error -y -ss "$ss" -i "$in" -t "$len" -an \
    -vf "scale=-2:720:flags=lanczos,fps=30" \
    -c:v libx264 -preset slow -crf 25 -profile:v high -pix_fmt yuv420p -movflags +faststart "$OUT/ld-$id-720.mp4"
  ffmpeg -loglevel error -y -i "$OUT/ld-$id-1080.mp4" -frames:v 1 -q:v 3 "$OUT/ld-$id.jpg"
  printf '  %-14s %s / %s / %s\n' "ld-$id" "$(du -h "$OUT/ld-$id-1080.mp4" | cut -f1)" "$(du -h "$OUT/ld-$id-720.mp4" | cut -f1)" "$(du -h "$OUT/ld-$id.jpg" | cut -f1)"
}

echo "Preparing the opening verse clips (1080p / 720p / still)..."
for c in $LOADER; do
  IFS=: read -r id ss len <<<"$c"
  if fetch "$id" "$TMP/$id.mp4"; then encode_loader "$TMP/$id.mp4" "$ss" "$len" "$id"; else echo "  $id: could not download"; fi
done

echo "Preparing the Home page clip..."
IFS=: read -r id ss len <<<"$HERO"
if fetch "$id" "$TMP/$id.mp4"; then encode "$TMP/$id.mp4" "$ss" "$len" "hero-$id"; else echo "  $id: could not download"; exit 1; fi

echo "Done. Total: $(du -sh "$OUT" | cut -f1)"
