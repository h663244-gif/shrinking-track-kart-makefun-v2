// main.ts — hand-in program for Shrinking Track Kart Grand Prix.
// Copies game/ and screenshots/ from this repository to the output
// directory (/output in the grader, MAKEFUN_OUTPUT_DIR elsewhere),
// validates the hand-in shape (index.html present, 3-4 screenshots within
// the size cap, no symlinks), and writes dossier.json with the kit's
// buildDossier. Node 22 standard library only; deterministic: file lists
// are sorted and two runs write identical bytes.

import {
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const SCREENSHOT_MAX_BYTES = 262144;
const SCREENSHOT_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png']);

function listFilesRecursive(dir) {
  const files = [];
  const entries = readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name));
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isSymbolicLink()) {
      throw new Error(`symlinks are not allowed in the hand-in: ${full}`);
    }
    if (entry.isDirectory()) files.push(...listFilesRecursive(full));
    else if (entry.isFile()) files.push(full);
  }
  return files;
}

function copyTree(sourceDir, targetDir) {
  let copied = 0;
  let bytes = 0;
  for (const file of listFilesRecursive(sourceDir)) {
    const rel = relative(sourceDir, file);
    const target = join(targetDir, rel);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(file, target);
    copied += 1;
    bytes += statSync(file).size;
  }
  return { copied, bytes };
}

function validateScreenshots(screenshotsDir) {
  const shots = readdirSync(screenshotsDir)
    .filter((name) => SCREENSHOT_EXTENSIONS.has(extname(name).toLowerCase()))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    throw new Error(`expected 3 or 4 screenshots, found ${shots.length}`);
  }
  for (const name of shots) {
    const file = join(screenshotsDir, name);
    if (!lstatSync(file).isFile()) throw new Error(`not a file: ${file}`);
    const size = statSync(file).size;
    if (size > SCREENSHOT_MAX_BYTES) {
      throw new Error(`screenshot ${name} is ${size} bytes, over the 256 KiB cap`);
    }
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) {
      throw new Error(`screenshot name is not gate-safe: ${name}`);
    }
  }
  return shots;
}

function validateGame(gameDir) {
  const indexFile = join(gameDir, 'index.html');
  if (!existsSync(indexFile)) throw new Error('game/index.html is missing');
  if (statSync(indexFile).size > 1024 * 1024) {
    throw new Error('game/index.html is over the 1 MiB cap');
  }
  const files = listFilesRecursive(gameDir);
  if (files.length === 0) throw new Error('game/ is empty');
  return files.length;
}

function main() {
  const gameDir = join(repoRoot, 'game');
  const screenshotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(screenshotsDir)) throw new Error('screenshots/ is missing');
  const gameFileCount = validateGame(gameDir);
  const shots = validateScreenshots(screenshotsDir);

  mkdirSync(outputDir, { recursive: true });
  for (const stale of ['game', 'screenshots', 'dossier.json']) {
    rmSync(join(outputDir, stale), { recursive: true, force: true });
  }
  const gameCopy = copyTree(gameDir, join(outputDir, 'game'));
  const shotCopy = copyTree(screenshotsDir, join(outputDir, 'screenshots'));
  if (gameCopy.copied !== gameFileCount) {
    throw new Error('game copy count mismatch');
  }
  const dossier = buildDossier(outputDir, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: SCREENSHOT_MAX_BYTES },
    game_max_files: 993,
    game_max_bytes: 50331648,
  });
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  const dossierBytes = statSync(join(outputDir, 'dossier.json')).size;
  console.log(
    `handed in ${gameCopy.copied} game files (${gameCopy.bytes} bytes), ` +
    `${shotCopy.copied} screenshots [${shots.join(', ')}], ` +
    `dossier.json ${dossierBytes} bytes -> ${outputDir}`);
}

main();
