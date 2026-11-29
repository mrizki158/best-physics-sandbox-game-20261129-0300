// Part factories: everything the player can build is assembled here from
// points and constraints, one material at a time. Demo structures (tower,
// bridge, house, pyramid, cliffs) are built from the same factories, so a
// demo is exactly what a player could build by hand.

import { FIELD, MATERIALS, GRID, ANVIL_MASS, BOMB_FUSE } from './config.js';
import { Point, Constraint } from './physics.js';

let nextGroup = 1;
export function newGroup() {
  return nextGroup++;
}

/** Find a live point within `tol` of (x, y), or null. Used to snap beams to joints. */
export function findJoint(world, x, y, tol = 14) {
  let best = null;
  let bestD = tol;
  for (const p of world.points) {
    if (p.dead || p.radius > 12) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) { best = p; bestD = d; }
  }
  return best;
}

export function snap(v) {
  return Math.round(v / GRID) * GRID;
}

function makePoint(world, x, y, material, opts = {}) {
  const m = MATERIALS[material];
  const p = new Point(x, y, {
    radius: opts.radius ?? 5,
    mass: (opts.mass ?? m.density) * (opts.massScale ?? 1),
    bounce: m.bounce,
    material,
    fixed: opts.fixed ?? false,
    gravityScale: material === 'balloon' ? -0.55 : 1,
    fuse: opts.fuse ?? null,
    group: opts.group ?? 0,
    vx: opts.vx ?? 0,
    vy: opts.vy ?? 0,
  });
  return world.addPoint(p);
}

/** Lay a beam between two points (creating joints where none exist). */
export function buildBeam(world, x1, y1, x2, y2, material, group = 0) {
  const m = MATERIALS[material];
  const a = findJoint(world, x1, y1) ?? makePoint(world, x1, y1, material, { group });
  const b = findJoint(world, x2, y2) ?? makePoint(world, x2, y2, material, { group });
  if (a === b) return null;
  if (world.linkBetween(a, b)) return null;
  const c = new Constraint(a, b, {
    material,
    breakStrain: m.breakStrain,
    stiffness: m.stiffness,
    kind: material === 'rope' ? 'rope' : 'beam',
    group,
  });
  world.addConstraint(c);
  return { a, b, c };
}

/** A square block: 4 corner joints + 4 edges + 2 diagonals, so it holds shape. */
export function buildBlock(world, cx, cy, size, material, group = 0) {
  const m = MATERIALS[material];
  const h = size / 2;
  const corners = [
    makePoint(world, cx - h, cy - h, material, { radius: 6, mass: m.density * 1.6, group }),
    makePoint(world, cx + h, cy - h, material, { radius: 6, mass: m.density * 1.6, group }),
    makePoint(world, cx + h, cy + h, material, { radius: 6, mass: m.density * 1.6, group }),
    makePoint(world, cx - h, cy + h, material, { radius: 6, mass: m.density * 1.6, group }),
  ];
  if (corners.some((p) => p === null)) return null;
  const edges = [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]];
  for (const [i, j] of edges) {
    world.addConstraint(new Constraint(corners[i], corners[j], {
      material, breakStrain: m.breakStrain, stiffness: 1, kind: 'beam', group,
    }));
  }
  return corners;
}

/** A single round part: a bouncy ball, a balloon, or a ticking bomb. */
export function buildBall(world, x, y, material, group = 0) {
  const m = MATERIALS[material];
  const radius = material === 'balloon' ? 22 : material === 'bomb' ? 13 : 16;
  const p = makePoint(world, x, y, material, {
    radius,
    mass: m.density * (material === 'balloon' ? 0.4 : 1.4),
    group,
    fuse: material === 'bomb' ? BOMB_FUSE : null,
  });
  return p;
}

/** One grain of sand: a small loose point, no links. */
export function buildSand(world, x, y, group = 0) {
  return makePoint(world, x, y, 'sand', { radius: 3.5, mass: 0.35, group });
}

/** A heavy anvil for the bridge load test: a dense 2x2 block. */
export function buildAnvil(world, x, y, group = 0) {
  const pts = buildBlock(world, x, y, 54, 'steel', group);
  if (!pts) return null;
  for (const p of pts) {
    p.mass = ANVIL_MASS;
    p.invMass = 1 / ANVIL_MASS;
    p.radius = 9;
    p.material = 'steel';
  }
  return pts;
}

// ---- demo structures -------------------------------------------------------

/** A 5-storey wooden tower with cross-bracing, standing on the ground. */
export function buildTower(world, baseX, baseY, group) {
  const w = 130;
  const storey = 62;
  const floors = 5;
  const joints = [];
  for (let f = 0; f <= floors; f++) {
    const y = baseY - f * storey;
    const row = [];
    for (let i = 0; i < 2; i++) {
      const p = makePoint(world, baseX + i * w, y, 'wood', { group, fixed: f === 0 });
      row.push(p);
    }
    joints.push(row);
    if (f > 0) {
      const prev = joints[f - 1];
      for (const [a, b] of [[0, 0], [1, 1], [0, 1], [1, 0]]) {
        world.addConstraint(new Constraint(prev[a], row[b], {
          material: 'wood', breakStrain: MATERIALS.wood.breakStrain, kind: 'beam', group,
        }));
      }
    }
    if (f > 0) {
      world.addConstraint(new Constraint(row[0], row[1], {
        material: 'wood', breakStrain: MATERIALS.wood.breakStrain, kind: 'beam', group,
      }));
    }
  }
  // A flag on top, so a collapse is easy to see.
  const top = joints[floors][0];
  const tip = makePoint(world, top.x + 4, top.y - 34, 'wood', { group });
  world.addConstraint(new Constraint(top, tip, { material: 'wood', breakStrain: 0.4, kind: 'beam', group }));
  return joints;
}

