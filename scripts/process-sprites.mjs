// Turns the AI sprite sheets (Figma exports) into per-exercise animation frames.
//   node scripts/process-sprites.mjs            → uses assets-src/*.png (downloads any that are missing)
//   node scripts/process-sprites.mjs --download → re-downloads every sheet first
// Output: public/sprites/<id>-a.webp, <id>-b.webp, kilo-<pose>.webp, preview.html
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const SRC = path.join(ROOT, 'assets-src');
const OUT = path.join(ROOT, 'public', 'sprites');

// ---- Tunables ----
const BG_MIN_BRIGHTNESS = 245; // a pixel is "background" if brighter than this…
const BG_MAX_SPREAD = 12;      // …and nearly grey (max − min channel below this)
const CELL_INSET = 6;          // px trimmed from each cell edge (the sheets have 2px grid lines)
const PAD_PCT = 0.04;          // padding around the union bounding box
const SIZE = 512;              // output canvas (square, bottom-aligned)
const QUALITY = 82;            // webp quality
const MAX_TOTAL_BYTES = 2 * 1024 * 1024;

// Links expire on 14.12.2026 — after that, export the images from Figma (Export → PNG → 1x) into assets-src/.
const SHEETS = {
  mascot: { url: 'https://www.figma.com/api/mcp/asset/6144164c-08b7-4756-8161-3970966046e8.png', cols: 3, rows: 2 },
  sheet1: { url: 'https://www.figma.com/api/mcp/asset/f790d6a3-51ed-426e-908d-804226094730.png', cols: 4, rows: 2 },
  sheet2: { url: 'https://www.figma.com/api/mcp/asset/8112718b-8bdc-401c-a017-be229b815590.png', cols: 4, rows: 2 },
  sheet3: { url: 'https://www.figma.com/api/mcp/asset/54ab76c4-b4b9-4bb3-bafd-d2d3a7815ee2.png', cols: 4, rows: 2 },
  sheet4: { url: 'https://www.figma.com/api/mcp/asset/e7d46b25-3217-4830-bfce-af87835cbd8b.png', cols: 4, rows: 2 },
  sheet5: { url: 'https://www.figma.com/api/mcp/asset/a3198a37-429f-4997-ba7c-107d3ca588ad.png', cols: 4, rows: 2 },
};

// Cells are numbered left→right, top→bottom, from 1. Each exercise uses two consecutive cells (a, b).
const EXERCISES = {
  sheet1: ['goblet_box_squat', 'bench', 'db_row', 'rdl'],
  sheet2: ['deadlift', 'db_ohp', 'pullup', 'hip_thrust'],
  sheet3: ['lateral_raise', 'plank', 'wallsit', 'leg_ext_iso'],
  sheet4: ['farmer_walk', 'side_plank', 'leg_press', 'incline_db'],
  sheet5: ['pulldown', 'back_ext', 'calf_raise', 'arms'],
};
const POSES = ['wave', 'celebrate', 'flex', 'drink', 'run', 'sleep']; // mascot sheet, left→right, top→bottom

