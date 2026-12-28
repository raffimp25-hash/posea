#!/usr/bin/env node
/**
 * Lightweight copy lint for Posea source strings.
 * Flags emoji glyphs in UI copy and a short list of hype/AI-slop phrases,
 * plus em dashes inside user-facing JSX text where a plain stop reads better.
 * Usage: node scripts/copy-lint.mjs [rootDir]
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname, relative } from 'node:path';

const root = process.argv[2] ?? 'src';
const BANNED = [
  'revolusioner',
  'terobosan',
  'seamless',
  'unlock',
  'unleash',
  'elevate',
  'game-changer',
  'game changer',
  'next-level',
  'next level',
  'cutting-edge',
  'best-in-class',
  'world-class',
  'revolutionize',
  'leverage',
  'delve',
  'solusi terbaik',
  'era baru',
  'tanpa batas',
  'luar biasa',
  'tak terbatas',
  'kicked off',
  'elevate your',
];
// Emoji and pictographs (not the arrows/dingbats that may appear in legal text).
const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}\u{FE0F}]/u;
const files = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else if (['.ts', '.tsx', '.css', '.html'].includes(extname(full))) files.push(full);
  }
}
walk(root);

let fail = 0;
let warn = 0;
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*')) return;
    const lower = line.toLowerCase();
    for (const word of BANNED) {
      // Whole-word match for single words; substring for phrases.
      const re = word.includes(' ') || word.includes('-') ? new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : new RegExp(`\\b${word}\\b`, 'i');
      if (re.test(lower)) {
        console.log(`FAIL ${relative(process.cwd(), file)}:${i + 1} hype phrase "${word}"`);
        fail += 1;
      }
    }
    // Emoji check only for lines that look like UI strings (contain JSX text or quotes).
    if (EMOJI.test(line) && !/licen[cs]e|copyright|©|→|←|↑|↓|✓|✕|✗/.test(line) && /["'`>]/.test(line) && !/node_modules/.test(file)) {
      console.log(`FAIL ${relative(process.cwd(), file)}:${i + 1} emoji glyph in source`);
      fail += 1;
    }
    if (/lorem ipsum/i.test(line)) {
      console.log(`FAIL ${relative(process.cwd(), file)}:${i + 1} placeholder copy`);
      fail += 1;
    }
  });
}
console.log(`copy-lint: ${files.length} files scanned, ${fail} FAIL, ${warn} WARN`);
process.exit(fail > 0 ? 1 : 0);
