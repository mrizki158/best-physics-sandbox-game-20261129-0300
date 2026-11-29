// Crumbleworks — entry program (Node 22, standard library only).
//
// Hands the game in: copies this repository's game/ and screenshots/ into
// the output directory and writes /output/dossier.json with the make.fun
// library's buildDossier, so the judge can read the game and its shots.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: only text_max_bytes shapes the
// dossier bytes; the rest refuse an entry the gate would refuse (more than
// 4 screenshots or one over 256 KiB; game/ over 993 files or 48 MiB, or a
// path over 1000 bytes).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message) {
  console.error(`main.ts: ${message}`);
  process.exitCode = 1;
}

mkdirSync(out, { recursive: true });

// Start from a clean output tree so a stale file can never leak into a run.
for (const name of ['game', 'screenshots', 'dossier.json']) {
  const target = join(out, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
if (!existsSync(join(here, 'game', 'index.html'))) {
  fail('game/index.html is missing — nothing to hand in.');
  process.exit(1);
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`main.ts: wrote ${join(out, 'dossier.json')} (${dossier.byteLength} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    fail(`no dossier.json written: buildDossier refuses this entry: ${err.message}`);
  } else {
    throw err;
  }
}
