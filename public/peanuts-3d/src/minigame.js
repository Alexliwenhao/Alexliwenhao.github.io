/**
 * 微信小游戏 3D 入口（同时可在浏览器 harness 运行）：
 * - WebGL 画 Three.js 场景
 * - 2D 离屏 canvas 画 HUD/标题/结算，作为 CanvasTexture 全屏叠加
 * - wx.onTouchStart 或浏览器 pointerdown 驱动
 * 不依赖 DOM 布局；所有按钮/面板都在 HUD canvas 里。
 */
import * as THREE from '../vendor/three.module.js';
import './state.js';
import './i18n.js';
import './sfx.js';
import { createWorld } from './world.js';

const S = globalThis.NUTS_STATE;
const I = globalThis.NUTS_I18N;
const SFX = globalThis.NUTS_SFX;

export { createWorld };
export const NUTS3D = {
  get state() { return globalThis.NUTS_STATE; },
  get i18n() { return globalThis.NUTS_I18N; },
  get sfx() { return globalThis.NUTS_SFX; }
};

const HAS_WX = typeof wx !== 'undefined' && wx && typeof wx.createCanvas === 'function';
const raf = typeof requestAnimationFrame === 'function'
  ? requestAnimationFrame
  : (cb) => setTimeout(() => cb(Date.now()), 16);
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
const fmt = (n) => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
const int = (v, d = 0) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const clampInt = (v, a, b) => clamp(int(v, a), a, b);

function storage() {
  if (HAS_WX && wx.getStorageSync) {
    return {
      get(k, d) { try { const v = wx.getStorageSync(k); return v === '' || v == null ? d : v; } catch (e) { return d; } },
      set(k, v) { try { wx.setStorageSync(k, v); } catch (e) {} }
    };
  }
  return {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
  };
}

function patchCanvas(c, width, height) {
  c.style = c.style || {};
  c.addEventListener = c.addEventListener || function () {};
  c.removeEventListener = c.removeEventListener || function () {};
  c.getBoundingClientRect = c.getBoundingClientRect || function () {
    return { left: 0, top: 0, width, height, right: width, bottom: height };
  };
  return c;
}

