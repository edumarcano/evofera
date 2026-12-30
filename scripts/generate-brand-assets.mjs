import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { zipSync } from 'fflate';
import sharp from 'sharp';

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const master = read('public/first-flight.svg');
const forest = '#113536';
const paper = '#F5F1E9';
const brass = master.match(/<svg[^>]+fill="(#[0-9a-f]{6})"/i)?.[1];
if (!brass) throw new Error('The master needs a hex fill on the root SVG.');
const mode = process.argv[2];

function trackedAsset(file, svg) {
  if (mode === '--write') writeFileSync(file, svg);
  else if (read(file) !== svg) throw new Error(`Stale ${file}. Run npm run brand:generate.`);
}

function paths(svg) {
  const start = svg.indexOf('<path ');
  if (start < 0 || !svg.trimEnd().endsWith('</svg>')) throw new Error('Expected SVG paths');
  return svg.slice(start, svg.lastIndexOf('</svg>')).trim();
}

const symbol = paths(master);
const icon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-3 -3 70 70" fill="${brass}">
  <!-- Generated from public/first-flight.svg by npm run brand:generate -->
  <rect x="-3" y="-3" width="70" height="70" rx="17" fill="${forest}"/>
  ${symbol}
</svg>
`;

trackedAsset('public/icon.svg', icon);
trackedAsset('public/first-flight-light.svg', master.replace(brass, forest));

// Reuse the master's contours. Spread the compass arcs away from the toes
// and open the bird's silhouette before rasterizing at small sizes.
function opticalIcon(size) {
  const contours = symbol.match(/M[^Z]+Z/g);
  if (contours?.length !== 4) throw new Error('Expected two arcs, a track and a bird.');
  const [left, right, track, bird] = contours;
  const offset = size === 16 ? 2 : 1;
  return icon.replace(symbol, `
    <path transform="translate(-${offset} 0)" d="${left}"/>
    <path transform="translate(${offset} 0)" d="${right}"/>
    <path d="${track}" stroke="${brass}" stroke-width="${size === 16 ? 1.2 : 0}" stroke-linejoin="round"/>
    <path transform="translate(32 32) scale(${size === 16 ? '.9 1' : '.96 .98'}) translate(-32 -32)"
      fill="${forest}" stroke="${forest}" stroke-width="${size === 16 ? 1.2 : 0.5}"
      stroke-linejoin="round" d="${bird}"/>`);
}

async function renderFavicon(size) {
  const svg = size < 48 ? opticalIcon(size) : icon;
  const raster = sharp(Buffer.from(svg), { density: 1200 }).resize(size);
  if (size >= 48) return raster.png().toBuffer();

  // Tighten partially covered pixels while preserving the palette and alpha.
  const gain = size === 16 ? 1.95 : 1.5;
  const { data, info } = await raster.raw().toBuffer({ resolveWithObject: true });
  const low = Buffer.from(forest.slice(1), 'hex');
  const high = Buffer.from(brass.slice(1), 'hex');
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const mid = (low[c] + high[c]) / 2;
      const value = mid + (data[i + c] - mid) * gain;
      data[i + c] = Math.round(Math.max(low[c], Math.min(high[c], value)));
    }
  }
  if (size === 16) {
    // Snap the two edges of the north toe just above the bird's head.
    for (const x of [6, 9]) high.copy(data, (4 * size + x) * 4);
  }
  return sharp(data, { raw: info }).png().toBuffer();
}

const favicons = {};
for (const size of [16, 32, 48, 180]) {
  const name = `favicon-${size}.png`;
  favicons[name] = await renderFavicon(size);
  if (mode !== '--check') writeFileSync('public/' + name, favicons[name]);
}
if (mode === '--icons') process.exit(0);
if (mode === '--write') mkdirSync('docs/brand', { recursive: true });

const letters = paths(read('src/brand/wordmark.svg'));
const kit = {
  ...favicons,
  'favicon.svg': Buffer.from(icon),
  'brand.md': Buffer.from(read('docs/brand.md')),
  'font-licenses.txt': Buffer.from(read('public/font-licenses.txt')),
};

async function exportArt(name, svg, widths) {
  kit[name + '.svg'] = Buffer.from(svg);
  for (const width of widths) {
    kit[`${name}-${width}.png`] = await sharp(Buffer.from(svg), { density: 1200 })
      .resize(width).png().toBuffer();
  }
}

const samples = [];
for (const [theme, ink, type, background] of [
  ['dark', brass, paper, forest],
  ['light', forest, forest, paper],
  ['black', '#000000', '#000000', '#FFFFFF'],
  ['white', '#FFFFFF', '#FFFFFF', '#000000'],
]) {
  const mark = master.replace(brass, ink);
  const lockup = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 64" fill="${ink}">
  <title>Evofera</title>
  ${symbol}
  <g fill="${type}" transform="translate(80 4) scale(.056)">${letters}</g>
</svg>`;
  if (theme === 'dark' || theme === 'light') trackedAsset(`docs/brand/evofera-${theme}.svg`, lockup);
  if (mode === '--check') continue;
  await exportArt(theme + '/mark', mark, [512, 1024]);
  await exportArt(theme + '/lockup', lockup, [960, 1920]);
  samples.push(`<section style="background:${background}">${lockup.replace('<svg', '<svg width="300"')}
    ${[16, 24, 32, 64].map(w => mark.replace('<svg', `<svg width="${w}"`)).join('')}</section>`);
}

if (mode === '--check') process.exit(0);
kit['proof.html'] = Buffer.from(`<!doctype html><meta charset="utf-8"><title>First Flight</title>
<style>section{display:flex;flex-wrap:wrap;gap:24px;align-items:center;padding:24px}</style>
${samples.join('\n')}
<section>${[16, 32, 48, 180].map(w => `<img alt="Favicon ${w}" src="favicon-${w}.png">`).join('')}</section>`);
writeFileSync('public/evofera-brand.zip', zipSync(kit, { mtime: new Date(2020, 0, 1) }));
console.log('Created public/evofera-brand.zip');
