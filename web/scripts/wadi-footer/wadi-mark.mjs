#!/usr/bin/env node
/**
 * Wadi footer mark generator (GR-UI-7). Part of the rulebook's legs/wadi-footer/ kit.
 *
 * Bakes the arm's name, set in Climate Crisis, into SVG outlines and composes it
 * behind the shared Wadi ridge (the footer "wordmark cutout"). The browser
 * downloads no font (no FOUT, no layout shift): the art ships as one static SVG.
 *
 * Shared branding: every arm gets the same ridge and geometry; only the name and
 * the two colours change. Do not edit the geometry or ridge.svg in an arm.
 *
 * Geometry is authored on the 1440 px desktop frame and scales uniformly:
 *   - wordmark: Climate Crisis at 120 px (smaller only if the name would overflow
 *     the 1200 px content column), starting at x = 120, baseline 131 px above the
 *     footer bottom, kerned like Figma
 *   - ridge: ridge.svg next to this script (1440 × 202, drawn by the network
 *     owner), full-bleed, bottom-aligned, drawn in front of the word
 *
 * Writes (paths relative to the current directory):
 *   public/wadi/mark.svg                   wordmark + ridge, colours baked in
 *   src/components/wadi/mark.generated.ts  content-hashed URL, size and alt text only
 * so pages carry no path data and no web font. A --module ending in .json
 * writes the same values as JSON (for arms that don't use TypeScript).
 *
 * Usage (run from your web app's root, where package.json lists opentype.js):
 *   node scripts/wadi-footer/wadi-mark.mjs --name "Internet ki Wadi" --accent "#3DDC97" --ground "#0B1B2B"
 *   node scripts/wadi-footer/wadi-mark.mjs --name "Internet ki Wadi" --format preview > preview.svg
 *
 * --name    the strip name, always "[Subdomain] ki Wadi" (GR-UI-7), e.g. "Tekken ki Wadi" (required)
 * --accent  wordmark + ridge line colour (default #FFD400)
 * --ground  fill below the ridge = the footer background (default #111417)
 * --public  output folder for mark.svg, inside public/ (default public/wadi)
 * --module  generated module path (default src/components/wadi/mark.generated.ts)
 * --cache   font download folder (default node_modules/.cache/wadi-footer)
 *
 * Font: Climate Crisis (SIL OFL 1.1), downloaded once into the cache folder.
 */
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

// Resolve opentype.js from the arm's own node_modules (the current directory),
// so the script also runs straight from a rulebook clone.
const require = createRequire(join(process.cwd(), "package.json"));
const opentype = require("opentype.js");

const HERE = dirname(fileURLToPath(import.meta.url));
const CC_URL =
  "https://github.com/google/fonts/raw/main/ofl/climatecrisis/ClimateCrisis%5BYEAR%5D.ttf";

const FRAME_W = 1440; // desktop design frame
const CONTENT_X = 120; // content column start at 1440 (1240 wrap, 20 px padding)
const CONTENT_W = 1200;
const RIDGE_H = 211; // mark coordinate space: y = RIDGE_H is the footer bottom
const RIDGE_FILE = join(HERE, "ridge.svg"); // the shared Wadi ridge: same for every arm
const WORD_SIZE = 120; // px on the 1440 frame
const WORD_BASELINE = 131; // Figma: wordmark baseline above the footer bottom (ink top at 221)

const r1 = (n) => Math.round(n * 10) / 10;

const args = process.argv.slice(2);
const get = (k, fallback) => {
  const i = args.indexOf(`--${k}`);
  return i >= 0 && args[i + 1] !== undefined ? args[i + 1] : fallback;
};

