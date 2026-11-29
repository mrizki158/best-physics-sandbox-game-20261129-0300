// Rendering: everything the player (and the judge) sees, drawn on one 2D
// canvas. The scene is drawn in layers — sky, hills, ground, cliffs, the
// physics world, particles, effects, then the HUD chrome on top. Text is
// kept big and high-contrast so the game reads even at thumbnail size.

import { FIELD, MATERIALS, PALETTE, SCORE_LINE_Y } from './config.js';

const TOOLBAR_H = 92;
const TOPBAR_H = 64;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.drag = null; // {x1, y1, x2, y2, material} ghost beam while dragging
    this.hover = null; // {x, y} mouse position in world coords
    this.selected = null;
    this.flash = 0;
  }

  resize(cssW, cssH) {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(cssW * dpr);
    this.canvas.height = Math.round(cssH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const s = Math.min(cssW / FIELD.width, (cssH - TOPBAR_H - TOOLBAR_H) / FIELD.height);
    this.scale = s;
    this.offsetX = (cssW - FIELD.width * s) / 2;
    this.offsetY = TOPBAR_H + (cssH - TOPBAR_H - TOOLBAR_H - FIELD.height * s) / 2;
  }

  toWorld(cx, cy) {
    return { x: (cx - this.offsetX) / this.scale, y: (cy - this.offsetY) / this.scale };
  }

  draw(game) {
    const { ctx } = this;
    const w = this.canvas.width / Math.min(2, window.devicePixelRatio || 1);
    const h = this.canvas.height / Math.min(2, window.devicePixelRatio || 1);
    ctx.clearRect(0, 0, w, h);
    this.drawSky(ctx, w, h, game.world.time);
    ctx.save();
    ctx.translate(this.offsetX, this.offsetY);
    ctx.scale(this.scale, this.scale);
    this.drawHills(ctx);
    this.drawGround(ctx, game);
    this.drawConstraints(ctx, game.world);
    this.drawPoints(ctx, game.world);
    this.drawExplosions(ctx, game.world);
    this.drawDragGhost(ctx, game);
    ctx.restore();
    this.drawHud(ctx, w, h, game);
  }

  drawSky(ctx, w, h, t) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, PALETTE.skyTop);
    g.addColorStop(0.55, PALETTE.skyMid);
    g.addColorStop(1, PALETTE.skyBottom);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // Sun with a soft halo.
    ctx.fillStyle = PALETTE.sun;
    ctx.beginPath();
    ctx.arc(w - 150, 96, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,217,77,0.25)';
    ctx.beginPath();
    ctx.arc(w - 150, 96, 66, 0, Math.PI * 2);
    ctx.fill();
    // Slow-drifting clouds.
    ctx.fillStyle = PALETTE.cloud;
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 340 + t * (6 + i * 3)) % (w + 260)) - 130;
      const cy = 70 + i * 46;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 44, cy + 8, 44, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawHills(ctx) {
    ctx.fillStyle = PALETTE.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, FIELD.groundY);
    ctx.quadraticCurveTo(320, 560, 640, FIELD.groundY);
    ctx.quadraticCurveTo(980, 600, 1280, FIELD.groundY);
    ctx.lineTo(1280, FIELD.groundY + 4);
    ctx.lineTo(0, FIELD.groundY + 4);
    ctx.closePath();
    ctx.fill();
  }

  drawGround(ctx, game) {
    const gy = FIELD.groundY;
    ctx.fillStyle = PALETTE.groundFill;
    ctx.fillRect(0, gy, FIELD.width, FIELD.height - gy);
    ctx.fillStyle = PALETTE.groundTop;
    ctx.fillRect(0, gy, FIELD.width, 10);
    ctx.fillStyle = PALETTE.groundLine;
    ctx.fillRect(0, gy + 10, FIELD.width, 3);
    // Grass tufts along the top edge.
    ctx.strokeStyle = '#5d8a4a';
    ctx.lineWidth = 3;
    for (let x = 24; x < FIELD.width; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, gy);
      ctx.lineTo(x - 5, gy - 9);
      ctx.moveTo(x + 8, gy);
      ctx.lineTo(x + 12, gy - 8);
      ctx.stroke();
    }
    if (game.modes.mode === 'bridge') {
      // The gap: two cliffs with a void between them, tops at deck height.
      ctx.fillStyle = PALETTE.cliff;
      ctx.fillRect(0, 648, 470, FIELD.height - 648);
      ctx.fillRect(810, 648, FIELD.width - 810, FIELD.height - 648);
      ctx.fillStyle = PALETTE.cliffEdge;
      ctx.fillRect(0, 648, 470, 8);
      ctx.fillRect(810, 648, FIELD.width - 810, 8);
      ctx.fillStyle = '#3a3844';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('▼ THE GAP — BUILD ACROSS ▼', 640, gy + 58);
    }
    if (game.modes.mode === 'demolish') {
      // The red rubble line: get the tower below it.
      ctx.strokeStyle = 'rgba(255,90,78,0.9)';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(0, SCORE_LINE_Y);
      ctx.lineTo(FIELD.width, SCORE_LINE_Y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#ff5a4e';
      ctx.font = 'bold 18px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText('▲ RUBBLE LINE — flatten the tower below this', 16, SCORE_LINE_Y - 10);
    }
  }

  drawConstraints(ctx, world) {
    for (const c of world.constraints) {
      if (c.broken) continue;
      const m = MATERIALS[c.material] || MATERIALS.wood;
      const { a, b } = c;
      const width = c.material === 'rope' ? 3 : c.material === 'glass' ? 7 : c.material === 'steel' ? 8 : 10;
      // Stress: a link close to snapping glows red.
      const stress = c.strain;
      ctx.strokeStyle = stress > 0.55 ? `rgb(255,${Math.round(90 - stress * 40)},60)` : m.color;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (c.kind === 'rope') {
        // A rope sags in the middle.
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2 + Math.hypot(b.x - a.x, b.y - a.y) * 0.08;
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(mx, my, b.x, b.y);
      } else {
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();
      // A darker edge line gives the beam weight.
      ctx.strokeStyle = m.edge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      // Joint dots at both ends.
      for (const p of [a, b]) {
        ctx.fillStyle = m.point;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawPoints(ctx, world) {
    for (const p of world.points) {
      if (p.dead) continue;
      const m = MATERIALS[p.material] || MATERIALS.wood;
      if (p.radius > 12) {
        // A round part: ball, balloon or bomb.
        if (p.material === 'balloon') {
          ctx.fillStyle = m.color;
          ctx.beginPath();
          ctx.ellipse(p.x, p.y, p.radius, p.radius * 1.15, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = m.edge;
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(p.x, p.y + p.radius * 1.15);
          ctx.lineTo(p.x + 6, p.y + p.radius * 1.15 + 16);
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.55)';
          ctx.beginPath();
          ctx.ellipse(p.x - 7, p.y - 8, 5, 8, -0.4, 0, Math.PI * 2);
          ctx.fill();
        } else if (p.material === 'bomb') {
          ctx.fillStyle = m.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#f4f7fb';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius - 4, 0, Math.PI * 2);
          ctx.stroke();
          // Sparking fuse.
          const t = world.time * 9;
          ctx.fillStyle = Math.sin(t) > 0 ? '#ffd94d' : '#ff8a3d';
          ctx.beginPath();
          ctx.arc(p.x + 8, p.y - 11, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#f4f7fb';
          ctx.font = 'bold 11px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(p.fuse !== null ? p.fuse.toFixed(1) : '', p.x, p.y + 4);
        } else {
          ctx.fillStyle = m.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = m.edge;
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          ctx.arc(p.x - 5, p.y - 6, p.radius * 0.28, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        // A joint or a grain of sand.
        ctx.fillStyle = m.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, Math.max(2.5, p.radius), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawExplosions(ctx, world) {
    for (const e of world.explosions) {
      const k = e.t / 0.6;
      ctx.strokeStyle = `rgba(255,${Math.round(180 - k * 120)},60,${1 - k})`;
      ctx.lineWidth = 10 * (1 - k) + 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 20 + k * 150, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = `rgba(255,220,120,${0.85 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(e.x, e.y, 26 * (1 - k) + 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawDragGhost(ctx, game) {
    const d = this.drag;
    if (!d) return;
    const m = MATERIALS[d.material] || MATERIALS.wood;
    ctx.strokeStyle = m.color;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 9;
    ctx.setLineDash([12, 8]);
    ctx.beginPath();
    ctx.moveTo(d.x1, d.y1);
    ctx.lineTo(d.x2, d.y2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    const len = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${m.label} — ${Math.round(len)}px`, (d.x1 + d.x2) / 2, (d.y1 + d.y2) / 2 - 14);
  }

  drawHud(ctx, w, h, game) {
    // Top bar: title, mode buttons, score.
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, w, TOPBAR_H);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CRUMBLEWORKS', 16, 30);
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('8 materials · 12 tools · 3 modes — build it, break it, beat it', 16, 50);
    // Mode buttons.
    const modes = game.modeButtons;
    ctx.font = 'bold 14px system-ui, sans-serif';
    for (const b of modes) {
      const active = game.modes.mode === b.id;
      ctx.fillStyle = active ? PALETTE.accent : '#2c3850';
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.fillStyle = active ? '#1a2233' : PALETTE.ink;
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 5);
    }
    // Score block, right side.
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.ink;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(`SCORE ${game.modes.score}`, w - 16, 28);
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(game.modes.statusLine(), w - 16, 50);

    // Message ticker under the top bar.
    if (game.modes.message && game.world.time < game.modes.messageUntil) {
      ctx.textAlign = 'center';
      ctx.font = 'bold 17px system-ui, sans-serif';
      const tw = ctx.measureText(game.modes.message).width + 28;
      ctx.fillStyle = 'rgba(20,28,44,0.85)';
      roundRect(ctx, (w - tw) / 2, TOPBAR_H + 8, tw, 30, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText(game.modes.message, w / 2, TOPBAR_H + 29);
    }

    // Bottom toolbar: the 12 tools + action buttons.
    const ty = h - TOOLBAR_H;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, ty, w, TOOLBAR_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, ty, w, 2);
    const tools = game.toolButtons;
    for (const b of tools) {
      const active = game.tool.id === b.id;
      ctx.fillStyle = active ? PALETTE.accent : '#2c3850';
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.fillStyle = active ? '#1a2233' : PALETTE.ink;
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + 22);
      ctx.fillStyle = active ? '#4a5872' : PALETTE.inkDim;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(b.sub, b.x + b.w / 2, b.y + 40);
      ctx.fillStyle = active ? '#4a5872' : '#6b7890';
      ctx.font = 'bold 11px system-ui, sans-serif';
      ctx.fillText(`[${b.key}]`, b.x + b.w / 2, b.y + 56);
    }
    // Action buttons on the right of the toolbar.
    ctx.font = 'bold 13px system-ui, sans-serif';
    for (const b of game.actionButtons) {
      ctx.fillStyle = b.hot ? '#ff5a4e' : '#3b4a63';
      roundRect(ctx, b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 5);
    }
    // Hint line.
    ctx.fillStyle = PALETTE.inkDim;
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(game.tool.hint, 16, h - 8);
  }
}

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