/** A steel truss bridge spanning the gap between the two cliffs. */
export function buildBridge(world, x0, x1, deckY, group) {
  const span = x1 - x0;
  const panels = 6;
  const step = span / panels;
  const top = [];
  const bottom = [];
  for (let i = 0; i <= panels; i++) {
    const x = x0 + i * step;
    const end = i === 0 || i === panels;
    const b = makePoint(world, x, deckY, 'steel', { group, fixed: end });
    bottom.push(b);
    const t = makePoint(world, x, deckY - 52, 'steel', { group, fixed: end });
    top.push(t);
  }
  // A truss holds: its links are given a generous breaking strain so the
  // bridge carries its own weight plus the anvil without snapping.
  const bs = 0.28;
  for (let i = 0; i < panels; i++) {
    world.addConstraint(new Constraint(bottom[i], bottom[i + 1], { material: 'steel', breakStrain: bs, kind: 'beam', group }));
    world.addConstraint(new Constraint(top[i], top[i + 1], { material: 'steel', breakStrain: bs, kind: 'beam', group }));
    world.addConstraint(new Constraint(bottom[i], top[i], { material: 'steel', breakStrain: bs, kind: 'beam', group }));
    world.addConstraint(new Constraint(bottom[i], top[i + 1], { material: 'steel', breakStrain: bs, kind: 'beam', group }));
    world.addConstraint(new Constraint(bottom[i + 1], top[i], { material: 'steel', breakStrain: bs, kind: 'beam', group }));
  }
  world.addConstraint(new Constraint(bottom[panels], top[panels], { material: 'steel', breakStrain: bs, kind: 'beam', group }));
  return { top, bottom };
}

/** A little house: wooden frame, glass windows, stone chimney. */
export function buildHouse(world, baseX, baseY, group) {
  const w = 170;
  const h = 120;
  const c = [
    makePoint(world, baseX, baseY, 'wood', { group, fixed: true }),
    makePoint(world, baseX + w, baseY, 'wood', { group, fixed: true }),
    makePoint(world, baseX, baseY - h, 'wood', { group }),
    makePoint(world, baseX + w, baseY - h, 'wood', { group }),
    makePoint(world, baseX + w / 2, baseY - h - 62, 'wood', { group }),
  ];
  const links = [[0, 1], [0, 2], [1, 3], [2, 3], [2, 4], [3, 4], [0, 3], [1, 2]];
  for (const [a, b] of links) {
    world.addConstraint(new Constraint(c[a], c[b], { material: 'wood', breakStrain: 0.22, kind: 'beam', group }));
  }
  // Glass window panes inside the frame.
  buildBeam(world, baseX + 34, baseY - 84, baseX + 78, baseY - 84, 'glass', group);
  buildBeam(world, baseX + 92, baseY - 84, baseX + 136, baseY - 84, 'glass', group);
  // Stone chimney.
  buildBlock(world, baseX + w - 26, baseY - h - 40, 34, 'stone', group);
  return c;
}

/** A stone pyramid: stacked blocks, heavy, fun to topple. Blocks in a row
 * are mortared to their neighbours and to the row below (brittle stone
 * links), so the stack stands on its own and only breaks under a real hit.
 */
export function buildPyramid(world, baseX, baseY, group) {
  const size = 46;
  const rows = 4;
  // Brickwork: odd rows shift half a block, so no two corners ever coincide
  // (coincident joint points repel each other and blow the stack apart).
  const pitch = size + 2;
  const built = [];
  for (let r = 0; r < rows; r++) {
    const count = rows - r;
    // The base row rests exactly on the ground (bottom corners at
    // groundY - radius), so landing never has to shove it apart.
    const y = baseY - size / 2 - 6 - r * size;
    const x0 = baseX - (count * pitch) / 2 + pitch / 2 + (r % 2) * (pitch / 2);
    const row = [];
    for (let i = 0; i < count; i++) {
      row.push(buildBlock(world, x0 + i * pitch, y, size, 'stone', group));
    }
    built.push(row);
  }
  const mortar = (a, b) => {
    if (!a || !b || a === b) return;
    if (world.linkBetween(a, b)) return;
    // Mortar is tougher than raw stone: it holds under a shake, but a
    // hard hit still cracks it.
    world.addConstraint(new Constraint(a, b, {
      material: 'stone', breakStrain: 0.12, kind: 'beam', group,
    }));
  };
  for (let r = 0; r < built.length; r++) {
    const row = built[r];
    for (let i = 0; i < row.length; i++) {
      const block = row[i];
      if (!block) continue;
      // Mortar to the next block in the same row.
      const next = row[i + 1];
      if (next) {
        mortar(block[1], next[0]);
        mortar(block[2], next[3]);
      }
      // Mortar to the blocks underneath (nearest corners below).
      const below = built[r - 1];
      if (below) {
        for (const corner of [block[2], block[3]]) {
          let best = null;
          let bestD = 40;
          for (const b of below) {
            if (!b) continue;
            for (const c of [b[0], b[1]]) {
              const d = Math.hypot(c.x - corner.x, c.y - corner.y);
              if (d < bestD) { best = c; bestD = d; }
            }
          }
          if (best) mortar(corner, best);
        }
      }
    }
  }
}

/** The two cliffs that frame the bridge gap, as pinned anchor points. */
export function buildCliffs(world) {
  const anchors = [];
  for (const x of [380, 420, 460, 820, 860, 900]) {
    const p = makePoint(world, x, 648, 'steel', { radius: 4, fixed: true });
    anchors.push(p);
  }
  return anchors;
}