async function loadFont(
  FONT_PATH = resolve(get("cache", "node_modules/.cache/wadi-footer"), "ClimateCrisis.ttf"),
  FONT_URL = CC_URL,
) {
  if (!existsSync(FONT_PATH)) {
    process.stderr.write(`Downloading font (OFL) → ${FONT_PATH}\n`);
    const res = await fetch(FONT_URL);
    if (!res.ok) throw new Error(`Font download failed: HTTP ${res.status}`);
    mkdirSync(dirname(FONT_PATH), { recursive: true });
    writeFileSync(FONT_PATH, Buffer.from(await res.arrayBuffer()));
  }
  const font = typeof opentype.loadSync === "function" ? opentype.loadSync(FONT_PATH) : undefined;
  if (!font) {
    // opentype.js 2.x stubs out loadSync; this generator is written for 1.x.
    process.stderr.write("wadi-mark: needs opentype.js 1.x. Run: npm i -D opentype.js@^1.3.4\n");
    process.exit(1);
  }
  font.gposKern = gposKerning(readFileSync(FONT_PATH));
  return font;
}

/**
 * Pair kerning from the GPOS `kern` feature, read straight from the font binary.
 * opentype.js 1.3.4 skips Extension lookups (type 9), and Climate Crisis keeps
 * pairs like W→a (−70 units) in one, so Figma and browsers kern the word but
 * opentype.js would not. Returns (leftGlyphIndex, rightGlyphIndex) → font units.
 */
function gposKerning(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const u16 = (o) => dv.getUint16(o);
  const i16 = (o) => dv.getInt16(o);
  const u32 = (o) => dv.getUint32(o);
  let gpos = 0;
  for (let k = 0; k < u16(4); k++) {
    const rec = 12 + 16 * k;
    if (buf.toString("latin1", rec, rec + 4) === "GPOS") gpos = u32(rec + 8);
  }
  if (!gpos) return () => 0;

  const valueSize = (fmt) => 2 * [0, 1, 2, 3, 4, 5, 6, 7].filter((b) => fmt & (1 << b)).length;
  const xAdvance = (o, fmt) => (fmt & 4 ? i16(o + (fmt & 1 ? 2 : 0) + (fmt & 2 ? 2 : 0)) : 0);
  const coverage = (o, g) => {
    const n = u16(o + 2);
    if (u16(o) === 1) {
      for (let k = 0; k < n; k++) if (u16(o + 4 + 2 * k) === g) return k;
      return -1;
    }
    for (let k = 0; k < n; k++) {
      const r = o + 4 + 6 * k;
      if (g >= u16(r) && g <= u16(r + 2)) return u16(r + 4) + g - u16(r);
    }
    return -1;
  };
  const classOf = (o, g) => {
    if (u16(o) === 1) {
      const start = u16(o + 2);
      return g >= start && g < start + u16(o + 4) ? u16(o + 6 + 2 * (g - start)) : 0;
    }
    for (let k = 0; k < u16(o + 2); k++) {
      const r = o + 4 + 6 * k;
      if (g >= u16(r) && g <= u16(r + 2)) return u16(r + 4);
    }
    return 0;
  };
  /** PairPos subtable (format 1 or 2): x-advance adjustment, or null when the pair is not covered. */
  const pairPos = (st, a, b) => {
    const ci = coverage(st + u16(st + 2), a);
    if (ci < 0) return null;
    const v1 = u16(st + 4);
    const recSize = valueSize(v1) + valueSize(u16(st + 6));
    if (u16(st) === 1) {
      const set = st + u16(st + 10 + 2 * ci);
      for (let k = 0; k < u16(set); k++) {
        const r = set + 2 + k * (2 + recSize);
        if (u16(r) === b) return xAdvance(r + 2, v1);
      }
      return null;
    }
    const c1 = classOf(st + u16(st + 8), a);
    const c2 = classOf(st + u16(st + 10), b);
    return xAdvance(st + 16 + (c1 * u16(st + 14) + c2) * recSize, v1);
  };

  // lookups referenced by any `kern` feature, in lookup-list order
  const featureList = gpos + u16(gpos + 6);
  const lookupList = gpos + u16(gpos + 8);
  const kernLookups = new Set();
  for (let k = 0; k < u16(featureList); k++) {
    const rec = featureList + 2 + 6 * k;
    if (buf.toString("latin1", rec, rec + 4) !== "kern") continue;
    const feat = featureList + u16(rec + 4);
    for (let j = 0; j < u16(feat + 2); j++) kernLookups.add(u16(feat + 4 + 2 * j));
  }
  const pairSubtables = [...kernLookups]
    .sort((x, y) => x - y)
    .map((idx) => {
      const lookup = lookupList + u16(lookupList + 2 + 2 * idx);
      const subs = [];
      for (let k = 0; k < u16(lookup + 4); k++) {
        let st = lookup + u16(lookup + 6 + 2 * k);
        let type = u16(lookup);
        if (type === 9) {
          type = u16(st + 2);
          st += u32(st + 4);
        }
        if (type === 2) subs.push(st);
      }
      return subs;
    });

  // each lookup applies once (its first matching subtable); lookups add up
  return (a, b) =>
    pairSubtables.reduce((sum, subs) => {
      for (const st of subs) {
        const v = pairPos(st, a, b);
        if (v !== null) return sum + v;
      }
      return sum;
    }, 0);
}

