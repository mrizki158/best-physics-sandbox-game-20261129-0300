// Crumbleworks physics: a verlet point-mass engine written for this game.
// Points carry their previous position (that is the velocity), constraints
// pull pairs of points back to their rest length, and collisions keep points
// out of the ground, the walls and each other. Nothing here is a library —
// every rule below was written for this sandbox.

import { FIELD, GRAVITY, AIR_DRAG, STEP, SOLVER_PASSES, MAX_POINTS, MAX_CONSTRAINTS, BOMB_BLAST_RADIUS, BOMB_BLAST_FORCE } from './config.js';

let nextPointId = 1;
let nextConstraintId = 1;

/** A simulated point: a joint, a ball, a grain of sand, a bomb. */
export class Point {
  constructor(x, y, opts = {}) {
    this.id = nextPointId++;
    this.x = x;
    this.y = y;
    this.px = x - (opts.vx ?? 0) * STEP;
    this.py = y - (opts.vy ?? 0) * STEP;
    this.radius = opts.radius ?? 5;
    // invMass 0 = pinned to the world (a cliff anchor, a fixed joint).
    this.invMass = opts.fixed ? 0 : 1 / Math.max(0.05, opts.mass ?? 1);
    this.mass = this.invMass === 0 ? Infinity : 1 / this.invMass;
    this.material = opts.material ?? 'wood';
    this.bounce = opts.bounce ?? 0.15;
    this.fixed = !!opts.fixed;
    this.gravityScale = opts.gravityScale ?? 1;
    this.fuse = opts.fuse ?? null; // seconds left for a bomb, null otherwise
    this.dead = false;
    this.group = opts.group ?? 0; // demo-structure id, for scoring
    this.sleep = 0;
  }
}

/** A link between two points: a beam, a rope, a springy strut. */
export class Constraint {
  constructor(a, b, opts = {}) {
    this.id = nextConstraintId++;
    this.a = a;
    this.b = b;
    this.rest = opts.rest ?? Math.hypot(b.x - a.x, b.y - a.y);
    this.material = opts.material ?? 'wood';
    this.breakStrain = opts.breakStrain ?? 0.22;
    this.stiffness = opts.stiffness ?? 1;
    this.kind = opts.kind ?? 'beam'; // beam | rope | spring
    this.broken = false;
    this.strain = 0; // 0 = relaxed, 1 = at breaking point (for the renderer)
    this.group = opts.group ?? 0;
  }
}

export class World {
  constructor() {
    this.points = [];
    this.constraints = [];
    this.time = 0;
    this.brokenCount = 0;
    this.explosions = []; // {x, y, t} blast rings for the renderer
    this.shake = 0; // remaining quake energy, decays each step
    this.events = []; // human-readable log lines for the HUD ticker
  }

  reset() {
    this.points = [];
    this.constraints = [];
    this.time = 0;
    this.brokenCount = 0;
    this.explosions = [];
    this.shake = 0;
    this.events = [];
  }

  addPoint(p) {
    if (this.points.length >= MAX_POINTS) return null;
    this.points.push(p);
    return p;
  }

  addConstraint(c) {
    if (this.constraints.length >= MAX_CONSTRAINTS) return null;
    this.constraints.push(c);
    return c;
  }

  removePoint(p) {
    p.dead = true;
    for (const c of this.constraints) {
      if (c.a === p || c.b === p) c.broken = true;
    }
  }

