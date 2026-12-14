#!/usr/bin/env bash
set -euo pipefail

root=${1:-static/images}
generated=0
converted=
trap '[[ -z $converted ]] || rm -rf -- "$converted"' EXIT

encode() {
  local source=$1 suffix=$2 output=${1%.*}$2
  shift 2
  if [[ -s $output && ! $source -nt $output ]]; then
    return
  fi
  local temp=${output}.tmp.$$.${suffix#.}
  if ! "$@" "$temp"; then
    rm -f -- "$temp"
    return 1
  fi
  mv -f -- "$temp" "$output"
  ((generated += 1))
}

jxl() {
  cjxl "$1" "$2" --lossless_jpeg=0 -d 1 -e 7
}

avif() {
  avifenc -j 4 -s 8 -q 70 --qalpha 100 "$1" "$2"
}

webp() {
  local source=$1 output=$2
  local codec=libwebp
  local extra=(-quality 82 -compression_level 6)
  if [[ ${source,,} == *.gif ]]; then
    codec=libwebp_anim
    extra=(-loop 0 -q:v 82)
  fi
  ffmpeg -hide_banner -loglevel error -y -i "$source" -an -c:v "$codec" "${extra[@]}" -f webp "$output"
}

animated_avif() {
  ffmpeg -hide_banner -loglevel error -y -i "$1" -fps_mode passthrough \
    -c:v libaom-av1 -crf 30 -cpu-used 6 -pix_fmt yuv420p -f avif "$2"
}

if [[ -d $root ]]; then
  declare -A originals=()
  while IFS= read -r -d '' file; do
    case ${file,,} in
      *.jpg|*.jpeg|*.png|*.gif)
        stem=${file%.*}
        if [[ -v originals[$stem] ]]; then
          echo "multiple originals for $stem" >&2
          exit 1
        fi
        originals[$stem]=1
        ;;
    esac
  done < <(find "$root" -type f -print0)

  while IFS= read -r -d '' source; do
    case ${source,,} in
      *.jpg|*.jpeg|*.png|*.gif|*.webp) ;;
      *) continue ;;
    esac
    stem=${source%.*}
    if [[ ${source,,} == *.webp && -v originals[$stem] ]]; then
      continue
    fi
    input=$source
    converted=
    if [[ ${source,,} == *.webp && ( ! -f $stem.jxl || $source -nt $stem.jxl || ! -f $stem.avif || $source -nt $stem.avif ) ]]; then
      converted=$(mktemp -d "${TMPDIR:-/tmp}/blog-webp-XXXXXXXX")
      input=$converted/source.png
      ffmpeg -hide_banner -loglevel error -y -i "$source" -frames:v 1 "$input"
    fi
    encode "$source" .jxl jxl "$input"
    if [[ ${source,,} == *.gif ]]; then
      encode "$source" .avif animated_avif "$source"
    else
      encode "$source" .avif avif "$input"
    fi
    if [[ ${source,,} != *.webp ]]; then
      encode "$source" .webp webp "$source"
    fi
    [[ -z $converted ]] || rm -rf -- "$converted"
    converted=
  done < <(find "$root" -type f -print0)
fi

echo "images: $generated variants generated"
