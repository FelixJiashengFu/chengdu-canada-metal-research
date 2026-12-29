#!/bin/sh
# Regenerate web delivery sizes after changing a gallery original. Requires libwebp.
# No network, no EXIF, no changes to the source photographs.
set -eu
cd "$(dirname "$0")/../company/assets"
mkdir -p previews
for path in station/detail-*.webp station/canopy.webp works/*.webp; do
    name=$(basename "$path" .webp)
    [ "$name" = storefront ] && continue
    name=${name#detail-}
    name=${name#0}
    # The old canopy source is a contact sheet. Match the gallery's approved view.
    set --
    if [ "$name" = canopy ]; then set -- -crop 16 48 721 281; fi
    cwebp -quiet -metadata none "$@" -resize 640 0 -q 78 "$path" -o "previews/$name.webp"
    cwebp -quiet -metadata none "$@" -resize 160 0 -q 68 "$path" -o "previews/$name-small.webp"
done
cwebp -quiet -metadata none -resize 1120 0 -q 81 station/detail-03.webp -o previews/hero.webp
cwebp -quiet -metadata none -resize 720 0 -q 79 works/storefront.webp -o previews/storefront.webp
for number in 10 20 33; do
    cwebp -quiet -metadata none -resize 1120 0 -q 78 "station/detail-$number.webp" -o "previews/$number-guide.webp"
done
cwebp -quiet -metadata none -resize 1120 0 -q 78 works/grid.webp -o previews/grid-guide.webp
# Uses the pinned, development-only encoder. The ordinary build reads the committed output.
cd ../../tests
node -e "require('sharp')('../company/assets/station/detail-03.webp').resize({width:1120}).avif({quality:60,effort:6,chromaSubsampling:'4:2:0'}).toFile('../company/assets/previews/hero.avif').catch(error=>{console.error(error);process.exitCode=1})"
