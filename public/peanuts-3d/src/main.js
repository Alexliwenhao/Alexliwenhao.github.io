import './state.js';
import './i18n.js';
import './sfx.js';
import { createWorld } from './world.js';

const S = globalThis.NUTS_STATE;
const I = globalThis.NUTS_I18N;
const SFX = globalThis.NUTS_SFX;

const $ = (id) => document.getElementById(id);
const app = $('app');
const canvas = $('scene');
const now = () => performance.now() / 1000;
const fmt = (n) => String(Math.max(0, Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

function int(v, d = 0) {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? n : d;
}
function clampInt(v, a, b) { return Math.min(b, Math.max(a, int(v, a))); }
function lsGet(k, d = null) { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }

const state = S.createState(0);
state.base = S.CFG.startNuts;
state.total = Math.max(0, int(lsGet('nuts3d.total', '0')));
state.nuts[0] = Math.max(0, int(lsGet('nuts3d.pea', '0')));
state.nuts[1] = Math.max(0, int(lsGet('nuts3d.pis', '0')));
state.fever.level = Math.max(0, int(lsGet('nuts3d.feverLvl', '0')));
state.manStyle = clampInt(lsGet('nuts3d.man', '0'), 0, 4);
state.lang = lsGet('nuts3d.lang', 'zh') === 'en' ? 'en' : 'zh';
state.titleTail = clampInt(lsGet('nuts3d.titleTail', '0'), 0, 3);
state.btnStyle = clampInt(lsGet('nuts3d.btnStyle', '2'), 0, 3);
state.numStyle = clampInt(lsGet('nuts3d.numStyle', '1'), 0, 3);

let muted = lsGet('nuts3d.muted', '0') === '1';
const sfx = SFX ? SFX.create({ muted }) : null;
if (sfx) sfx.scene('title');

let runs = [];
try { runs = JSON.parse(lsGet('nuts3d.runs', '[]')) || []; } catch (e) { runs = []; }
if (!Array.isArray(runs)) runs = [];
runs = runs.filter((r) => r && Number.isFinite(Number(r.score))).slice(0, 40);
let best = runs.reduce((m, r) => Math.max(m, Number(r.score) || 0), Math.max(0, int(lsGet('nuts3d.best', '0'))));
const ui = { newBest: false, phaseSeen: 'title', toastTimer: 0 };

const world = createWorld(canvas);
world.resize(app.clientWidth, app.clientHeight);
world.setManStyle(state.manStyle);

function tr(key, args) { return I ? I.t(state.lang, key, args) : key; }

function save() {
  lsSet('nuts3d.total', state.total);
  lsSet('nuts3d.pea', state.nuts[0]);
  lsSet('nuts3d.pis', state.nuts[1]);
  lsSet('nuts3d.feverLvl', state.fever.level);
  lsSet('nuts3d.man', state.manStyle);
  lsSet('nuts3d.lang', state.lang);
  lsSet('nuts3d.titleTail', state.titleTail);
  lsSet('nuts3d.btnStyle', state.btnStyle);
  lsSet('nuts3d.numStyle', state.numStyle);
  lsSet('nuts3d.muted', muted ? '1' : '0');
  lsSet('nuts3d.best', best);
}

function toast(text, ms = 1500) {
  const el = $('toast');
  el.textContent = text;
  el.hidden = false;
  clearTimeout(ui.toastTimer);
  ui.toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

function setText(id, text) {
  const el = $(id);
  if (el) el.textContent = text;
}

function applyLanguage() {
  document.documentElement.lang = state.lang === 'en' ? 'en' : 'zh-CN';
  setText('kicker', tr('kicker'));
  setText('tagline1', tr('tagline1'));
  setText('tagline2', tr('tail' + state.titleTail));
  setText('taglineSmall', tr('taglineSmall'));
  setText('startBtn', tr('start'));
  setText('rankBtn', tr('rank'));
  setText('bestLine', tr('bestLine', { best: fmt(best), total: fmt(S.countTotal(state)) }));

  setText('totalLabel', tr('total'));
  setText('settingsTitle', tr('settings'));
  setText('rankTitle', tr('board'));
  setText('rankSub', tr('boardSub'));
  setText('resultTitle', tr('resultTitle'));
  setText('newBest', tr('newBest'));
  setText('rTotalLabel', tr('statTotal'));
  setText('rRoundLabel', tr('statRound'));
  setText('rPeaLabel', tr('statPea'));
  setText('rPisLabel', tr('statPis'));
  setText('rLastLabel', tr('last'));
  setText('reviveBtn', tr('reviveAd'));
  setText('againBtn', tr('again'));
  setText('shareBtn', tr('shareBtn'));

  const labels = { language: 'language', man: 'man', buttons: 'buttons', numbers: 'numbers', titleTail: 'titleTail' };
  document.querySelectorAll('[data-label]').forEach((el) => {
    const k = labels[el.dataset.label];
    if (k) el.textContent = tr(k);
  });

  const controlLabels = document.querySelectorAll('#controls .control .label');
  if (controlLabels[0]) controlLabels[0].textContent = tr('pea');
  if (controlLabels[1]) controlLabels[1].textContent = tr('pistachio');

  const soundBtn = $('soundBtn');
  soundBtn.textContent = muted ? '×' : '♪';
  soundBtn.title = muted ? tr('toastSoundOff') : tr('toastSoundOn');
  soundBtn.classList.toggle('off', muted);

  syncSettings();
}

function syncSettings() {
  app.className = `btn-style-${state.btnStyle} num-style-${state.numStyle}`;
  world.setManStyle(state.manStyle);
  const vals = {
    lang: state.lang === 'zh' ? '中文' : 'English',
    man: tr('man' + state.manStyle),
    btn: tr('btn' + state.btnStyle),
    num: tr('num' + state.numStyle),
    title: tr('tail' + state.titleTail)
  };
  document.querySelectorAll('[data-value]').forEach((el) => {
    const k = el.dataset.value;
    if (vals[k] != null) el.textContent = vals[k];
  });
  setText('tagline2', tr('tail' + state.titleTail));
  setText('bestLine', tr('bestLine', { best: fmt(best), total: fmt(S.countTotal(state)) }));
}

function setPhase(phase) {
  app.dataset.phase = phase;
  $('resultScreen').hidden = phase !== 'result';
  if (phase === 'result') fillResult();
}

function fillResult() {
  setText('rTotal', fmt(S.countTotal(state)));
  setText('rRound', fmt(S.countRound(state)));
  setText('rPea', fmt(state.runNuts[0]));
  setText('rPis', fmt(state.runNuts[1]));
  setText('rLast', tr('pun_' + state.punish.kind));
  $('newBest').hidden = !ui.newBest;
  setText('reviveNote', tr('revivesLeft', { n: Math.max(0, S.CFG.reviveMax - (state.revivesThisRun || 0)) }));
}

function submitResult() {
  const score = S.countRound(state);
  const prevBest = best;
  ui.newBest = score > prevBest;
  best = Math.max(prevBest, score);
  runs.push({ score, combo: state.maxCombo || 0, at: Date.now() });
  runs.sort((a, b) => (b.score - a.score) || (b.at - a.at));
  runs = runs.slice(0, 20);
  lsSet('nuts3d.runs', JSON.stringify(runs));
  save();
}

function startGame() {
  S.startRun(state, now());
  state.phase = 'play';
  ui.phaseSeen = 'play';
  setPhase('play');
  if (sfx) { sfx.resume(); sfx.scene('play'); }
  save();
}

function press(type) {
  if (state.phase !== 'play') return;
  if (sfx) sfx.resume();
  const r = S.press(state, type, now());
  const btn = document.querySelector(`#controls .control[data-type="${type}"]`);
  if (btn) {
    btn.classList.add('flash');
    setTimeout(() => btn.classList.remove('flash'), 90);
  }
  if (!r.ok && r.reason === 'wrong') {
    if (navigator.vibrate) navigator.vibrate(30);
  } else if (r.ok) {
    save();
  }
}

function tapScene(e) {
  if (state.phase !== 'play') return;
  if (sfx) sfx.resume();
  if (state.hazard.cur && state.hazard.cur.need && !state.hazard.cur.done) {
    if (S.tapHazard(state, now())) return;
  }
  const rect = canvas.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width;
  press(x < 0.5 ? 0 : 1);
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
    if (ev.type === 'punish' && navigator.vibrate) navigator.vibrate([40, 60, 80]);
    if (ev.type === 'wrong' && navigator.vibrate) navigator.vibrate(30);
    if (ev.type === 'fever-start') toast(tr('toastFever'), 1600);
    if (ev.type === 'hazard-start' && ev.data) {
      const meta = S.HAZARD_META[ev.data.kind];
      if (meta && meta.tap) toast(tr('toastHazard', { name: tr('hz_' + ev.data.kind) }), 1600);
    }
  }
}

function renderHud(t) {
  const total = S.countTotal(state);
  const round = S.countRound(state);
  setText('total', fmt(total));
  setText('ghostNumber', fmt(total));
  setText('roundLine', `${tr('round')} ${fmt(round)}   ·   ${tr('combo')} ${state.combo}`);

  const totalEl = $('total');
  if (state.numStyle === 2) {
    const idle = Math.max(0, t - (state.lastPress || t));
    totalEl.style.opacity = String(Math.min(1, Math.max(0.26, 1 - idle * 0.12)));
  } else {
    totalEl.style.opacity = '';
  }

  const feverEl = $('fever');
  feverEl.classList.toggle('on', !!state.fever.on);
  const lit = state.fever.on ? 5 : Math.min(5, Math.floor(state.fever.g * 5 + 1e-6));
  feverEl.querySelectorAll('#feverLetters span').forEach((el, i) => el.classList.toggle('lit', i < lit));
  const frac = state.fever.on ? Math.max(0, 1 - state.fever.t / S.CFG.feverTime) : state.fever.g;
  $('feverFill').style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;

  const badge = $('skillBadge');
  if (state.skill.cur) {
    const meta = S.SKILLS[state.skill.cur] || {};
    badge.hidden = false;
    badge.textContent = `${tr('sk_' + state.skill.cur + '_label')}  ${Math.max(0, Math.ceil(state.skill.t))}s`;
    badge.style.background = meta.color || 'var(--gold)';
  } else {
    badge.hidden = true;
  }

  const fb = $('feverBig');
  if (state.fever.on) {
    const mode = S.FEVER_MODES[state.fever.mode] || S.FEVER_MODES[0];
    fb.hidden = false;
    fb.style.setProperty('--feverColor', mode.color);
    setText('feverMode', mode.name);
    fb.querySelector('#feverBigBar i').style.width = `${Math.max(0, Math.min(100, (1 - state.fever.t / S.CFG.feverTime) * 100))}%`;
  } else {
    fb.hidden = true;
  }

  const pb = $('punishBanner');
  if (state.phase === 'punish') {
    pb.hidden = false;
    pb.textContent = tr('punishPrefix', { name: tr('pun_' + state.punish.kind) });
  } else {
    pb.hidden = true;
  }

  const hb = $('hazardBanner');
  if (state.hazard.cur) {
    const h = state.hazard.cur;
    const name = tr('hz_' + h.kind);
    hb.hidden = false;
    if (h.need) hb.textContent = tr('hzTap', { name, n: h.need - h.taps });
    else if (h.lock) hb.textContent = tr('hzLock', { name });
    else hb.textContent = name;
  } else {
    hb.hidden = true;
  }

  const locked = !!(state.hazard.cur && state.hazard.cur.lock) || state.fever.lockUntil > 0;
  document.querySelectorAll('#controls .control').forEach((b) => b.classList.toggle('locked', locked));
}

function onPhaseChange(prev, next) {
  setPhase(next);
  if (sfx) {
    sfx.scene(next === 'play' ? 'play' : next === 'punish' ? 'punish' : next === 'result' ? 'result' : 'title');
  }
  if (next === 'result' && prev !== 'result') {
    submitResult();
    fillResult();
    applyLanguage();
  }
}

let last = 0;
function loop(ms) {
  const t = ms / 1000;
  const dt = last ? Math.min(0.05, t - last) : 0.016;
  last = t;

  if (ui.paused) {
    world.render();
    requestAnimationFrame(loop);
    return;
  }

  S.tick(state, t, dt);
  handleEvents(S.drainEvents(state));

  if (state.phase !== ui.phaseSeen) {
    const prev = ui.phaseSeen;
    ui.phaseSeen = state.phase;
    onPhaseChange(prev, state.phase);
  }

  world.update(state, t, dt);
  world.render();
  renderHud(t);
  requestAnimationFrame(loop);
}

function toggleSound() {
  muted = !muted;
  if (sfx) sfx.setMuted(muted);
  if (!muted && sfx) sfx.resume();
  save();
  applyLanguage();
  toast(muted ? tr('toastSoundOff') : tr('toastSoundOn'), 1000);
}

function cycleSetting(key) {
  if (key === 'lang') state.lang = state.lang === 'zh' ? 'en' : 'zh';
  else if (key === 'man') state.manStyle = (state.manStyle + 1) % 5;
  else if (key === 'btn') state.btnStyle = (state.btnStyle + 1) % 4;
  else if (key === 'num') state.numStyle = (state.numStyle + 1) % 4;
  else if (key === 'title') state.titleTail = (state.titleTail + 1) % 4;
  save();
  syncSettings();
  if (key === 'lang') applyLanguage();
  toast(key === 'lang' ? (state.lang === 'zh' ? '中文' : 'English') : tr('toastStyle'), 900);
}

function openSettings() {
  $('settingsPanel').hidden = false;
  syncSettings();
}
function closeSettings() { $('settingsPanel').hidden = true; }

function openRank() {
  const panel = $('rankPanel');
  const rows = $('rankRows');
  rows.innerHTML = '';
  if (!runs.length) {
    const p = document.createElement('p');
    p.style.cssText = 'color:var(--soft);font-size:12px;margin:16px 0;';
    p.textContent = tr('noRecords');
    rows.appendChild(p);
  } else {
    runs.slice(0, 8).forEach((r, i) => {
      const row = document.createElement('div');
      row.className = 'rankRow';
      const no = document.createElement('span');
      no.className = 'rankNo';
      no.textContent = String(i + 1);
      const name = document.createElement('span');
      name.className = 'rankName';
      name.textContent = tr('me');
      const score = document.createElement('b');
      score.textContent = fmt(r.score);
      row.append(no, name, score);
      rows.appendChild(row);
    });
  }
  panel.hidden = false;
}
function closeRank() { $('rankPanel').hidden = true; }

function revive() {
  const left = S.CFG.reviveMax - (state.revivesThisRun || 0);
  if (left <= 0) {
    toast(tr('toastReviveLimit'), 1600);
    return;
  }
  const r = S.revive(state, now());
  if (r.ok) {
    state.phase = 'play';
    ui.phaseSeen = 'play';
    setPhase('play');
    if (sfx) sfx.scene('play');
    save();
    toast(tr('toastContinue', { n: r.left }), 1600);
  }
}

function again() {
  S.startRun(state, now());
  state.phase = 'play';
  ui.phaseSeen = 'play';
  setPhase('play');
  if (sfx) sfx.scene('play');
  save();
}

function share() {
  const text = state.lang === 'en'
    ? `I laid ${S.countRound(state)} nuts this round, ${S.countTotal(state)} total.`
    : `我摆了 ${S.countRound(state)} 个，累计 ${S.countTotal(state)} 个。`;
  try {
    if (navigator.share) navigator.share({ title: document.title, text });
    else if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => toast(tr('shareBtn'), 900));
    else toast(text, 1800);
  } catch (e) { toast(text, 1800); }
}

function resize() {
  world.resize(app.clientWidth, app.clientHeight);
}

$('startBtn').addEventListener('click', startGame);
$('rankBtn').addEventListener('click', openRank);
$('rankClose').addEventListener('click', closeRank);
$('rankPanel').addEventListener('click', (e) => { if (e.target === $('rankPanel')) closeRank(); });
$('soundBtn').addEventListener('click', toggleSound);
$('settingsBtn').addEventListener('click', openSettings);
$('settingsClose').addEventListener('click', closeSettings);
$('settingsPanel').addEventListener('click', (e) => { if (e.target === $('settingsPanel')) closeSettings(); });
document.querySelectorAll('.settingRow').forEach((row) => {
  row.addEventListener('click', () => cycleSetting(row.dataset.key));
});
$('reviveBtn').addEventListener('click', revive);
$('againBtn').addEventListener('click', again);
$('shareBtn').addEventListener('click', share);

document.querySelectorAll('#controls .control').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    e.stopPropagation();
    press(Number(btn.dataset.type));
  });
});

canvas.addEventListener('pointerdown', tapScene);
app.addEventListener('pointerdown', () => { if (sfx) sfx.resume(); }, { passive: true });
document.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { e.preventDefault(); press(0); }
  else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { e.preventDefault(); press(1); }
});
window.addEventListener('resize', resize);
if (globalThis.ResizeObserver) new ResizeObserver(resize).observe(app);

applyLanguage();
syncSettings();
setPhase('title');
renderHud(now());

globalThis.__3d = {
  state, world, ui, sfx,
  startGame, press, revive, again, share,
  applyLanguage, syncSettings, cycleSetting, openSettings, closeSettings,
  openRank, closeRank, renderHud, setPhase, fillResult, submitResult,
  pause() { ui.paused = true; },
  resume() { ui.paused = false; last = 0; },
  renderOnce(t) {
    const tt = t == null ? now() : t;
    world.update(state, tt, 0.016);
    world.render();
    renderHud(tt);
  }
};

requestAnimationFrame(loop);
