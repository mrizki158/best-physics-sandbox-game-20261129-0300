// Game modes: what "winning" means in each of the three ways to play.
// Every mode shares the same sandbox and physics; only the goal, the score
// and the setup differ. Scores are plain numbers the HUD shows live.

import { FIELD, SCORE_LINE_Y, BOMB_LIMIT_DEMOLISH, ANVIL_MASS } from './config.js';
import { buildAnvil, buildBridge, buildCliffs, buildHouse, buildPyramid, buildTower, newGroup } from './materials.js';

export class ModeManager {
  constructor(world) {
    this.world = world;
    this.mode = 'free';
    this.score = 0;
    this.best = 0;
    this.partsBuilt = 0;
    this.bombsUsed = 0;
    this.bombsLeft = BOMB_LIMIT_DEMOLISH;
    this.anvilDropped = false;
    this.anvilHeldSeconds = 0;
    this.anvilPts = null;
    this.challengeState = 'build'; // build | testing | held | failed
    this.challengeTimer = 0;
    this.message = '';
    this.messageUntil = 0;
    this.demoGroup = 0;
    this.rubbleCounted = false;
  }

  setMode(mode, game) {
    this.mode = mode;
    this.score = 0;
    this.bombsUsed = 0;
    this.bombsLeft = BOMB_LIMIT_DEMOLISH;
    this.anvilDropped = false;
    this.anvilHeldSeconds = 0;
    this.anvilPts = null;
    this.challengeState = 'build';
    this.challengeTimer = 0;
    this.rubbleCounted = false;
    this.world.reset();
    if (mode === 'bridge') {
      buildCliffs(this.world);
      this.demoGroup = newGroup();
      buildBridge(this.world, 470, 810, 648, this.demoGroup);
      this.say('Span the gap with your own beams — then drop the anvil!', 6);
    } else if (mode === 'demolish') {
      this.demoGroup = newGroup();
      buildTower(this.world, 560, FIELD.groundY, this.demoGroup);
      buildPyramid(this.world, 1020, FIELD.groundY, newGroup());
      this.say('5 bombs only. Flatten the tower below the red line!', 6);
    } else {
      this.say('Free build — drag a tool, then drag on the canvas.', 6);
    }
    if (game) game.refreshHud();
  }

  say(text, seconds = 4) {
    this.message = text;
    this.messageUntil = this.world.time + seconds;
  }

  /** Called by the game when the player places a part. */
  onPartBuilt(kind) {
    this.partsBuilt++;
    if (this.mode === 'free') this.score = this.partsBuilt;
    if (kind === 'bomb') {
      this.bombsUsed++;
      if (this.mode === 'demolish') this.bombsLeft = Math.max(0, BOMB_LIMIT_DEMOLISH - this.bombsUsed);
    }
  }

  /** Drop the test anvil onto the bridge. */
  dropAnvil() {
    if (this.mode !== 'bridge' || this.anvilDropped) return false;
    this.anvilDropped = true;
    this.challengeState = 'testing';
    this.challengeTimer = 0;
    this.anvilPts = buildAnvil(this.world, 640, 300);
    this.say('Anvil dropped! Hold it for 10 seconds…', 4);
    return true;
  }

  /** Fire the quake. In bridge mode it counts as a failed test. */
  quake() {
    this.world.quake(900);
    if (this.mode === 'bridge' && this.challengeState === 'testing') {
      this.challengeState = 'failed';
      this.say('The bridge gave way under the quake!', 5);
    }
  }

  update(dt) {
    const w = this.world;
    if (this.mode === 'bridge' && this.anvilDropped && this.challengeState === 'testing') {
      this.challengeTimer += dt;
      // The anvil counts as held while its points stay above the deck line.
      const alive = this.anvilPts ? this.anvilPts.filter((p) => !p.dead) : [];
      const lowest = alive.length ? Math.max(...alive.map((p) => p.y)) : 9999;
      if (alive.length === 0 || lowest > 660) {
        this.challengeState = 'failed';
        this.say('The anvil crashed through! Rebuild and try again.', 5);
      } else if (this.challengeTimer >= 10) {
        this.challengeState = 'held';
        this.score = Math.round(ANVIL_MASS * 100 + this.challengeTimer * 10);
        this.best = Math.max(this.best, this.score);
        this.say(`HELD! Load score ${this.score} — the bridge survives.`, 6);
      } else {
        this.score = Math.round(ANVIL_MASS * 10 * this.challengeTimer);
      }
    }
    if (this.mode === 'demolish') {
      // Rubble score: share of the tower's points that ended up below the line.
      const towerPts = w.points.filter((p) => p.group === this.demoGroup);
      if (towerPts.length > 0) {
        const low = towerPts.filter((p) => p.y > SCORE_LINE_Y).length;
        const pct = Math.round((low / towerPts.length) * 100);
        this.score = pct;
        if (pct >= 90 && !this.rubbleCounted) {
          this.rubbleCounted = true;
          this.best = Math.max(this.best, pct);
          this.say('TOWER FLATTENED! 90%+ rubble — demolition complete.', 6);
        }
      }
    }
    if (this.mode === 'free') this.best = Math.max(this.best, this.score);
  }

  /** One-line status for the HUD, per mode. */
  statusLine() {
    if (this.mode === 'free') return `Parts built: ${this.partsBuilt}   ·   Best: ${this.best}`;
    if (this.mode === 'bridge') {
      if (this.challengeState === 'build') return 'Build a bridge across the gap, then press DROP ANVIL';
      if (this.challengeState === 'testing') return `Holding… ${this.challengeTimer.toFixed(1)}s / 10s — score ${this.score}`;
      if (this.challengeState === 'held') return `HELD! Load score ${this.score} — press RESET to go again`;
      return `Bridge failed at ${this.challengeTimer.toFixed(1)}s — score ${this.score}. Rebuild!`;
    }
    return `Bombs left: ${this.bombsLeft}   ·   Rubble below the line: ${this.score}%   ·   Best: ${this.best}%`;
  }
}

/** Drop a demo structure into the current world (toolbar buttons). */
export function spawnDemo(world, name) {
  const group = newGroup();
  if (name === 'tower') buildTower(world, 300, FIELD.groundY, group);
  else if (name === 'bridge') { buildCliffs(world); buildBridge(world, 470, 810, 648, group); }
  else if (name === 'house') buildHouse(world, 500, FIELD.groundY, group);
  else if (name === 'pyramid') buildPyramid(world, 640, FIELD.groundY, group);
  return group;
}
