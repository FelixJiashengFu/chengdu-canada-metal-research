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
    if [ -f "views/$name.webp" ]; then path="views/$name.webp"; fi
    case "$name" in
        3|11|20|33|39|42|grid|arch|column|partition|fins|lattice) small=288; quality=72 ;;
        *) small=160; quality=68 ;;
    esac
    cwebp -quiet -metadata none "$@" -resize 640 0 -q 78 "$path" -o "previews/$name.webp"
    cwebp -quiet -metadata none "$@" -resize "$small" 0 -q "$quality" "$path" -o "previews/$name-small.webp"
done
cwebp -quiet -metadata none -resize 1120 0 -q 81 station/detail-03.webp -o previews/hero.webp
# Home page banner, first slide. BANNER in tools/company.py names the same photograph.
cwebp -quiet -metadata none -q 68 station/detail-41.webp -o previews/banner.webp
cwebp -quiet -metadata none -resize 1120 0 -q 64 station/detail-41.webp -o previews/banner-small.webp
cwebp -quiet -metadata none -resize 720 0 -q 79 works/storefront.webp -o previews/storefront.webp
for number in 10 20 33; do
    cwebp -quiet -metadata none -resize 1120 0 -q 78 "station/detail-$number.webp" -o "previews/$number-guide.webp"
done
cwebp -quiet -metadata none -resize 1120 0 -q 78 works/grid.webp -o previews/grid-guide.webp
# Portrait original: keep the bent profiles in a landscape frame.
cwebp -quiet -metadata none -crop 0 330 1280 900 -resize 1120 0 -q 78 station/detail-49.webp -o previews/49-guide.webp
# Uses the pinned, development-only encoder. The ordinary build reads the committed output.
cd ../../tests
node -e "
const sharp=require('sharp'),source='../company/assets/station/detail-41.webp',out='../company/assets/previews/';
const make=(width,quality,effort,name)=>sharp(source).resize({width}).avif({quality,effort,chromaSubsampling:'4:2:0'}).toFile(out+name);
Promise.all([make(1500,50,4,'banner.avif'),make(960,45,5,'banner-small.avif')]).catch(error=>{console.error(error);process.exitCode=1});
"