/** The word as one outline, laid out glyph by glyph with GPOS kerning (see gposKerning). */
function wordPath(font, text, x, y, px) {
  const scale = px / font.unitsPerEm;
  const glyphs = font.stringToGlyphs(text);
  const path = new opentype.Path();
  let pen = x;
  glyphs.forEach((g, k) => {
    path.extend(g.getPath(pen, y, px));
    pen += g.advanceWidth * scale;
    if (k < glyphs.length - 1) pen += font.gposKern(g.index, glyphs[k + 1].index) * scale;
  });
  return path;
}

/** Parse an absolute/relative M/L/H/V/Z path into points (enough for Figma polyline exports). */
function pathPoints(d) {
  const tokens = d.match(/[MLHVZmlhvz]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const pts = [];
  let x = 0;
  let y = 0;
  let cmd = "M";
  for (let i = 0; i < tokens.length;) {
    if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
    if (cmd === "Z" || cmd === "z") continue;
    const n = () => Number(tokens[i++]);
    const rel = cmd === cmd.toLowerCase();
    switch (cmd.toUpperCase()) {
      case "M":
      case "L": {
        const nx = n();
        const ny = n();
        x = rel ? x + nx : nx;
        y = rel ? y + ny : ny;
        break;
      }
      case "H":
        x = rel ? x + n() : n();
        break;
      case "V":
        y = rel ? y + n() : n();
        break;
      default:
        throw new Error(`Unsupported path command "${cmd}" in ridge SVG (use straight segments).`);
    }
    pts.push([x, y]);
  }
  return pts;
}

/**
 * Ridgeline from a hand-drawn SVG: every point until the outline drops to the bottom
 * edge. The drawing's frame (viewBox, else height) is bottom-aligned with the footer.
 */
function ridgeFromSvg(file) {
  const svg = readFileSync(file, "utf8");
  const d = svg.match(/<path[^>]*\sd="([^"]+)"/)?.[1];
  if (!d) throw new Error(`No <path d="…"> found in ${file}`);
  const frameH = Number(
    svg.match(/viewBox="[^"]*?\s(-?[\d.]+)"/)?.[1] ??
      svg.match(/\sheight="([\d.]+)"/)?.[1] ??
      RIDGE_H,
  );
  const dy = RIDGE_H - frameH;
  const pts = pathPoints(d);
  const maxY = Math.max(...pts.map((p) => p[1]));
  const edge = [];
  for (const p of pts) {
    if (p[1] >= maxY - 2) break;
    edge.push([p[0], p[1] + dy]);
  }
  return edge;
}

/**
 * Shrink opentype path data: the variable font stores straight stems as runs of
 * collinear quadratic segments. Turn those into lines, merge collinear lines,
 * and emit compact absolute commands rounded to `dp` decimals.
 */
