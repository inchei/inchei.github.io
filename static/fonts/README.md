# Font sources

`kiwi-maru.woff2` is the primary input. `fonts/WenYuanRoundedSC-Regular.woff2`
is WenYuan Rounded SC Regular v1.110, converted from the upstream TrueType font
to WOFF2. The source is
<https://github.com/takushun-wu/WenYuanFonts/blob/v1.110/ttf/WenYuanRoundedSC-Regular.ttf>
(TTF SHA-256 `8609ea189b6cedef06f842486702a8132732eb98df11f2db161b04745cdd2bca`).
WenYuan Rounded follows mainland Chinese glyph conventions, not Hong Kong
regional forms. The source font is outside `static/`, so Hugo does not
publish the full fallback source file.

Both fonts are licensed under SIL OFL 1.1; see OFL-KiwiMaru.txt and
OFL-WenYuan.txt. To regenerate the merged font, install
`scripts/requirements-fonts.txt` and run:

```sh
python scripts/merge-fonts.py static/fonts/kiwi-maru.woff2 fonts/WenYuanRoundedSC-Regular.woff2 static/fonts/blog-rounded.woff2
```

The merged derivative retains Kiwi's existing characters and uses WenYuan
Rounded only for missing Unicode codepoints. Fallback glyph hints are removed
because their original font-wide hinting tables are incompatible with Kiwi.
Its internal family name is Blog Rounded. Subfont creates page-specific
subsets of this derivative. Regenerate it when either input changes; the build
uses the checked-in merged file and does not require Python.