async function download(force) {
  fs.mkdirSync(SRC, { recursive: true });
  for (const [name, { url }] of Object.entries(SHEETS)) {
    const file = path.join(SRC, `${name}.png`);
    if (!force && fs.existsSync(file)) continue;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}. The Figma links may have expired — export the PNGs into assets-src/.`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    console.log('downloaded', name);
  }
}

/** Cut one grid cell (minus the inset) as raw RGB. */
async function cell(sheetName, index /* 1-based */) {
  const { cols, rows } = SHEETS[sheetName];
  const img = sharp(path.join(SRC, `${sheetName}.png`)).removeAlpha();
  const { width, height } = await img.metadata();
  const cw = Math.floor(width / cols);
  const ch = Math.floor(height / rows);
  const col = (index - 1) % cols;
  const row = Math.floor((index - 1) / cols);
  const w = cw - 2 * CELL_INSET;
  const h = ch - 2 * CELL_INSET;
  const data = await img.extract({ left: col * cw + CELL_INSET, top: row * ch + CELL_INSET, width: w, height: h }).raw().toBuffer();
  return { data, w, h };
}

/**
 * Background removal by flood fill from the edges inward (not a global white key),
 * so white parts inside the figure (eyes, shoes) stay. Then a 1px alpha smoothing.
 */
function cutout({ data, w, h }) {
  const isBg = (i) => {
    const r = data[i * 3], g = data[i * 3 + 1], b = data[i * 3 + 2];
    const bright = (r + g + b) / 3;
    return bright > BG_MIN_BRIGHTNESS && Math.max(r, g, b) - Math.min(r, g, b) < BG_MAX_SPREAD;
  };
  const bg = new Uint8Array(w * h);
  const stack = [];
  const push = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = y * w + x;
    if (bg[i] || !isBg(i)) return;
    bg[i] = 1;
    stack.push(i);
  };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
  while (stack.length) {
    const i = stack.pop();
    const x = i % w, y = (i - x) / w;
    push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1);
  }
  // 1px smoothing: alpha = 3×3 average of the hard mask.
  const rgba = Buffer.alloc(w * h * 4);
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          sum += bg[yy * w + xx] ? 0 : 1; n++;
        }
      }
      const i = y * w + x;
      const a = Math.round((sum / n) * 255);
      rgba[i * 4] = data[i * 3]; rgba[i * 4 + 1] = data[i * 3 + 1]; rgba[i * 4 + 2] = data[i * 3 + 2]; rgba[i * 4 + 3] = a;
      if (!bg[i]) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
  }
  return { rgba, w, h, box: maxX < 0 ? null : { minX, minY, maxX, maxY } };
}

function unionBox(boxes, w, h) {
  const b = boxes.filter(Boolean);
  const minX = Math.min(...b.map((x) => x.minX)), minY = Math.min(...b.map((x) => x.minY));
  const maxX = Math.max(...b.map((x) => x.maxX)), maxY = Math.max(...b.map((x) => x.maxY));
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * PAD_PCT);
  const left = Math.max(0, minX - pad), top = Math.max(0, minY - pad);
  return { left, top, width: Math.min(w, maxX + pad + 1) - left, height: Math.min(h, maxY + pad + 1) - top };
}

/** Crop with the shared box, fit into SIZE×SIZE, bottom-aligned and centred. */
async function normalize(frame, box, file) {
  const cropped = await sharp(frame.rgba, { raw: { width: frame.w, height: frame.h, channels: 4 } })
    .extract(box).png().toBuffer();
  const scale = Math.min(SIZE / box.width, SIZE / box.height);
  const tw = Math.max(1, Math.round(box.width * scale)), th = Math.max(1, Math.round(box.height * scale));
  const resized = await sharp(cropped).resize(tw, th).toBuffer();
  await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: resized, left: Math.round((SIZE - tw) / 2), top: SIZE - th }])
    .webp({ quality: QUALITY, alphaQuality: 90 })
    .toFile(file);
}

async function main() {
  await download(process.argv.includes('--download'));
  fs.mkdirSync(OUT, { recursive: true });
  const written = [];

  for (const [sheet, ids] of Object.entries(EXERCISES)) {
    for (let k = 0; k < ids.length; k++) {
      const a = cutout(await cell(sheet, k * 2 + 1));
      const b = cutout(await cell(sheet, k * 2 + 2));
      if (!a.box || !b.box) throw new Error(`${sheet} ${ids[k]}: empty frame`);
      const box = unionBox([a.box, b.box], a.w, a.h); // same crop for both frames → no "jump"
      for (const [frame, suffix] of [[a, 'a'], [b, 'b']]) {
        const file = path.join(OUT, `${ids[k]}-${suffix}.webp`);
        await normalize(frame, box, file);
        written.push(file);
      }
      console.log(sheet, ids[k]);
    }
  }
  for (let i = 0; i < POSES.length; i++) {
    const f = cutout(await cell('mascot', i + 1));
    const file = path.join(OUT, `kilo-${POSES[i]}.webp`);
    await normalize(f, unionBox([f.box], f.w, f.h), file);
    written.push(file);
    console.log('pose', POSES[i]);
  }

  const total = written.reduce((s, f) => s + fs.statSync(f).size, 0);
  console.log(`${written.length} files, ${(total / 1024).toFixed(0)} KB total`);
  if (total >= MAX_TOTAL_BYTES) throw new Error(`Sprites are ${(total / 1048576).toFixed(2)} MB — over the 2 MB budget`);

  // Visual check page.
  const ex = Object.values(EXERCISES).flat();
  const tiles = [
    ...ex.map((id) => `<figure><div class="pair"><img src="${id}-a.webp"><img src="${id}-b.webp"></div><div class="anim" style="--a:url(${id}-a.webp);--b:url(${id}-b.webp)"></div><figcaption>${id}</figcaption></figure>`),
    ...POSES.map((p) => `<figure><div class="pair"><img src="kilo-${p}.webp"></div><figcaption>kilo-${p}</figcaption></figure>`),
  ].join('\n');
  fs.writeFileSync(path.join(OUT, 'preview.html'), `<!doctype html><meta charset="utf-8"><title>sprites</title>
<style>
body{font:14px system-ui;background:#0B0B10;color:#eee;margin:16px}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:12px}
figure{margin:0;background:#17171F;border-radius:16px;padding:8px}
.pair{display:flex;gap:4px}.pair img{width:50%;background:#fff;border-radius:10px;outline:1px dashed #C6FF3D44}
.anim{height:120px;margin-top:4px;background:#fff var(--a) center bottom/contain no-repeat;border-radius:10px;animation:f 1.2s steps(1) infinite}
@keyframes f{50%{background-image:var(--b)}}
figcaption{margin-top:4px;font-family:monospace}
</style><h1>5k sprites (${written.length} files, ${(total / 1024).toFixed(0)} KB)</h1><main>${tiles}</main>`);
  console.log('preview → public/sprites/preview.html');
}

main().catch((e) => { console.error(e.message); process.exit(1); });