let started = false;
export function start() {
  if (started) return;
  started = true;

  const info = HAS_WX
    ? (wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync())
    : null;
  let width = HAS_WX ? info.windowWidth : 375;
  let height = HAS_WX ? info.windowHeight : 667;
  let dpr = HAS_WX ? (info.pixelRatio || 1) : (globalThis.devicePixelRatio || 1);

  if (HAS_WX) {
    globalThis.window = globalThis;
    globalThis.self = globalThis;
    if (!globalThis.performance) globalThis.performance = { now: () => Date.now() };
    if (!globalThis.devicePixelRatio) globalThis.devicePixelRatio = dpr;
    if (!globalThis.document) {
      globalThis.document = {
        createElementNS: () => patchCanvas(wx.createCanvas(), width, height),
        createElement: () => patchCanvas(wx.createCanvas(), width, height)
      };
    }
  }

  const canvas = HAS_WX
    ? patchCanvas(wx.createCanvas(), width, height)
    : patchCanvas(document.getElementById('scene'), width, height);
  if (!HAS_WX) {
    width = canvas.clientWidth || 375;
    height = canvas.clientHeight || 667;
    dpr = globalThis.devicePixelRatio || 1;
  }
  canvas.width = Math.round(width * Math.min(dpr, 2));
  canvas.height = Math.round(height * Math.min(dpr, 2));

  const world = createWorld(canvas);
  world.resize(width, height);

  // HUD 离屏 canvas：固定 2x 分辨率，绘制坐标用逻辑宽高。
  const HUD_SCALE = 2;
  const hudCanvas = HAS_WX
    ? (wx.createOffscreenCanvas
      ? wx.createOffscreenCanvas({ type: '2d', width: width * HUD_SCALE, height: height * HUD_SCALE })
      : patchCanvas(wx.createCanvas(), width, height))
    : document.createElement('canvas');
  hudCanvas.width = width * HUD_SCALE;
  hudCanvas.height = height * HUD_SCALE;
  const hctx = hudCanvas.getContext('2d');
  const hudTex = new THREE.CanvasTexture(hudCanvas);
  hudTex.colorSpace = THREE.SRGBColorSpace;
  hudTex.minFilter = THREE.LinearFilter;
  hudTex.magFilter = THREE.LinearFilter;
  hudTex.generateMipmaps = false;
  const hudScene = new THREE.Scene();
  const hudCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
  hudCam.position.z = 1;
  const hudPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.MeshBasicMaterial({ map: hudTex, transparent: true, depthTest: false, depthWrite: false })
  );
  hudScene.add(hudPlane);

  const store = storage();
  const state = S.createState(0);
  state.base = S.CFG.startNuts;
  state.total = Math.max(0, int(store.get('nuts3d.total', '0')));
  state.nuts[0] = Math.max(0, int(store.get('nuts3d.pea', '0')));
  state.nuts[1] = Math.max(0, int(store.get('nuts3d.pis', '0')));
  state.fever.level = Math.max(0, int(store.get('nuts3d.feverLvl', '0')));
  state.manStyle = clampInt(store.get('nuts3d.man', 0), 0, 4);
  state.lang = store.get('nuts3d.lang', 'zh') === 'en' ? 'en' : 'zh';
  state.titleTail = clampInt(store.get('nuts3d.titleTail', 0), 0, 3);
  state.btnStyle = clampInt(store.get('nuts3d.btnStyle', 2), 0, 3);
  state.numStyle = clampInt(store.get('nuts3d.numStyle', 1), 0, 3);

  let muted = store.get('nuts3d.muted', '0') === '1';
  const sfx = SFX ? SFX.create({ muted }) : null;
  if (sfx) sfx.scene('title');

  let runs = [];
  try { runs = JSON.parse(store.get('nuts3d.runs', '[]')) || []; } catch (e) { runs = []; }
  if (!Array.isArray(runs)) runs = [];
  let best = runs.reduce((m, r) => Math.max(m, int(r && r.score)), Math.max(0, int(store.get('nuts3d.best', '0'))));

  const ui = {
    settings: false,
    rank: false,
    phaseSeen: 'title',
    newBest: false,
    toast: null,
    flash: { type: -1, until: 0 },
    rects: {},
    paused: false
  };

  function tr(key, args) { return I ? I.t(state.lang, key, args) : key; }
  function save() {
    store.set('nuts3d.total', state.total);
    store.set('nuts3d.pea', state.nuts[0]);
    store.set('nuts3d.pis', state.nuts[1]);
    store.set('nuts3d.feverLvl', state.fever.level);
    store.set('nuts3d.man', state.manStyle);
    store.set('nuts3d.lang', state.lang);
    store.set('nuts3d.titleTail', state.titleTail);
    store.set('nuts3d.btnStyle', state.btnStyle);
    store.set('nuts3d.numStyle', state.numStyle);
    store.set('nuts3d.muted', muted ? '1' : '0');
    store.set('nuts3d.best', best);
  }
  function toast(text, ms) {
    ui.toast = { text, until: now() + (ms || 1400) / 1000 };
  }
  function vibrate(pattern) {
    try {
      if (HAS_WX && wx.vibrateShort) wx.vibrateShort({ type: 'light' });
      else if (globalThis.navigator && navigator.vibrate) navigator.vibrate(pattern || 30);
    } catch (e) {}
  }

  function submitResult() {
    const score = S.countRound(state);
    const prev = best;
    ui.newBest = score > prev;
    best = Math.max(prev, score);
    runs.push({ score, combo: state.maxCombo || 0, at: Date.now() });
    runs.sort((a, b) => (b.score - a.score) || (b.at - a.at));
    runs = runs.slice(0, 20);
    store.set('nuts3d.runs', JSON.stringify(runs));
    save();
  }

  function startGame() {
    S.startRun(state, now());
    state.phase = 'play';
    ui.phaseSeen = 'play';
    if (sfx) { sfx.resume(); sfx.scene('play'); }
    save();
  }
  function press(type) {
    if (state.phase !== 'play') return;
    if (sfx) sfx.resume();
    const r = S.press(state, type, now());
    ui.flash = { type, until: now() + 0.09 };
    if (!r.ok && r.reason === 'wrong') vibrate(30);
    else if (r.ok) save();
  }
  function revive() {
    const left = S.CFG.reviveMax - (state.revivesThisRun || 0);
    if (left <= 0) { toast(tr('toastReviveLimit'), 1600); return; }
    const r = S.revive(state, now());
    if (r.ok) {
      state.phase = 'play';
      ui.phaseSeen = 'play';
      if (sfx) sfx.scene('play');
      save();
      toast(tr('toastContinue', { n: r.left }), 1600);
    }
  }
  function again() {
    S.startRun(state, now());
    state.phase = 'play';
    ui.phaseSeen = 'play';
    if (sfx) sfx.scene('play');
    save();
  }
  function share() {
    const text = state.lang === 'en'
      ? `I laid ${S.countRound(state)} nuts this round, ${S.countTotal(state)} total.`
      : `我摆了 ${S.countRound(state)} 个，累计 ${S.countTotal(state)} 个。`;
    try {
      if (HAS_WX && wx.shareAppMessage) wx.shareAppMessage({ title: text });
      else if (navigator.share) navigator.share({ title: '一种很新的摆法 3D', text });
      else if (navigator.clipboard) navigator.clipboard.writeText(text);
      toast(text, 1600);
    } catch (e) { toast(text, 1600); }
  }
  function handleEvents(events) {
    for (const ev of events) {
      if (sfx) sfx.play(ev.type, ev.data);
      if (sfx) {
        if (ev.type === 'tap' && ev.data) sfx.voice(ev.data.type ? 'pistachio' : 'peanut');
        if (ev.type === 'hazard-start' && ev.data) {
          const k = ev.data.kind;
          if (k === 'wakame' || k === 'momonga' || k === 'fire' || k === 'koala') sfx.voice(k);
        }
        if (ev.type === 'skill-start' && ev.data) sfx.voice('skill_' + ev.data.kind);
      }
      if (ev.type === 'punish') vibrate([40, 60, 80]);
      if (ev.type === 'wrong') vibrate(30);
      if (ev.type === 'fever-start') toast(tr('toastFever'), 1600);
      if (ev.type === 'hazard-start' && ev.data) {
        const meta = S.HAZARD_META[ev.data.kind];
        if (meta && meta.tap) toast(tr('toastHazard', { name: tr('hz_' + ev.data.kind) }), 1600);
      }
    }
  }

  function onPhaseChange(prev, next) {
    if (sfx) sfx.scene(next === 'play' ? 'play' : next === 'punish' ? 'punish' : next === 'result' ? 'result' : 'title');
    if (next === 'result' && prev !== 'result') submitResult();
  }

  // ---------- HUD 绘制 ----------
  const R = {};

  function rr(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    hctx.beginPath();
    hctx.moveTo(x + r, y);
    hctx.arcTo(x + w, y, x + w, y + h, r);
    hctx.arcTo(x + w, y + h, x, y + h, r);
    hctx.arcTo(x, y + h, x, y, r);
    hctx.arcTo(x, y, x + w, y, r);
    hctx.closePath();
  }
  function text(str, x, y, size, color, align, weight) {
    hctx.fillStyle = color || '#221e18';
    hctx.font = (weight || 600) + ' ' + Math.round(size) + 'px "PingFang SC","Microsoft YaHei",sans-serif';
    hctx.textAlign = align || 'left';
    hctx.textBaseline = 'middle';
    hctx.fillText(str, x, y);
  }
  function circleButton(x, y, r, label) {
    hctx.fillStyle = 'rgba(20,17,13,.07)';
    hctx.beginPath();
    hctx.arc(x, y, r, 0, Math.PI * 2);
    hctx.fill();
    text(label, x, y + 1, r * 0.95, '#221e18', 'center', 600);
  }
  function drawTitle() {
    const g = hctx.createLinearGradient(0, 0, width, 0);
    g.addColorStop(0, 'rgba(243,243,240,.97)');
    g.addColorStop(0.55, 'rgba(243,243,240,.86)');
    g.addColorStop(0.82, 'rgba(243,243,240,.12)');
    g.addColorStop(1, 'rgba(243,243,240,0)');
    hctx.fillStyle = g;
    hctx.fillRect(0, 0, width, height);

    text(tr('kicker'), width * 0.07, height * 0.165, 10, 'rgba(34,30,24,.55)', 'left', 500);
    const charSize = Math.min(42, width * 0.09);
    const step = charSize * 1.06;
    const colR = ['一', '种', '很', '新'];
    const colL = ['的', '摆', '法'];
    for (let i = 0; i < colR.length; i++) {
      text(colR[i], width * 0.235, height * 0.25 + i * step, charSize, '#221e18', 'center', 700);
    }
    for (let i = 0; i < colL.length; i++) {
      text(colL[i], width * 0.135, height * 0.25 + i * step, charSize, i === 2 ? '#c8452f' : '#221e18', 'center', 700);
    }
    text(tr('tagline1'), width * 0.42, height * 0.285, 22, '#221e18', 'left', 700);
    text(tr('tail' + state.titleTail), width * 0.42, height * 0.335, 22, '#221e18', 'left', 700);
    text(tr('taglineSmall'), width * 0.42, height * 0.385, 11, 'rgba(34,30,24,.55)', 'left', 400);

    const sx = width * 0.07, sy = height * 0.72, sw = width * 0.56, sh = 52;
    hctx.fillStyle = '#14110d';
    rr(sx, sy, sw, sh, sh / 2);
    hctx.fill();
    text(tr('start'), sx + sw / 2, sy + sh / 2 + 1, 17, '#f8f5ec', 'center', 600);
    R.start = { x: sx, y: sy, w: sw, h: sh };

    const ry = sy + sh + 10;
    hctx.fillStyle = 'rgba(20,17,13,.06)';
    rr(sx, ry, sw, 40, 20);
    hctx.fill();
    text(tr('rank'), sx + sw / 2, ry + 20, 13, '#221e18', 'center', 600);
    R.rank = { x: sx, y: ry, w: sw, h: 40 };

    text(tr('bestLine', { best: fmt(best), total: fmt(S.countTotal(state)) }), width * 0.34, ry + 58, 10, 'rgba(34,30,24,.55)', 'center', 400);

    circleButton(width - 28, 30, 17, muted ? '×' : '♪');
    R.sound = { x: width - 45, y: 13, w: 34, h: 34 };
    circleButton(width - 28, 76, 17, '☰');
    R.settings = { x: width - 45, y: 59, w: 34, h: 34 };
  }

  function drawGhost(t) {
    const total = fmt(S.countTotal(state));
    const ns = state.numStyle;
    if (ns === 0 || ns === 3) return;
    hctx.save();
    hctx.globalAlpha = ns === 2 ? 0.06 : 0.05;
    text(total, width * 0.54, height * 0.145, Math.min(92, width * 0.2), '#221e18', 'center', 300);
    hctx.restore();
  }

  function drawFever() {
    const lit = state.fever.on ? 5 : Math.min(5, Math.floor(state.fever.g * 5 + 1e-6));
    const fx = width * 0.64;
    for (let i = 0; i < 5; i++) {
      text('FEVER'[i], fx + i * 16, height * 0.065, 10, i < lit ? (state.fever.on ? '#ff3ab0' : '#c8452f') : 'rgba(34,30,24,.15)', 'center', 700);
    }
    hctx.fillStyle = 'rgba(34,30,24,.12)';
    hctx.fillRect(width * 0.63, height * 0.082, 88, 2);
    hctx.fillStyle = state.fever.on ? '#ff3ab0' : '#c9a86a';
    hctx.fillRect(width * 0.63, height * 0.082, 88 * (state.fever.on ? Math.max(0, 1 - state.fever.t / S.CFG.feverTime) : state.fever.g), 2);

    if (state.fever.on) {
      const mode = S.FEVER_MODES[state.fever.mode] || S.FEVER_MODES[0];
      hctx.save();
      hctx.globalAlpha = 0.92;
      text('FEVER', width / 2, height * 0.255, 46, mode.color, 'center', 800);
      text(mode.name, width / 2, height * 0.305, 12, '#fff', 'center', 700);
      hctx.restore();
    }
  }

  function drawPlay(t) {
    drawGhost(t);
    const total = S.countTotal(state);
    const round = S.countRound(state);
    const ns = state.numStyle;
    text(tr('total'), width * 0.055, height * 0.065, 10, 'rgba(34,30,24,.56)', 'left', 600);
    text(fmt(total), width * 0.055, height * 0.1, ns === 0 ? 32 : ns === 3 ? 20 : 26, '#221e18', 'left', ns === 0 ? 300 : 700);
    text(`${tr('round')} ${fmt(round)}   ·   ${tr('combo')} ${state.combo}`, width * 0.055, height * 0.125, 10, 'rgba(34,30,24,.56)', 'left', 500);
    drawFever();

    if (state.skill.cur) {
      const meta = S.SKILLS[state.skill.cur] || {};
      const label = tr('sk_' + state.skill.cur + '_label') + '  ' + Math.max(0, Math.ceil(state.skill.t)) + 's';
      const w = 104;
      hctx.fillStyle = meta.color || '#c9a86a';
      rr(width / 2 - w / 2, height * 0.12, w, 26, 13);
      hctx.fill();
      text(label, width / 2, height * 0.12 + 13, 11, '#fff', 'center', 700);
    }
    if (state.hazard.cur) {
      const h = state.hazard.cur;
      const name = tr('hz_' + h.kind);
      let txt = name;
      if (h.need) txt = tr('hzTap', { name, n: h.need - h.taps });
      else if (h.lock) txt = tr('hzLock', { name });
      const w = Math.max(128, txt.length * 12 + 28);
      hctx.fillStyle = 'rgba(200,69,47,.94)';
      rr(width / 2 - w / 2, height * 0.19, w, 26, 13);
      hctx.fill();
      text(txt, width / 2, height * 0.19 + 13, 11, '#fff', 'center', 600);
    }

    drawButtons(t);

    circleButton(width - 28, 30, 17, muted ? '×' : '♪');
    R.sound = { x: width - 45, y: 13, w: 34, h: 34 };
    circleButton(width - 28, 76, 17, '☰');
    R.settings = { x: width - 45, y: 59, w: 34, h: 34 };
  }

  function drawButtons(t) {
    const x = width * 0.05;
    const w = width * 0.9;
    const h = 60;
    const y = height - 78;
    const style = state.btnStyle;
    const labels = [tr('pea'), tr('pistachio')];
    const flash = t < ui.flash.until ? ui.flash.type : -1;

    if (style === 1) {
      hctx.fillStyle = flash >= 0 ? '#3a332a' : '#14110d';
      rr(x, y, w, h, h / 2);
      hctx.fill();
      text(labels[0], x + w * 0.26, y + h / 2, 16, '#f8f5ec', 'center', 600);
      text(labels[1], x + w * 0.74, y + h / 2, 16, '#f8f5ec', 'center', 600);
      hctx.fillStyle = 'rgba(255,255,255,.18)';
      hctx.fillRect(x + w / 2, y + 10, 1, h - 20);
      R.pea = { x, y, w: w / 2, h };
      R.pis = { x: x + w / 2, y, w: w / 2, h };
      return;
    }

    for (let i = 0; i < 2; i++) {
      const rx = x + i * w / 2;
      const rw = w / 2;
      if (style === 0) {
        if (flash === i) {
          hctx.fillStyle = 'rgba(20,17,13,.08)';
          rr(rx + 4, y + 4, rw - 8, h - 8, 12);
          hctx.fill();
        }
        text(labels[i], rx + rw / 2, y + h / 2, 16, '#221e18', 'center', 600);
        hctx.fillStyle = 'rgba(34,30,24,.16)';
        hctx.fillRect(rx + rw * 0.22, y + h - 7, rw * 0.56, 1);
      } else {
        hctx.fillStyle = flash === i ? '#3a332a' : '#14110d';
        hctx.beginPath();
        if (i === 0) {
          hctx.moveTo(rx + h / 2, y);
          hctx.lineTo(rx + rw, y);
          hctx.lineTo(rx + rw, y + h);
          hctx.lineTo(rx + h / 2, y + h);
          hctx.arc(rx + h / 2, y + h / 2, h / 2, Math.PI / 2, Math.PI * 1.5);
        } else {
          hctx.moveTo(rx, y);
          hctx.lineTo(rx + rw - h / 2, y);
          hctx.arc(rx + rw - h / 2, y + h / 2, h / 2, -Math.PI / 2, Math.PI / 2);
          hctx.lineTo(rx, y + h);
        }
        hctx.fill();
        if (style === 3) {
          hctx.fillStyle = i === 0 ? '#d8b45a' : '#9bc25a';
          hctx.beginPath();
          hctx.ellipse ? hctx.ellipse(rx + rw / 2, y + h / 2, 7, 11, 0, 0, Math.PI * 2) : hctx.arc(rx + rw / 2, y + h / 2, 8, 0, Math.PI * 2);
          hctx.fill();
        } else {
          text(labels[i], rx + rw / 2, y + h / 2 + 1, 16, '#f8f5ec', 'center', 600);
        }
      }
      if (i === 0) R.pea = { x: rx, y, w: rw, h };
      else R.pis = { x: rx, y, w: rw, h };
    }
    hctx.fillStyle = 'rgba(255,255,255,.2)';
    hctx.fillRect(x + w / 2, y + 9, 1, h - 18);
  }

  function drawSettings() {
    hctx.fillStyle = 'rgba(20,17,13,.42)';
    hctx.fillRect(0, 0, width, height);
    const p = { x: width * 0.07, y: height * 0.22, w: width * 0.86, h: 306 };
    hctx.fillStyle = '#faf8f2';
    rr(p.x, p.y, p.w, p.h, 18);
    hctx.fill();
    text(tr('settings'), p.x + 20, p.y + 30, 18, '#221e18', 'left', 700);
    circleButton(p.x + p.w - 26, p.y + 26, 14, '×');
    R.settingsClose = { x: p.x + p.w - 42, y: p.y + 10, w: 32, h: 32 };

    const rows = [
      ['lang', 'language', state.lang === 'zh' ? '中文' : 'English'],
      ['man', 'man', tr('man' + state.manStyle)],
      ['btn', 'buttons', tr('btn' + state.btnStyle)],
      ['num', 'numbers', tr('num' + state.numStyle)],
      ['title', 'titleTail', tr('tail' + state.titleTail)]
    ];
    R.settingsRows = [];
    for (let i = 0; i < rows.length; i++) {
      const y = p.y + 56 + i * 46;
      if (i) {
        hctx.fillStyle = 'rgba(34,30,24,.07)';
        hctx.fillRect(p.x + 20, y, p.w - 40, 1);
      }
      text(tr(rows[i][1]), p.x + 20, y + 23, 12, 'rgba(34,30,24,.56)', 'left', 500);
      text(rows[i][2], p.x + p.w - 34, y + 23, 12, '#221e18', 'right', 600);
      text('›', p.x + p.w - 18, y + 22, 17, 'rgba(34,30,24,.25)', 'center', 400);
      R.settingsRows.push({ key: rows[i][0], x: p.x + 10, y, w: p.w - 20, h: 46 });
    }
    R.settingsPanel = p;
  }

  function drawPunish() {
    hctx.fillStyle = 'rgba(20,17,13,.38)';
    hctx.fillRect(0, 0, width, height);
    text(tr('punishPrefix', { name: tr('pun_' + state.punish.kind) }), width / 2, height * 0.16, 12, 'rgba(255,255,255,.9)', 'center', 600);
    hctx.fillStyle = 'rgba(255,255,255,.18)';
    hctx.fillRect(width * 0.28, height * 0.86, width * 0.44, 3);
    hctx.fillStyle = 'rgba(255,255,255,.65)';
    hctx.fillRect(width * 0.28, height * 0.86, width * 0.44 * clamp(state.punish.t / S.CFG.punishTime, 0, 1), 3);
  }

  function drawResult() {
    hctx.fillStyle = 'rgba(20,17,13,.55)';
    hctx.fillRect(0, 0, width, height);
    const p = { x: width * 0.06, y: height * 0.15, w: width * 0.88, h: height * 0.56 };
    hctx.fillStyle = '#faf8f2';
    rr(p.x, p.y, p.w, p.h, 18);
    hctx.fill();
    text(tr('resultTitle'), p.x + 20, p.y + 34, 17, '#221e18', 'left', 700);
    if (ui.newBest) text(tr('newBest'), p.x + p.w - 20, p.y + 34, 12, '#c8452f', 'right', 700);

    const rows = [
      [tr('statTotal'), fmt(S.countTotal(state))],
      [tr('statRound'), fmt(S.countRound(state))],
      [tr('statPea'), fmt(state.runNuts[0])],
      [tr('statPis'), fmt(state.runNuts[1])]
    ];
    for (let i = 0; i < rows.length; i++) {
      const y = p.y + 68 + i * 27;
      hctx.fillStyle = 'rgba(34,30,24,.07)';
      hctx.fillRect(p.x + 20, y + 10, p.w - 40, 1);
      text(rows[i][0], p.x + 20, y, 12, 'rgba(34,30,24,.56)', 'left', 400);
      text(rows[i][1], p.x + p.w - 20, y, 12, '#221e18', 'right', 700);
    }
    text(tr('last'), p.x + 20, p.y + 190, 11, 'rgba(34,30,24,.56)', 'left', 400);
    text(tr('pun_' + state.punish.kind), p.x + 52, p.y + 190, 12, '#221e18', 'left', 600);

    const by = p.y + 212;
    hctx.fillStyle = '#14110d';
    rr(p.x + 20, by, p.w - 40, 42, 21);
    hctx.fill();
    text(tr('reviveAd'), p.x + p.w / 2, by + 21, 14, '#f8f5ec', 'center', 600);
    R.revive = { x: p.x + 20, y: by, w: p.w - 40, h: 42 };

    hctx.fillStyle = 'rgba(20,17,13,.06)';
    rr(p.x + 20, by + 48, p.w - 40, 32, 16);
    hctx.fill();
    text(tr('again'), p.x + p.w / 2, by + 64, 12, '#221e18', 'center', 600);
    R.again = { x: p.x + 20, y: by + 48, w: p.w - 40, h: 32 };

    hctx.fillStyle = 'rgba(20,17,13,.06)';
    rr(p.x + 20, by + 86, p.w - 40, 28, 14);
    hctx.fill();
    text(tr('shareBtn'), p.x + p.w / 2, by + 100, 11, '#221e18', 'center', 600);
    R.share = { x: p.x + 20, y: by + 86, w: p.w - 40, h: 28 };

    text(tr('revivesLeft', { n: Math.max(0, S.CFG.reviveMax - (state.revivesThisRun || 0)) }), width / 2, p.y + p.h - 14, 9, 'rgba(34,30,24,.55)', 'center', 400);
  }

  function drawRank() {
    hctx.fillStyle = 'rgba(20,17,13,.5)';
    hctx.fillRect(0, 0, width, height);
    const p = { x: width * 0.07, y: height * 0.2, w: width * 0.86, h: height * 0.52 };
    hctx.fillStyle = '#faf8f2';
    rr(p.x, p.y, p.w, p.h, 18);
    hctx.fill();
    text(tr('board'), p.x + 20, p.y + 30, 18, '#221e18', 'left', 700);
    circleButton(p.x + p.w - 26, p.y + 26, 14, '×');
    R.rankClose = { x: p.x + p.w - 42, y: p.y + 10, w: 32, h: 32 };
    text(tr('boardSub'), p.x + 20, p.y + 55, 10, 'rgba(34,30,24,.55)', 'left', 400);
    R.rankPanel = p;
    if (!runs.length) {
      text(tr('noRecords'), p.x + p.w / 2, p.y + 100, 12, 'rgba(34,30,24,.55)', 'center', 400);
    } else {
      for (let i = 0; i < Math.min(8, runs.length); i++) {
        const y = p.y + 78 + i * 38;
        hctx.fillStyle = i === 0 ? '#c8452f' : i < 3 ? '#c9a86a' : 'rgba(34,30,24,.15)';
        hctx.beginPath();
        hctx.arc(p.x + 30, y + 14, 10, 0, Math.PI * 2);
        hctx.fill();
        text(String(i + 1), p.x + 30, y + 15, 9, '#fff', 'center', 700);
        text(tr('me'), p.x + 48, y + 14, 12, 'rgba(34,30,24,.56)', 'left', 500);
        text(fmt(runs[i].score), p.x + p.w - 20, y + 14, 13, '#221e18', 'right', 700);
      }
    }
  }

  function drawToast(t) {
    if (!ui.toast || t >= ui.toast.until) return;
    hctx.font = '500 12px "PingFang SC",sans-serif';
    const w = Math.min(width * 0.82, hctx.measureText(ui.toast.text).width + 34);
    hctx.fillStyle = 'rgba(20,17,13,.88)';
    rr(width / 2 - w / 2, height * 0.47 - 18, w, 36, 18);
    hctx.fill();
    text(ui.toast.text, width / 2, height * 0.47 + 1, 12, '#fff', 'center', 500);
  }

  function drawHud(t) {
    ui.rects = R;
    for (const k in R) delete R[k];
    hctx.setTransform(HUD_SCALE, 0, 0, HUD_SCALE, 0, 0);
    hctx.clearRect(0, 0, width, height);
    if (ui.settings) drawSettings();
    else if (ui.rank) drawRank();
    else if (state.phase === 'result') drawResult();
    else if (state.phase === 'punish') drawPunish();
    else if (state.phase === 'play') drawPlay(t);
    else drawTitle();
    drawToast(t);
    hudTex.needsUpdate = true;
  }

  // ---------- 输入 ----------
  function hit(r, x, y) { return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }
  function cycle(key) {
    if (key === 'lang') state.lang = state.lang === 'zh' ? 'en' : 'zh';
    else if (key === 'man') state.manStyle = (state.manStyle + 1) % 5;
    else if (key === 'btn') state.btnStyle = (state.btnStyle + 1) % 4;
    else if (key === 'num') state.numStyle = (state.numStyle + 1) % 4;
    else if (key === 'title') state.titleTail = (state.titleTail + 1) % 4;
    save();
    toast(key === 'lang' ? (state.lang === 'zh' ? '中文' : 'English') : tr('toastStyle'), 900);
  }
  function toggleSound() {
    muted = !muted;
    if (sfx) sfx.setMuted(muted);
    if (sfx && !muted) sfx.resume();
    save();
    toast(muted ? tr('toastSoundOff') : tr('toastSoundOn'), 1000);
  }
  function handleTap(x, y) {
    if (sfx) sfx.resume();
    if (ui.settings) {
      if (hit(R.settingsClose, x, y)) { ui.settings = false; return; }
      const rows = R.settingsRows || [];
      for (const row of rows) if (hit(row, x, y)) { cycle(row.key); return; }
      if (!hit(R.settingsPanel, x, y)) ui.settings = false;
      return;
    }
    if (ui.rank) {
      if (hit(R.rankClose, x, y) || !hit(R.rankPanel, x, y)) ui.rank = false;
      return;
    }
    if (hit(R.sound, x, y)) { toggleSound(); return; }
    if (hit(R.settings, x, y)) { ui.settings = true; return; }

    if (state.phase === 'title') {
      if (hit(R.start, x, y)) startGame();
      else if (hit(R.rank, x, y)) ui.rank = true;
      return;
    }
    if (state.phase === 'play') {
      if (state.hazard.cur && state.hazard.cur.need && !state.hazard.cur.done) {
        if (S.tapHazard(state, now())) return;
      }
      if (hit(R.pea, x, y)) press(0);
      else if (hit(R.pis, x, y)) press(1);
      return;
    }
    if (state.phase === 'result') {
      if (hit(R.revive, x, y)) revive();
      else if (hit(R.again, x, y)) again();
      else if (hit(R.share, x, y)) share();
    }
  }
  function onPointer(clientX, clientY) {
    if (!HAS_WX) {
      const rect = canvas.getBoundingClientRect();
      const x = (clientX - rect.left) / rect.width * width;
      const y = (clientY - rect.top) / rect.height * height;
      handleTap(x, y);
    } else {
      handleTap(clientX, clientY);
    }
  }

  if (HAS_WX) {
    if (wx.onTouchStart) {
      wx.onTouchStart((e) => {
        const t = e.touches && e.touches[0];
        if (t) onPointer(t.clientX, t.clientY);
      });
    }
  } else {
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      onPointer(e.clientX, e.clientY);
    });
  }

  function resize() {
    if (HAS_WX) return;
    width = canvas.clientWidth || 375;
    height = canvas.clientHeight || 667;
    world.resize(width, height);
    hudCanvas.width = width * HUD_SCALE;
    hudCanvas.height = height * HUD_SCALE;
    hudTex.needsUpdate = true;
  }
  if (!HAS_WX) {
    if (globalThis.ResizeObserver) new ResizeObserver(resize).observe(canvas);
    globalThis.addEventListener('resize', resize);
  } else if (wx.onWindowResize) {
    wx.onWindowResize((r) => {
      width = r.windowWidth || width;
      height = r.windowHeight || height;
      world.resize(width, height);
      hudCanvas.width = width * HUD_SCALE;
      hudCanvas.height = height * HUD_SCALE;
      hudTex.needsUpdate = true;
    });
  }

  let last = 0;
  function frame(ms) {
    const t = ms / 1000;
    const dt = last ? Math.min(0.05, t - last) : 0.016;
    last = t;
    if (ui.paused) { raf(frame); return; }

    S.tick(state, t, dt);
    handleEvents(S.drainEvents(state));
    if (state.phase !== ui.phaseSeen) {
      const prev = ui.phaseSeen;
      ui.phaseSeen = state.phase;
      onPhaseChange(prev, state.phase);
    }
    world.update(state, t, dt);
    world.render();
    drawHud(t);

    const renderer = world.renderer;
    renderer.autoClear = false;
    renderer.clearDepth();
    renderer.render(hudScene, hudCam);
    renderer.autoClear = true;
    raf(frame);
  }

  drawHud(now());
  raf(frame);

  return { state, world, ui, startGame, press, revive, again, share };
}