function compactPath(path, dp = 1) {
  const k = 10 ** dp;
  const f = (n) => {
    const v = Math.round(n * k) / k;
    return Object.is(v, -0) ? "0" : String(v);
  };
  const eps = 0.4 / k; // well under the output rounding step
  /** b lies on segment a→c (within eps) and between its ends, so a→b→c is one straight run. */
  const flat = (ax, ay, bx, by, cx, cy) => {
    const dx = cx - ax;
    const dy = cy - ay;
    const len = Math.hypot(dx, dy);
    if (len < eps) return Math.hypot(bx - ax, by - ay) < eps;
    const dist = Math.abs(dx * (by - ay) - dy * (bx - ax)) / len;
    const along = ((bx - ax) * dx + (by - ay) * dy) / len;
    return dist < eps && along >= -eps && along <= len + eps;
  };
  const out = [];
  let cx = 0;
  let cy = 0;
  for (const c of path.commands) {
    let cmd = c;
    if (c.type === "Q" && flat(cx, cy, c.x1, c.y1, c.x, c.y)) cmd = { type: "L", x: c.x, y: c.y };
    // drop zero-length lines first, or the collinear merge below would eat a real corner
    if (cmd.type === "L" && Math.hypot(cmd.x - cx, cmd.y - cy) < eps) continue;
    const prev = out[out.length - 1];
    if (cmd.type === "L" && prev?.type === "L" && out.length > 1) {
      const p0 = out[out.length - 2];
      if (p0.x !== undefined && flat(p0.x, p0.y, prev.x, prev.y, cmd.x, cmd.y)) out.pop();
    }
    out.push(cmd);
    if (cmd.type !== "Z") {
      cx = cmd.x;
      cy = cmd.y;
    }
  }
  return out
    .map((c) => {
      if (c.type === "Z") return "Z";
      if (c.type === "Q") return `Q${f(c.x1)} ${f(c.y1)} ${f(c.x)} ${f(c.y)}`;
      if (c.type === "C") return `C${f(c.x1)} ${f(c.y1)} ${f(c.x2)} ${f(c.y2)} ${f(c.x)} ${f(c.y)}`;
      return `${c.type}${f(c.x)} ${f(c.y)}`;
    })
    .join("")
    .replace(/ -/g, "-");
}

function polyline(pts) {
  return pts.map(([x, y], i) => `${i ? "L" : "M"}${r1(x)} ${r1(y)}`).join("");
}

function build(font, { name }) {
  const upm = font.unitsPerEm;
  // 120 px; a name too long for the content column is scaled down to fit it
  const fitSize = (CONTENT_W / (wordPath(font, name, 0, 0, upm).getBoundingBox().x2 || 1)) * upm;
  const px = Math.min(WORD_SIZE, Math.floor(fitSize * 10) / 10);
  // fixed baseline, so the shared ridge covers every arm's letters the same way
  const baseline = RIDGE_H - WORD_BASELINE;

  const word = wordPath(font, name, CONTENT_X, baseline, px);
  const box = word.getBoundingBox();

  let edge = ridgeFromSvg(RIDGE_FILE);
  // stretch the stroke to both viewport edges
  if (edge[0][0] > -4) edge = [[-4, edge[0][1]], ...edge];
  const last = edge[edge.length - 1];
  if (last[0] < FRAME_W + 4) edge.push([FRAME_W + 4, last[1]]);
  const right = edge[edge.length - 1][0];

  const top = Math.floor(Math.min(box.y1, ...edge.map((p) => p[1])) - 6);
  return {
    name,
    size: px,
    viewBox: `0 ${top} ${FRAME_W} ${RIDGE_H - top}`,
    word: compactPath(word, 1),
    ridgeEdge: polyline(edge),
    ridgeFill: `${polyline(edge)}L${r1(right)} ${RIDGE_H + 4}L-4 ${RIDGE_H + 4}Z`,
  };
}

