#!/usr/bin/env python3
"""Add missing Unicode glyphs from WenYuan Rounded to Kiwi Maru."""
import copy
import sys

from fontTools.ttLib import TTFont
from fontTools.ttLib.tables.ttProgram import Program


def main(kiwi_path, fallback_path, output_path):
    kiwi = TTFont(kiwi_path)
    fallback = TTFont(fallback_path)
    if kiwi["head"].unitsPerEm != fallback["head"].unitsPerEm:
        raise ValueError("Font units per em do not match")

    original = kiwi.getBestCmap()
    missing = {cp: name for cp, name in fallback.getBestCmap().items() if cp not in original}
    source_glyf = fallback["glyf"]
    target_glyf = kiwi["glyf"]
    original_order = list(kiwi.getGlyphOrder())
    existing_names = set(original_order)
    names = {}

    def add_glyph(source_name):
        if source_name in names:
            return names[source_name]
        target_name = "fallback." + source_name
        while target_name in existing_names:
            target_name += "_"
        names[source_name] = target_name
        existing_names.add(target_name)
        glyph = copy.deepcopy(source_glyf[source_name])
        # Hint programs refer to the source font's global hinting tables,
        # which are not compatible with Kiwi's tables.
        if hasattr(glyph, "program"):
            glyph.program = Program()
            glyph.program.fromBytecode([])
        if glyph.isComposite():
            for component in glyph.components:
                component.glyphName = add_glyph(component.glyphName)
        target_glyf[target_name] = glyph
        kiwi["hmtx"].metrics[target_name] = fallback["hmtx"].metrics[source_name]
        if "vmtx" in kiwi:
            kiwi["vmtx"].metrics[target_name] = fallback["vmtx"].metrics[source_name]
        return target_name

    for codepoint, source_name in missing.items():
        add_glyph(source_name)

    # Preserve all original cmap entries and only fill absent Unicode values.
    for table in kiwi["cmap"].tables:
        if table.isUnicode() and table.format in (4, 12):
            for cp, source_name in missing.items():
                if table.format == 12 or cp <= 0xFFFF:
                    table.cmap.setdefault(cp, names[source_name])

    kiwi.setGlyphOrder(original_order + list(names.values()))
    # The merged font is a derivative, not the original Kiwi font.
    for record in kiwi["name"].names:
        replacements = {0: "Copyright 2020 The Kiwi Maru Project Authors; Copyright 2024-2026 Takushun Wu and contributors. See OFL-WenYuan.txt and OFL-KiwiMaru.txt. SIL Open Font License 1.1.", 1: "Blog Rounded", 3: "Blog Rounded Regular 1.0", 4: "Blog Rounded Regular", 6: "BlogRounded-Regular", 16: "Blog Rounded"}
        if record.nameID in replacements:
            record.string = replacements[record.nameID].encode(record.getEncoding())
    kiwi.flavor = "woff2"
    kiwi.save(output_path)
    print(f"Merged {len(missing)} fallback codepoints into {output_path}")


if __name__ == "__main__":
    main(*sys.argv[1:])
