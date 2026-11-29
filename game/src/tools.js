// Tools: what the mouse does. Each tool is one way to touch the world —
// drag a beam between two joints, drop a block or a ball, pour sand, grab
// a part and pull it, or erase. The pointer state machine lives here so
// main.js stays about the loop and the HUD.

import { MATERIALS, TOOLS, GRID } from './config.js';
import { buildBall, buildBeam, buildBlock, buildSand, findJoint, snap } from './materials.js';

export class Toolbelt {
  constructor(game) {
    this.game = game;
    this.tool = TOOLS[0];
    this.down = false;
    this.dragStart = null; // {x, y} world coords where a drag began
    this.dragPoint = null; // the joint a beam drag started from
    this.grabbed = null; // point currently held by the grab tool
    this.lastPour = 0;
  }

  setTool(id) {
    const t = TOOLS.find((x) => x.id === id);
    if (t) {
      this.tool = t;
      this.dragStart = null;
      this.dragPoint = null;
      this.grabbed = null;
      this.game.renderer.drag = null;
    }
  }

  setToolByKey(key) {
    const k = key.toUpperCase();
    const t = TOOLS.find((x) => x.key === k);
    if (t) this.setTool(t.id);
  }

  pointerDown(wx, wy) {
    const game = this.game;
    const world = game.world;
    this.down = true;
    const kind = this.tool.kind;
    if (kind === 'beam') {
      const sx = snap(wx);
      const sy = snap(wy);
      this.dragStart = { x: sx, y: sy };
      this.dragPoint = findJoint(world, sx, sy) ?? null;
      game.renderer.drag = { x1: sx, y1: sy, x2: sx, y2: sy, material: this.tool.material };
    } else if (kind === 'block') {
      const built = buildBlock(world, snap(wx), snap(wy), 52, this.tool.material);
      if (built) game.modes.onPartBuilt('block');
    } else if (kind === 'ball') {
      const p = buildBall(world, wx, wy, this.tool.material);
      if (p) game.modes.onPartBuilt(this.tool.material);
    } else if (kind === 'pour') {
      this.pour(wx, wy);
    } else if (kind === 'grab') {
      const near = world.near(wx, wy, 26);
      this.grabbed = near[0] ?? null;
      if (this.grabbed && this.grabbed.fixed) this.grabbed = null;
    } else if (kind === 'erase') {
      this.erase(wx, wy);
    } else if (kind === 'pointer') {
      const near = world.near(wx, wy, 20);
      game.renderer.selected = near[0] ?? null;
    }
  }

  pointerMove(wx, wy) {
    const game = this.game;
    const world = game.world;
    game.renderer.hover = { x: wx, y: wy };
    if (!this.down) return;
    const kind = this.tool.kind;
    if (kind === 'beam' && this.dragStart) {
      game.renderer.drag = {
        x1: this.dragStart.x,
        y1: this.dragStart.y,
        x2: snap(wx),
        y2: snap(wy),
        material: this.tool.material,
      };
    } else if (kind === 'pour') {
      this.pour(wx, wy);
    } else if (kind === 'grab' && this.grabbed) {
      // Pull the held point toward the cursor; hard pulls tear links.
      const p = this.grabbed;
      const dx = wx - p.x;
      const dy = wy - p.y;
      p.px = p.x - dx * 0.35;
      p.py = p.y - dy * 0.35;
    } else if (kind === 'erase') {
      this.erase(wx, wy);
    }
  }

  pointerUp(wx, wy) {
    const game = this.game;
    const world = game.world;
    this.down = false;
    if (this.tool.kind === 'beam' && this.dragStart) {
      const x2 = snap(wx);
      const y2 = snap(wy);
      const len = Math.hypot(x2 - this.dragStart.x, y2 - this.dragStart.y);
      if (len >= GRID) {
        const built = buildBeam(world, this.dragStart.x, this.dragStart.y, x2, y2, this.tool.material);
        if (built) game.modes.onPartBuilt('beam');
      }
    }
    this.dragStart = null;
    this.dragPoint = null;
    this.grabbed = null;
    game.renderer.drag = null;
  }

  pour(wx, wy) {
    const now = this.game.world.time;
    if (now - this.lastPour < 0.03) return;
    this.lastPour = now;
    for (let i = 0; i < 3; i++) {
      const jx = (Math.random() - 0.5) * 14;
      const built = buildSand(this.game.world, wx + jx, wy + (Math.random() - 0.5) * 10);
      if (built && i === 0) this.game.modes.onPartBuilt('sand');
    }
  }

  erase(wx, wy) {
    const world = this.game.world;
    for (const p of world.near(wx, wy, 30)) {
      if (p.fixed) continue;
      world.removePoint(p);
    }
  }
}

/** Toolbar button geometry, laid out from the canvas width. */
export function layoutToolbar(canvasW, canvasH) {
  const ty = canvasH - 92;
  const tools = [];
  const bw = 72;
  const gap = 5;
  let x = 12;
  for (const t of TOOLS) {
    const mat = t.material ? MATERIALS[t.material] : null;
    tools.push({
      id: t.id,
      label: t.label,
      sub: mat ? mat.short : t.kind === 'pointer' ? 'INSPECT' : t.kind === 'grab' ? 'PULL' : 'DELETE',
      key: t.key,
      x, y: ty + 10, w: bw, h: 62,
    });
    x += bw + gap;
  }
  const actions = [];
  const aw = 96;
  let ax = canvasW - 12 - aw;
  for (const [id, label, hot] of [
    ['reset', 'RESET', false],
    ['quake', 'QUAKE!', true],
    ['anvil', 'DROP ANVIL', false],
  ]) {
    actions.push({ id, label, hot, x: ax, y: ty + 10, w: aw, h: 62 });
    ax -= aw + gap;
  }
  actions.reverse();
  return { tools, actions };
}

/** Mode buttons across the top bar. */
export function layoutModes(canvasW) {
  const modes = [
    { id: 'free', label: 'FREE BUILD' },
    { id: 'bridge', label: 'BRIDGE TEST' },
    { id: 'demolish', label: 'DEMOLITION' },
  ];
  const bw = 128;
  const gap = 8;
  let x = 430;
  return modes.map((m) => {
    const b = { ...m, x, y: 12, w: bw, h: 40 };
    x += bw + gap;
    return b;
  });
}