/** Footer mark as a standalone, colour-baked SVG (served from public/, cached across pages). */
function markSvg(m, { accent, ground }) {
  // the media query runs against the <img> width: thinner ridge stroke on phones
  const style = `.e{fill:none;stroke:${accent};stroke-width:3px;stroke-linejoin:round;vector-effect:non-scaling-stroke}@media (max-width:767px){.e{stroke-width:1.75px}}`;
  const [, , w, h] = m.viewBox.split(" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${m.viewBox}" width="${w}" height="${h}"><style>${style}</style><path fill="${accent}" d="${m.word}"/><path fill="${ground}" d="${m.ridgeFill}"/><path class="e" d="${m.ridgeEdge}"/></svg>\n`;
}

function previewSvg(m, colours) {
  return markSvg(m, colours).replace("<svg ", `<svg style="background:${colours.ground}" `);
}

/** The generated module: content-hashed URL, intrinsic size and alt text. No path data. */
function toModule(m, { markSrc, cmd, json }) {
  const [, , w, h] = m.viewBox.split(" ").map(Number);
  if (json)
    return `${JSON.stringify({ MARK_NAME: m.name, MARK_SRC: markSrc, MARK_WIDTH: w, MARK_HEIGHT: h }, null, 2)}\n`;
  const q = JSON.stringify;
  return `// Generated by: node wadi-mark.mjs ${cmd}
// Do not edit by hand. Climate Crisis outlines (SIL OFL 1.1) live in the SVG.
/** Alt text for the footer art: the wordmark's own text, never empty. */
export const MARK_NAME = ${q(m.name)};
/** Footer wordmark cutout (colours baked in); intrinsic size on the 1440 frame. */
export const MARK_SRC = ${q(markSrc)};
export const MARK_WIDTH = ${w};
export const MARK_HEIGHT = ${h};
`;
}

const name = get("name");
if (!name) {
  process.stderr.write(
    'Usage: node wadi-mark.mjs --name "Internet ki Wadi"\n' +
      "       [--accent #FFD400] [--ground #111417] [--public public/wadi]\n" +
      "       [--module src/components/wadi/mark.generated.ts | mark.generated.json] [--cache dir]\n" +
      "       [--format preview]  (print a standalone preview SVG instead of writing files)\n",
  );
  process.exit(1);
}
// GR-UI-7: the strip name is the subdomain label, first letter upper-case, + " ki Wadi".
if (!/^[A-Z0-9][a-z0-9-]* ki Wadi$/.test(name)) {
  process.stderr.write(
    `wadi-mark: --name must be "[Subdomain] ki Wadi" (GR-UI-7), e.g. "Tekken ki Wadi" for tekken.[primary-domain]. Got: "${name}"\n`,
  );
  process.exit(1);
}
const colours = { accent: get("accent", "#FFD400"), ground: get("ground", "#111417") };
const font = await loadFont();
const mark = build(font, { name });

if (get("format") === "preview") {
  process.stdout.write(previewSvg(mark, colours));
} else {
  const publicDir = resolve(get("public", "public/wadi"));
  const modulePath = resolve(get("module", "src/components/wadi/mark.generated.ts"));
  const urlBase = `/${publicDir
    .split(/[\\/]public[\\/]/)
    .pop()
    .replace(/\\/g, "/")}`;
  const hash = (s) => createHash("sha256").update(s).digest("hex").slice(0, 8);

  const markText = markSvg(mark, colours);
  mkdirSync(publicDir, { recursive: true });
  writeFileSync(join(publicDir, "mark.svg"), markText);

  const cmd = args.map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(" ");
  mkdirSync(dirname(modulePath), { recursive: true });
  writeFileSync(
    modulePath,
    toModule(mark, {
      markSrc: `${urlBase}/mark.svg?v=${hash(markText)}`,
      cmd,
      json: modulePath.endsWith(".json"),
    }),
  );
  process.stderr.write(
    `Wrote ${join(publicDir, "mark.svg")} (${markText.length} B) and ${modulePath}\n`,
  );
}
