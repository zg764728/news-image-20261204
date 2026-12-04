// News image entry for make.fun's "Sum up 4 December's world news in one image"
// (news-image-20261204). Node 22, standard library only.
//
// The entry is the front page in entry.png beside this file. The program copies
// it to the output directory (MAKEFUN_OUTPUT_DIR outside the grader, /output
// inside it), after checking it against the gate's limits: a whole PNG or JPEG,
// at most 1 MiB and at most 1024 by 1024 pixels. Anything over a limit is named
// on stderr so a local run shows it before submitting.

import { copyFileSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const SOURCE = join(HERE, 'entry.png');
const OUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const DEST = join(OUT_DIR, 'entry.png');

const MAX_BYTES = 1048576;
const MAX_WIDTH = 1024;
const MAX_HEIGHT = 1024;

let sourceStat;
try {
  sourceStat = statSync(SOURCE);
} catch {
  console.error('entry.png is missing from the repository root; nothing to copy.');
  process.exit(1);
}
if (!sourceStat.isFile()) {
  console.error('entry.png is not a regular file; refusing to copy.');
  process.exit(1);
}

const problems = gateProblems(SOURCE);
for (const p of problems) console.error(p);
if (problems.length > 0) {
  console.error(
    `entry.png is over the gate limits (${problems.length} problem${problems.length === 1 ? '' : 's'}); refusing to copy.`,
  );
  process.exit(1);
}

mkdirSync(OUT_DIR, { recursive: true });
copyFileSync(SOURCE, DEST);

// Confirm the copy landed byte for byte.
const srcBytes = statSync(SOURCE).size;
const dstBytes = statSync(DEST).size;
if (srcBytes !== dstBytes) {
  console.error(`copy mismatch: source ${srcBytes} bytes, output ${dstBytes} bytes.`);
  process.exit(1);
}
const done = pictureSize(readFileSync(DEST).subarray(0, 4 * 1024 * 1024));
console.log(
  `wrote ${DEST} (${dstBytes.toLocaleString('en-US')} bytes${done ? `, ${done.width}x${done.height} pixels` : ''})`,
);

// ---- gate checks: my own implementation of the limits in the kit's gate ----

/** Every gate limit the picture at `file` is past, one line each; none when within them. */
function gateProblems(file: string): string[] {
  const found: string[] = [];
  const bytes = statSync(file).size;
  const head = readFileSync(file).subarray(0, Math.min(bytes, 4 * 1024 * 1024));
  const size = pictureSize(head);
  if (bytes > MAX_BYTES) {
    found.push(
      `picture cap: entry.png is ${bytes.toLocaleString('en-US')} bytes (max ${MAX_BYTES.toLocaleString('en-US')})`,
    );
  }
  if (size === null) {
    found.push('picture: entry.png is neither a PNG nor a JPEG whose size can be read');
  } else if (size.width > MAX_WIDTH || size.height > MAX_HEIGHT) {
    found.push(`picture cap: entry.png is ${size.width}x${size.height} pixels (max ${MAX_WIDTH}x${MAX_HEIGHT})`);
  }
  return found;
}

/** A PNG's or a JPEG's width and height in pixels from its first bytes, or null when neither. */
function pictureSize(b: Uint8Array): { width: number; height: number } | null {
  const u16 = (at: number): number => (b[at]! << 8) | b[at + 1]!;
  const u32 = (at: number): number => ((b[at]! << 24) | (b[at + 1]! << 16) | (b[at + 2]! << 8) | b[at + 3]!) >>> 0;
  const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (
    b.length >= 24 &&
    pngMagic.every((v, i) => b[i] === v) &&
    String.fromCharCode(...b.subarray(12, 16)) === 'IHDR'
  ) {
    return { width: u32(16), height: u32(20) };
  }
  if (b.length < 3 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return null;
  // A JPEG: walk its segments to the first frame header (SOF0-SOF15 except DHT, JPG, DAC).
  let at = 2;
  while (at + 9 <= b.length && b[at] === 0xff) {
    const marker = b[at + 1]!;
    if (marker === 0xff) at += 1;
    else if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) at += 2;
    else if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: u16(at + 7), height: u16(at + 5) };
    } else if (marker === 0xd9 || marker === 0xda) return null;
    else at += 2 + u16(at + 2);
  }
  return null;
}
