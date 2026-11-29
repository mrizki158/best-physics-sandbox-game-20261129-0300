// Crumbleworks — the game itself. Wires the world, the tools, the modes and
// the renderer together: the animation loop, mouse and keyboard input, the
// HUD buttons, and the deterministic screenshot scenes (?shot=cover etc).
// No network, no libraries, no build step — plain ES modules from game/.

import { STEP } from './config.js';
import { World } from './physics.js';
import { Renderer } from './render.js';
import { Toolbelt, layoutModes, layoutToolbar } from './tools.js';
import { ModeManager, spawnDemo } from './modes.js';
import { SHOTS } from './shots.js';

export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.world = new World();
    this.renderer = new Renderer(canvas);
    this.tools = new Toolbelt(this);
    this.modes = new ModeManager(this.world);
    this.toolButtons = [];
    this.actionButtons = [];
    this.modeButtons = [];
    this.paused = false;
    this.shotMode = null;
    this.ready = false;
    this.accumulator = 0;
    this.lastTime = 0;
    this.demoMenuOpen = false;
    this.bindInput();
  }

  get tool() {
    return this.tools.tool;
  }

  start() {
    const params = new URLSearchParams(window.location.search);
    const shot = params.get('shot');
    this.resize();
    window.addEventListener('resize', () => this.resize());
    if (shot && SHOTS[shot]) {
      // Screenshot mode: build the scene, settle it, render once, and stop.
      // The driver waits for window.__shotReady before capturing.
      this.shotMode = shot;
      this.modes.setMode(shot === 'bridge' ? 'bridge' : shot === 'collapse' ? 'demolish' : 'free', this);
      SHOTS[shot](this);
      this.renderer.draw(this);
      this.ready = true;
      window.__shotReady = true;
      return;
    }
    // Interactive mode: a friendly first scene, then the loop.
    this.modes.setMode('free', this);
    spawnDemo(this.world, 'tower');
    spawnDemo(this.world, 'house');
    this.modes.say('Welcome to Crumbleworks! Pick a tool below, then drag on the canvas.', 8);
    this.lastTime = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.1, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (!this.paused) {
        this.accumulator += dt;
        while (this.accumulator >= STEP) {
          this.world.step(STEP);
          this.modes.update(STEP);
          this.accumulator -= STEP;
        }
      }
      this.renderer.draw(this);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    this.ready = true;
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.resize(w, h);
    const tb = layoutToolbar(w, h);
    this.toolButtons = tb.tools;
    this.actionButtons = tb.actions;
    this.modeButtons = layoutModes(w);
    if (this.ready) this.renderer.draw(this);
  }

  refreshHud() {
    // Button geometry depends only on the window size; recompute it.
    this.resize();
  }

  bindInput() {
    const c = this.canvas;
    const toWorld = (e) => {
      const r = c.getBoundingClientRect();
      return this.renderer.toWorld(e.clientX - r.left, e.clientY - r.top);
    };
    c.addEventListener('pointerdown', (e) => {
      const r = c.getBoundingClientRect();
      const cx = e.clientX - r.left;
      const cy = e.clientY - r.top;
      if (this.hitButton(cx, cy)) return;
      const w = toWorld(e);
      this.tools.pointerDown(w.x, w.y);
      c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', (e) => {
      const w = toWorld(e);
      this.tools.pointerMove(w.x, w.y);
    });
    c.addEventListener('pointerup', (e) => {
      const w = toWorld(e);
      this.tools.pointerUp(w.x, w.y);
    });
    c.addEventListener('pointerleave', () => {
      this.renderer.hover = null;
    });
    window.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toUpperCase();
      if (k === ' ') {
        this.paused = !this.paused;
        this.modes.say(this.paused ? 'Paused — space to resume.' : 'Resumed.', 2);
        e.preventDefault();
        return;
      }
      this.tools.setToolByKey(k);
    });
  }

  /** Did the click land on a HUD button? If so, run it and swallow the click. */
  hitButton(cx, cy) {
    for (const b of this.toolButtons) {
      if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
        this.tools.setTool(b.id);
        return true;
      }
    }
    for (const b of this.actionButtons) {
      if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
        this.runAction(b.id);
        return true;
      }
    }
    for (const b of this.modeButtons) {
      if (cx >= b.x && cx <= b.x + b.w && cy >= b.y && cy <= b.y + b.h) {
        this.modes.setMode(b.id, this);
        return true;
      }
    }
    return false;
  }

  runAction(id) {
    if (id === 'reset') {
      this.modes.setMode(this.modes.mode, this);
      this.modes.say('World reset. Build something new!', 3);
    } else if (id === 'quake') {
      this.modes.quake();
    } else if (id === 'anvil') {
      if (!this.modes.dropAnvil()) {
        this.modes.say('Switch to BRIDGE TEST to drop the anvil.', 3);
      }
    }
  }
}

// Boot: the page creates one game on its single canvas.
const canvas = document.getElementById('game');
const game = new Game(canvas);
window.__game = game;
game.start();