  /** Points within radius r of (x, y), nearest first. */
  near(x, y, r) {
    const out = [];
    const r2 = r * r;
    for (const p of this.points) {
      if (p.dead) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 <= r2) out.push({ p, d: Math.sqrt(d2) });
    }
    out.sort((a, b) => a.d - b.d);
    return out.map((e) => e.p);
  }

  /** The live constraint (if any) directly joining two points. */
  linkBetween(a, b) {
    for (const c of this.constraints) {
      if (!c.broken && ((c.a === a && c.b === b) || (c.a === b && c.b === a))) return c;
    }
    return null;
  }

  /** A horizontal shake applied for a short while (the Quake button). */
  quake(strength) {
    this.shake = Math.max(this.shake, strength);
    this.events.push('Quake!');
  }

  step(dt = STEP) {
    this.time += dt;
    const g = GRAVITY * dt * dt;

    // 1. Integrate: verlet, with gravity, drag and quake shake.
    const shakeX = this.shake > 0 ? (Math.sin(this.time * 47) * this.shake) * dt * dt : 0;
    for (const p of this.points) {
      if (p.dead || p.fixed) continue;
      const vx = (p.x - p.px) * AIR_DRAG;
      const vy = (p.y - p.py) * AIR_DRAG;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + shakeX;
      p.y += vy + g * p.gravityScale;
      if (p.fuse !== null) {
        p.fuse -= dt;
        if (p.fuse <= 0) this.detonate(p);
      }
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 1400);

    // 2. Solve constraints several times so structures feel stiff.
    for (let pass = 0; pass < SOLVER_PASSES; pass++) {
      for (const c of this.constraints) {
        if (c.broken) continue;
        const a = c.a;
        const b = c.b;
        if (a.dead || b.dead) { c.broken = true; continue; }
        let dx = b.x - a.x;
        let dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const strain = (dist - c.rest) / c.rest;
        c.strain = Math.min(1, Math.abs(strain) / Math.max(0.001, c.breakStrain));
        // A rope only pulls when stretched; it never pushes.
        if (c.kind === 'rope' && strain <= 0) continue;
        if (Math.abs(strain) > c.breakStrain) {
          c.broken = true;
          this.brokenCount++;
          continue;
        }
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const k = c.stiffness * 0.5;
        const corr = ((dist - c.rest) / dist) * k;
        const ox = dx * corr;
        const oy = dy * corr;
        a.x += ox * (a.invMass / w);
        a.y += oy * (a.invMass / w);
        b.x -= ox * (b.invMass / w);
        b.y -= oy * (b.invMass / w);
      }
    }

    // 3. Collisions: ground, walls, then point-vs-point.
    for (const p of this.points) {
      if (p.dead || p.fixed) continue;
      const r = p.radius;
      if (p.y + r > FIELD.groundY) {
        p.y = FIELD.groundY - r;
        const vy = p.y - p.py;
        p.py = p.y + vy * p.bounce;
      }
      if (p.y - r < 0) {
        p.y = r;
        p.py = p.y - (p.y - p.py) * p.bounce;
      }
      if (p.x - r < FIELD.wallLeft) {
        p.x = FIELD.wallLeft + r;
        p.px = p.x - (p.x - p.px) * p.bounce;
      }
      if (p.x + r > FIELD.wallRight) {
        p.x = FIELD.wallRight - r;
        p.px = p.x - (p.x - p.px) * p.bounce;
      }
    }
    const pts = this.points;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      if (a.dead || a.fixed) continue;
      for (let j = i + 1; j < pts.length; j++) {
        const b = pts[j];
        if (b.dead) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const minD = a.radius + b.radius;
        const d2 = dx * dx + dy * dy;
        if (d2 >= minD * minD || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const push = (minD - d) / d;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const aw = a.invMass / w;
        const bw = b.invMass / w;
        a.x -= dx * push * aw;
        a.y -= dy * push * aw;
        b.x += dx * push * bw;
        b.y += dy * push * bw;
      }
    }

    // 3b. Point-vs-beam collision: a point may not pass through a link.
    // Without this, heavy parts slip between a deck's joints. The push
    // moves the point and its previous position together, so the contact
    // rests instead of bouncing. A swept test catches fast parts (the
    // anvil) that would jump clean over a beam in a single step.
    for (const p of pts) {
      if (p.dead || p.fixed) continue;
      for (const c of this.constraints) {
        if (c.broken || c.a === p || c.b === p) continue;
        const ax = c.a.x;
        const ay = c.a.y;
        const bx = c.b.x;
        const by = c.b.y;
        const minD = p.radius + 4;
        if (p.x < Math.min(ax, bx) - minD || p.x > Math.max(ax, bx) + minD) continue;
        if (p.y < Math.min(ay, by) - minD || p.y > Math.max(ay, by) + minD) continue;
        const dx = bx - ax;
        const dy = by - ay;
        const len2 = dx * dx + dy * dy || 1;
        // Swept: did the point cross the beam's line since last step?
        const len = Math.sqrt(len2);
        const nx0 = -dy / len;
        const ny0 = dx / len;
        const dPrev = (p.px - ax) * nx0 + (p.py - ay) * ny0;
        const dCurr = (p.x - ax) * nx0 + (p.y - ay) * ny0;
        if (dPrev * dCurr < 0 && Math.abs(dCurr) < minD + 16) {
          const tPrev = ((p.px - ax) * dx + (p.py - ay) * dy) / len2;
          const tCurr = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
          if (tPrev > -0.1 && tPrev < 1.1 && tCurr > -0.1 && tCurr < 1.1) {
            const side = dPrev >= 0 ? 1 : -1;
            const alpha = dPrev / (dPrev - dCurr);
            const cx = p.px + alpha * (p.x - p.px);
            const cy = p.py + alpha * (p.y - p.py);
            p.x = cx + nx0 * minD * side;
            p.y = cy + ny0 * minD * side;
            p.px = p.x;
            p.py = p.y;
            continue;
          }
        }
        let t = ((p.x - ax) * dx + (p.y - ay) * dy) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + dx * t;
        const cy = ay + dy * t;
        let ox = p.x - cx;
        let oy = p.y - cy;
        let d = Math.hypot(ox, oy);
        if (d >= minD) continue;
        if (d === 0) {
          // Dead centre on the beam: push along the beam's normal.
          ox = -dy;
          oy = dx;
          d = Math.hypot(ox, oy) || 1;
        }
        const push = minD - d;
        const nx = ox / d;
        const ny = oy / d;
        p.x += nx * push;
        p.y += ny * push;
        p.px += nx * push;
        p.py += ny * push;
      }
    }

    // 4. Sweep the dead.
    if (this.points.some((p) => p.dead) || this.constraints.some((c) => c.broken)) {
      this.points = this.points.filter((p) => !p.dead);
      this.constraints = this.constraints.filter((c) => !c.broken);
    }
    for (const e of this.explosions) e.t += dt;
    this.explosions = this.explosions.filter((e) => e.t < 0.6);
  }

  /** Blow a bomb up: fling everything nearby and snap its links. */
  detonate(bomb) {
    bomb.dead = true;
    this.explosions.push({ x: bomb.x, y: bomb.y, t: 0 });
    this.events.push('BOOM!');
    for (const p of this.points) {
      if (p.dead || p === bomb) continue;
      const dx = p.x - bomb.x;
      const dy = p.y - bomb.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d > BOMB_BLAST_RADIUS) continue;
      const fall = 1 - d / BOMB_BLAST_RADIUS;
      // Blast speed in px per step (light parts fly further than heavy ones).
      const dv = BOMB_BLAST_FORCE * fall * STEP * Math.min(2, p.invMass);
      const nx = dx / d;
      const ny = dy / d - 0.35;
      p.px -= nx * dv;
      p.py -= ny * dv;
    }
    for (const c of this.constraints) {
      if (c.broken) continue;
      const mx = (c.a.x + c.b.x) / 2;
      const my = (c.a.y + c.b.y) / 2;
      if (Math.hypot(mx - bomb.x, my - bomb.y) < BOMB_BLAST_RADIUS * 0.8) c.broken = true;
    }
  }
}
