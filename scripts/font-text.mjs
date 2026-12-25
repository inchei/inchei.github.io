// Uses @turntrout/subfont v1.13.0 (MIT); © 2017 Peter Brandt Müller,
// © 2024–2026 Alexander Turner. License: https://github.com/AlexanderMattTurner/subfont/blob/v1.13.0/LICENSE
// Source for static tracing and character deduplication:
// https://github.com/AlexanderMattTurner/subfont/blob/v1.13.0/src/fontTracerWorker.ts
// https://github.com/AlexanderMattTurner/subfont/blob/v1.13.0/src/fontFaceHelpers.ts
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
const subfontDir = path.dirname(require.resolve("@turntrout/subfont/package.json"));
const subfontRequire = createRequire(require.resolve("@turntrout/subfont/package.json"));
const postcss = subfontRequire("postcss");
const cssnano = subfontRequire("cssnano");
const trace = require(path.join(subfontDir, "lib/fontTracerWorker.js"));
const { uniqueCharsFromArray } = require(path.join(subfontDir, "lib/fontFaceHelpers.js"));
const getCssRulesByProperty = require(path.join(subfontDir, "lib/getCssRulesByProperty.js"));
const extractReferencedCustomPropertyNames = require(path.join(subfontDir, "lib/extractReferencedCustomPropertyNames.js"));

// font-tracer requests these properties from subfont's CSS rule parser.
// https://github.com/AlexanderMattTurner/subfont/blob/v1.13.0/src/getCssRulesByProperty.ts
// The CSS is still passed to subfont intact; this only fingerprints its inputs.
const tracedProperties = [
  "font-family", "font-style", "font-weight", "font-variant", "font-stretch",
  "font-variation-settings", "animation-timing-function", "content", "quotes",
  "list-style-type", "display", "animation-name", "text-transform",
  "transition-property", "transition-duration", "counter-increment",
  "counter-reset", "counter-set", "white-space",
];

export function fontRelevantCss(css) {
  const rules = getCssRulesByProperty(tracedProperties, css, {});
  // Match font-tracer's elimination of custom properties not reachable from
  // the properties it actually traces.
  const queue = [...tracedProperties];
  const seen = new Set();
  for (const prop of queue) {
    for (const { value } of rules[prop] || []) {
      for (const name of extractReferencedCustomPropertyNames(value)) {
        if (!seen.has(name)) {
          seen.add(name);
          queue.push(name);
        }
      }
    }
  }
  for (const prop of Object.keys(rules)) {
    if (prop.startsWith("--") && !seen.has(prop)) delete rules[prop];
  }
  // The CSS rule parser does not return @font-face descriptors, @namespace,
  // or font-feature declarations. Subfont consumes these outside font-tracer.
  const extra = [];
  postcss.parse(css).walk((node) => {
    if (node.type === "atrule" && /^(font-face|namespace)$/i.test(node.name)) {
      extra.push(node.toString());
    } else if (node.type === "decl" && node.parent?.type === "rule" &&
               /^font-(?:feature-settings|variant(?:-|$))/.test(node.prop.toLowerCase())) {
      extra.push([node.parent.selector, node.prop, node.value, node.important]);
    }
  });
  // PostCSS gives every parser input a random `id`; omitting the input
  // metadata keeps the cache fingerprint stable across processes.
  return JSON.stringify({ rules, extra }, (key, value) =>
    key === "inputs" ? undefined : value,
  );
}

// Reapply only subfont's verified font-family substitutions to a fresh copy
// of the original stylesheet. Do not reuse its cached layout/paint rules.
export function refreshSubsetStylesheet(css, cachedCss) {
  const fresh = postcss.parse(css);
  const cached = postcss.parse(cachedCss);
  fresh.walkAtRules(/^font-face$/i, (rule) => rule.remove());

  function families(sheet) {
    const result = [];
    sheet.walkDecls(/^font-family$/i, (decl) => {
      if (decl.parent?.type !== "rule") return;
      const context = [];
      for (let node = decl.parent; node?.parent; node = node.parent) {
        if (node.type === "rule") context.unshift(node.selector);
        if (node.type === "atrule") context.unshift(`@${node.name} ${node.params}`);
      }
      result.push({ decl, context: JSON.stringify(context) });
    });
    return result;
  }

  const originals = families(fresh);
  const rewritten = families(cached);
  if (originals.length !== rewritten.length) return null;
  let substitutions = 0;
  for (let i = 0; i < originals.length; i++) {
    const original = originals[i];
    const subset = rewritten[i];
    if (original.context !== subset.context) return null;
    // The current subfont version quotes replaced family names with single
    // quotes. Reject unknown transformations rather than serving stale CSS.
    const restored = subset.decl.value.replace(/'([^']+)__subset'/g, '"$1"');
    if (restored !== original.decl.value) return null;
    if (restored !== subset.decl.value) {
      original.decl.value = subset.decl.value;
      substitutions++;
    }
  }
  return substitutions ? fresh.toString() : null;
}

export async function minifyCss(css) {
  const result = await postcss([cssnano()]).process(css, { from: undefined });
  return result.css;
}

export function tracedFontText(html, css) {
  const textByProps = trace({
    htmlText: html,
    stylesheetsWithPredicates: [{ text: css, predicates: {} }],
  });
  // Cache check precedes subfont's font-URL snapping. Separate property groups
  // conservatively so a font change cannot silently reuse an old subset.
  const groups = new Map();
  for (const { text, props } of textByProps) {
    const key = JSON.stringify(props);
    if (!groups.has(key)) groups.set(key, { props, texts: [] });
    groups.get(key).texts.push(text);
  }
  return [...groups.values()]
    .map(({ props, texts }) => ({ props, text: uniqueCharsFromArray(texts) }))
    .sort((a, b) => {
      const left = JSON.stringify(a);
      const right = JSON.stringify(b);
      return left < right ? -1 : left > right ? 1 : 0;
    });
}
