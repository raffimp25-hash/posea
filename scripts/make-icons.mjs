import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import sharp from 'sharp';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = path.join(root, 'public', 'icons');
await mkdir(iconsDir, { recursive: true });

/** Posea mark: a portrait silhouette + champagne dot, drawn in a 40-unit grid. */
function markGroup(scale, offsetX, offsetY) {
  return `<g transform="translate(${offsetX} ${offsetY}) scale(${scale})">
    <circle cx="20" cy="15.6" r="4" fill="#F7F6F2" />
    <path d="M11.4 29.2c1.1-5 4.4-7.6 8.6-7.6s7.5 2.6 8.6 7.6" fill="none" stroke="#F7F6F2" stroke-width="2.7" stroke-linecap="round" />
    <circle cx="30.2" cy="10.2" r="2.2" fill="#D4C3A3" />
  </g>`;
}

function tileSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <rect x="20" y="20" width="472" height="472" rx="136" fill="#23272C" />
    <rect x="27" y="27" width="458" height="458" rx="129" fill="none" stroke="#FFFFFF" stroke-opacity="0.1" stroke-width="6" />
    ${markGroup(12.4, 8, 8)}
  </svg>`;
}

function fullSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="#23272C" />
    ${markGroup(12.4, 8, 8)}
  </svg>`;
}

/** Maskable: mark sits inside the 80% safe zone, generous padding, full-bleed dark. */
function maskableSvg() {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
    <rect width="512" height="512" fill="#23272C" />
    ${markGroup(9.6, 64, 64)}
  </svg>`;
}

const jobs = [
  { svg: tileSvg(512), out: path.join(iconsDir, 'icon-512.png'), size: 512 },
  { svg: tileSvg(192), out: path.join(iconsDir, 'icon-192.png'), size: 192 },
  { svg: maskableSvg(), out: path.join(iconsDir, 'icon-maskable-512.png'), size: 512 },
  { svg: fullSvg(180), out: path.join(iconsDir, 'apple-touch-icon.png'), size: 180 },
];

for (const job of jobs) {
  await sharp(Buffer.from(job.svg), { density: 300 })
    .resize(job.size, job.size)
    .png()
    .toFile(job.out);
  console.log('wrote', path.relative(root, job.out));
}

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
  <rect x="1" y="1" width="38" height="38" rx="12" fill="#23272C" />
  <rect x="1.75" y="1.75" width="36.5" height="36.5" rx="11.25" fill="none" stroke="#FFFFFF" stroke-opacity="0.14" stroke-width="1.5" />
  <circle cx="20" cy="15.6" r="4" fill="#F7F6F2" />
  <path d="M11.4 29.2c1.1-5 4.4-7.6 8.6-7.6s7.5 2.6 8.6 7.6" fill="none" stroke="#F7F6F2" stroke-width="2.7" stroke-linecap="round" />
  <circle cx="30.2" cy="10.2" r="2.2" fill="#D4C3A3" />
</svg>
`;
await writeFile(path.join(root, 'public', 'favicon.svg'), favicon, 'utf8');
console.log('wrote public/favicon.svg');
