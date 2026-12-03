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

# clip id : start second : length in seconds
HERO="30307:1.0:6 49238:0.6:6 5901:1.5:6 17386:0.5:6 44504:1.0:6 47874:1.0:6 48607:1.0:6 1170:1.0:6"
VERSE="49238:0:12"
STORY="47874:0:10"   # the Home page "Gathered" card, kept in colour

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

echo "Preparing hero clips..."
for spec in $HERO; do
  IFS=: read -r id ss len <<<"$spec"
  if fetch "$id" "$TMP/$id.mp4"; then encode "$TMP/$id.mp4" "$ss" "$len" "$id"; else echo "  $id: could not download, skipped"; fi
done

echo "Preparing the verse background..."
IFS=: read -r id ss len <<<"$VERSE"
if [ -f "$TMP/$id.mp4" ] || fetch "$id" "$TMP/$id.mp4"; then encode "$TMP/$id.mp4" "$ss" "$len" "verse-$id"; fi

echo "Preparing the Home page story card..."
IFS=: read -r id ss len <<<"$STORY"
if [ -f "$TMP/$id.mp4" ] || fetch "$id" "$TMP/$id.mp4"; then encode "$TMP/$id.mp4" "$ss" "$len" "story-$id"; fi

echo "Done. Total: $(du -sh "$OUT" | cut -f1)"
