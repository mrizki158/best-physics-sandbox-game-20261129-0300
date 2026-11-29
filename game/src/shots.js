// Screenshot scenes: each one sets the world up deterministically (seeded
// RNG, fixed step counts) so the same URL always renders the same frame.
// The four shots are the cover plus one per mode, each showing the game at
// its most complete: parts in motion, a structure mid-collapse, the toolbar
// and a visible construction result.

import { FIELD } from './config.js';
import { makeRng, rangeFloat, rangeInt } from './rng.js';
import { buildBall, buildBeam, buildBlock, buildBridge, buildCliffs, buildHouse, buildPyramid, buildSand, buildTower, newGroup } from './materials.js';

/**
 * Run the world forward `steps` fixed steps, then hand back. Used by the
 * screenshot driver so the frame is settled, not mid-spawn. Mode logic
 * advances too, so scores and timers read true in the shot.
 */
export function settle(game, steps) {
  for (let i = 0; i < steps; i++) {
    game.world.step();
    game.modes.update(1 / 60);
  }
}

/** Cover: free build with a tower, a bridge, balloons, balls and sand. */
export function shotCover(game) {
  const { world, modes } = game;
  modes.setMode('free', game);
  const rng = makeRng(20261129);
  const gTower = newGroup();
  buildTower(world, 180, FIELD.groundY, gTower);
  const gHouse = newGroup();
  buildHouse(world, 480, FIELD.groundY, gHouse);
  buildCliffs(world);
  buildBridge(world, 830, 1170, 648, newGroup());
  // Wooden trestles under the bridge ends, feet pinned to the ground.
  for (const bx of [830, 1170]) {
    const post = buildBeam(world, bx, 648, bx, FIELD.groundY, 'wood', newGroup());
    if (post) {
      post.b.fixed = true;
      post.b.invMass = 0;
    }
  }
  // Balls mid-bounce over the scene.
  for (let i = 0; i < 5; i++) {
    const p = buildBall(world, 300 + i * 150, 180 + rangeFloat(rng, -40, 60), 'rubber');
    if (p) { p.px = p.x - rangeFloat(rng, 1, 3); p.py = p.y - rangeFloat(rng, -2, 2); }
  }
  // Balloons floating up with ropes tied to a plank.
  for (let i = 0; i < 3; i++) {
    const bx = 900 + i * 60;
    const b = buildBall(world, bx, 300 - i * 30, 'balloon');
    if (b) b.py = b.y + 2;
  }
  buildBeam(world, 880, 380, 1060, 380, 'wood', newGroup());
  // A sand pile and a half-built beam the player is dragging.
  for (let i = 0; i < 40; i++) {
    buildSand(world, 90 + rangeFloat(rng, -30, 30), FIELD.groundY - 10 - rangeFloat(rng, 0, 40));
  }
  buildBeam(world, 640, 480, 760, 420, 'steel', newGroup());
  buildBeam(world, 640, 480, 640, 600, 'wood', newGroup());
  game.tools.setTool('steel');
  game.renderer.drag = { x1: 640, y1: 480, x2: 800, y2: 400, material: 'steel' };
  modes.partsBuilt = 47;
  modes.score = 47;
  modes.say('Free build — 47 parts and counting. Drag a tool to build!', 999);
  settle(game, 95);
}

/** Collapse: the demo tower mid-fall after a quake, debris everywhere. */
export function shotCollapse(game) {
  const { world, modes } = game;
  modes.setMode('demolish', game);
  world.reset();
  const rng = makeRng(77);
  const g = newGroup();
  buildTower(world, 480, FIELD.groundY, g);
  buildPyramid(world, 1020, FIELD.groundY, newGroup());
  modes.demoGroup = g;
  modes.bombsLeft = 3;
  modes.bombsUsed = 2;
  modes.score = 0;
  // One bomb at the tower's foot, then a quake: the tower topples instead
  // of vaporising, so the shot catches it mid-collapse.
  const b1 = buildBall(world, 470, 640, 'bomb');
  if (b1) b1.fuse = 0.05;
  settle(game, 8);
  world.quake(900);
  settle(game, 18);
  // A few balls rain down through the wreckage.
  for (let i = 0; i < 4; i++) {
    buildBall(world, 420 + i * 90, 120 + rangeFloat(rng, 0, 80), 'rubber');
  }
  settle(game, 10);
  game.tools.setTool('bomb');
  modes.say(`BOOM! The tower is coming down — ${modes.score}% rubble below the line.`, 999);
}

