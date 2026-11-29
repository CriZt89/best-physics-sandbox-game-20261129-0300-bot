// SKYFORGE YARD — entry builder for make.fun best-physics-sandbox-game-20261129-0300.
//
// Copies the static game (game/) and its screenshots (screenshots/) into the
// grader output directory and writes dossier.json there with buildDossier
// from vendor/makefun-game.ts. Node 22 standard library only, no clock, no
// random, no network: two runs write byte-identical output.
//
// The output directory is owned by the grader. Never delete it or anything
// inside it: create directories with mkdir recursive and overwrite files in
// place. Deleting the output dir crashes the grade run (EPERM).

import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// Where the grader wants the entry. MAKEFUN_OUTPUT_DIR is set by the
// harness; /output is the documented default.
const OUTPUT_DIR = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

// This file lives at the repo root, next to game/ and screenshots/.
const REPO_ROOT = dirname(fileURLToPath(import.meta.url));

// The caps the bounty scorer hands buildDossier (from its gate.json).
const DOSSIER_CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
} as const;

/** Copy a directory tree into the output dir, overwriting files in place.
 *  Directories are created with mkdir recursive; nothing is ever deleted,
 *  so a stale file the game no longer ships simply stays harmlessly. */
function copyTree(srcDir: string, dstDir: string): void {
  mkdirSync(dstDir, { recursive: true });
  for (const name of readdirSync(srcDir).sort()) {
    const src = join(srcDir, name);
    const dst = join(dstDir, name);
    const st = statSync(src);
    if (st.isDirectory()) {
      copyTree(src, dst);
    } else if (st.isFile()) {
      copyFileSync(src, dst);
    }
    // Symbolic links and special files are not part of the game; skip them
    // rather than failing the run on an entry buildDossier would refuse.
  }
}

/** Build the entry: game/ + screenshots/ into the output dir, then the
 *  dossier. The dossier is built from what was just copied, so the file on
 *  disk always matches what the scorer computes from the same directory. */
function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyTree(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  copyTree(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));
  const dossier = buildDossier(OUTPUT_DIR, DOSSIER_CAPS);
  writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossier);
  const gameFiles = readdirSync(join(OUTPUT_DIR, 'game')).length;
  const shots = readdirSync(join(OUTPUT_DIR, 'screenshots')).length;
  console.log(`SKYFORGE YARD built: ${gameFiles} game entries, ${shots} screenshots, dossier ${dossier.length} bytes -> ${join(OUTPUT_DIR, 'dossier.json')}`);
}

main();
