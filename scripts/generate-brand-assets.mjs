import { readFileSync, writeFileSync } from 'node:fs';
import { zipSync } from 'fflate';
import sharp from 'sharp';

const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
const master = read('public/first-flight.svg');
const forest = '#113536';
const paper = '#F5F1E9';
const brass = master.match(/<svg[^>]+fill="(#[0-9a-f]{6})"/i)?.[1];
if (!brass) throw new Error('The master needs a hex fill on the root SVG.');
const iconFile = 'src/app/icon.svg';
const mode = process.argv[2];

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

if (mode === '--write') writeFileSync(iconFile, icon);
if (read(iconFile) !== icon) throw new Error('Stale favicon. Run npm run brand:generate.');
if (mode === '--check') process.exit(0);

const letters = paths(read('src/brand/wordmark.svg'));
const kit = {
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

await exportArt('favicon', icon, [16, 32, 48, 180]);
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
  await exportArt(theme + '/mark', mark, [512, 1024]);
  await exportArt(theme + '/lockup', lockup, [960, 1920]);
  samples.push(`<section style="background:${background}">${lockup.replace('<svg', '<svg width="300"')}
    ${[16, 24, 32, 64].map(w => mark.replace('<svg', `<svg width="${w}"`)).join('')}</section>`);
}

kit['proof.html'] = Buffer.from(`<!doctype html><meta charset="utf-8"><title>First Flight</title>
<style>section{display:flex;flex-wrap:wrap;gap:24px;align-items:center;padding:24px}</style>
${samples.join('\n')}
<section>${[16, 32, 48, 180].map(w => `<img alt="Favicon ${w}" src="favicon-${w}.png">`).join('')}</section>`);
writeFileSync('public/evofera-brand.zip', zipSync(kit, { mtime: new Date(2020, 0, 1) }));
console.log('Created public/evofera-brand.zip');