/** Bridge test: the anvil dropping onto a player-built steel bridge. */
export function shotBridge(game) {
  const { world, modes } = game;
  modes.setMode('bridge', game);
  const rng = makeRng(4242);
  // Player-style truss on top of the demo bridge: wooden diagonals.
  const g = newGroup();
  buildBeam(world, 500, 648, 620, 560, 'wood', g);
  buildBeam(world, 620, 560, 780, 648, 'wood', g);
  // The anvil is already falling toward the deck.
  modes.dropAnvil();
  const anvil = modes.anvilPts;
  if (anvil) {
    for (const p of anvil) {
      p.y = 380;
      // Verlet velocity is (pos - prev): prev above pos means falling.
      p.py = p.y - 4;
    }
  }
  settle(game, 26);
  // A balloon drifts by, and a ball bounces off the left cliff.
  buildBall(world, 1050, 240, 'balloon');
  const ball = buildBall(world, 240, 200, 'rubber');
  if (ball) ball.px = ball.x - 4;
  settle(game, 6);
  game.tools.setTool('steel');
  modes.say('Anvil incoming! Hold it 10 seconds to pass the load test.', 999);
}

/** Free build, second angle: house + pyramid + sand + rope swing. */
export function shotFree(game) {
  const { world, modes } = game;
  modes.setMode('free', game);
  const rng = makeRng(99);
  buildHouse(world, 120, FIELD.groundY, newGroup());
  buildPyramid(world, 980, FIELD.groundY, newGroup());
  // A rope swing hanging from a wooden frame, feet pinned to the ground.
  const g = newGroup();
  buildBeam(world, 520, 300, 700, 300, 'wood', g);
  const post1 = buildBeam(world, 520, 300, 520, FIELD.groundY, 'wood', g);
  const post2 = buildBeam(world, 700, 300, 700, FIELD.groundY, 'wood', g);
  for (const post of [post1, post2]) {
    if (post) {
      post.b.fixed = true;
      post.b.invMass = 0;
    }
  }
  const swingL = buildBeam(world, 580, 300, 580, 430, 'rope', g);
  const swingR = buildBeam(world, 660, 300, 660, 430, 'rope', g);
  if (swingL && swingR) {
    buildBeam(world, swingL.b.x, swingL.b.y, swingR.b.x, swingR.b.y, 'wood', g);
    swingL.b.px = swingL.b.x - 3;
  }
  // Sand pouring into a pile under the swing.
  for (let i = 0; i < 60; i++) {
    buildSand(world, 610 + rangeFloat(rng, -46, 46), FIELD.groundY - 8 - rangeFloat(rng, 0, 70));
  }
  // Balls scattered mid-bounce, kept clear of the pyramid.
  for (let i = 0; i < 4; i++) {
    const p = buildBall(world, 380 + rangeInt(rng, -40, 120), 200 + rangeInt(rng, 0, 120), 'rubber');
    if (p) p.px = p.x - rangeFloat(rng, 1, 4);
  }
  buildBall(world, 150, 500, 'balloon');
  modes.partsBuilt = 63;
  modes.score = 63;
  game.tools.setTool('rope');
  modes.say('63 parts: house, pyramid, rope swing, sand pile. What will you build?', 999);
  settle(game, 80);
}

export const SHOTS = { cover: shotCover, collapse: shotCollapse, bridge: shotBridge, free: shotFree };
