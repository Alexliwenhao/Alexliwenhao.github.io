/**
 * 核心玩法状态机（纯逻辑，不碰 DOM / canvas / wx）
 * 规则对齐原站：10000 起点、胶囊技能、9 种阻害、6 种狂热、10 种制裁、远景拉镜头、居眠り。
 * 实现与美术仍为本项目原创，不包含原站代码或素材。
 */
(function (root) {
  'use strict';

  var CFG = {
    startNuts: 10000,   // 原站开局就有 1 万颗，累计从 10000 起算
    dozeAt: 6.0,        // 闲置多少秒开始打瞌睡
    dozeN: 5.0,         // 瞌睡倒计时秒数，归零判负
    wrongFreeze: 0.6,   // 按错后僵住的时间
    rhythmWindow: 0.42, // 连按间隔小于这个值算“跟上了节奏”
    feverGainGood: 0.045,
    feverGainBad: 0.012,
    feverTime: 7.5,     // 与一局原站一致
    feverMul: 2,
    feverLock: 0.8,     // 狂热结束后短暂锁键，避免惯性误触
    hazardFirst: 25,
    hazardEveryMin: 16,
    hazardEveryMax: 36,
    hazardTime: 4.3,
    punishTime: 2.6,
    skillFirstMin: 55,
    skillFirstMax: 80,
    skillDur: 10,
    capsuleFall: 1.1,
    capsuleRest: 0.55,
    capsuleOpen: 0.45,
    autoEvery: 0.9,
    pullEveryMin: 70,
    pullEveryMax: 120,
    pullTime: 6,
    reviveMax: 3
  };

  var HAZARDS = ['pigeon', 'robot', 'momonga', 'fire', 'rain', 'wakame', 'koala', 'far', 'door'];

  var HAZARD_META = {
    pigeon:  { name: '鸽子',       tap: 0, lock: false, dur: 4.3 },
    robot:   { name: '扫地机器人', tap: 0, lock: true,  dur: 5.4 },
    momonga: { name: '鼯鼠',       tap: 1, lock: true,  dur: 8.0 },
    fire:    { name: '头发着火',   tap: 3, lock: true,  dur: 8.0 },
    rain:    { name: '雨',         tap: 0, lock: false, dur: 12.0 },
    wakame:  { name: '裙带菜',     tap: 3, lock: true,  dur: 8.0 },
    koala:   { name: '考拉',       tap: 3, lock: true,  dur: 8.0 },
    far:     { name: '远方的自己', tap: 0, lock: false, dur: 8.0 },
    door:    { name: '门',         tap: 0, lock: true,  dur: 8.0 }
  };

  var SKILLS = {
    x2:    { label: '2 倍',  dur: 10, weight: 35, color: '#3ab0ff', note: '向对面也坐着一个自己' },
    x3:    { label: '3 倍',  dur: 10, weight: 20, color: '#ffc23a', note: '对面坐着两个自己' },
    auto:  { label: '代行',  dur: 10, weight: 25, color: '#3ad88a', note: '换个大叔替你摆' },
    fever: { label: 'FEVER', dur: 0,  weight: 20, color: '#ff3ab0', note: '立刻进入狂热' }
  };
  var SKILL_KEYS = ['x2', 'x3', 'auto', 'fever'];

  var FEVER_MODES = [
    { id: 0, name: '顺序',   color: '#c8452f', color2: '#e8b04a' },
    { id: 1, name: '迪斯科', color: '#ff3fd0', color2: '#3fd8ff' },
    { id: 2, name: '确变',   color: '#ff5a2a', color2: '#ffd23a' },
    { id: 3, name: '夏日祭', color: '#ff7a1a', color2: '#3a7bff' },
    { id: 4, name: '龙宫城', color: '#2fd8b8', color2: '#ff7ac8' },
    { id: 5, name: '桑巴',   color: '#7bd23a', color2: '#ffcf2a' }
  ];
  var FEVER_ORDER = [1, 5, 3, 2, 4]; // 原站的轮换顺序；模式 0 只作为记忆里的默认值

  var PUNISHES = [
    { name: '被一巴掌压扁', kind: 'crush' },
    { name: '被拎起来扔掉', kind: 'throw' },
    { name: '整个人飘走了', kind: 'float' },
    { name: '被魔法阵吞掉', kind: 'magic' },
    { name: '被扫描删除',   kind: 'scan' },
    { name: '被吸进黑洞',   kind: 'blackhole' },
    { name: '走进了后室',   kind: 'backroom' },
    { name: '被野牛撞飞',   kind: 'bison' },
    { name: '被另一个自己带走', kind: 'another' },
    { name: '被远处的狙击命中', kind: 'snipe' }
  ];

  function rnd(min, max) { return min + Math.random() * (max - min); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function push(s, type, data) {
    s.events.push({ type: type, data: data || null });
    if (s.events.length > 48) s.events.shift();
  }

  function createState(now) {
    now = now || 0;
    return {
      phase: 'title',          // title | play | punish | result
      base: CFG.startNuts,     // 开局自带的 1 万颗
      total: 0,                // 本机累计摆放（不含 base，不含技能加成）
      bonus: 0,                // 本局 2 倍 / 3 倍额外计数
      round: 0,                // 本局真实按键数
      nuts: [0, 0],            // 生涯 [花生, 开心果]
      runNuts: [0, 0],         // 本局 [花生, 开心果]（含技能加成）
      history: [],             // 最近的摆放顺序（type），渲染用来画长线
      histBase: 0,             // 本局开始时的历史长度，阻害只吃本局的
      lastType: -1,
      combo: 0,
      maxCombo: 0,
      t: now,
      lastPress: now,
      freeze: 0,
      pendingFail: null,
      fever: {
        g: 0, on: false, t: 0, level: 0, seq: 0,
        mode: 0, savedMode: -1, lockUntil: 0, hint: -1, pend: 0,
        life: 0
      },
      hazard: { next: CFG.hazardFirst, cur: null, t: 0, burnt: false, nextTick: 0 },
      skill: {
        next: Math.floor(rnd(CFG.skillFirstMin, CFG.skillFirstMax)),
        cur: null, t: 0, dur: 0, autoT: 0, capsule: null
      },
      pull: { left: Math.floor(rnd(CFG.pullEveryMin, CFG.pullEveryMax)), t: -1, k: 0, dur: CFG.pullTime },
      punish: { kind: 0, t: 0 },
      revived: 0,
      revivesThisRun: 0,
      lastFail: null,
      doze: -1,
      dozeTick: 0,
      events: [],
      manStyle: 0,
      lang: 'zh',
      titleTail: 0,
      btnStyle: 2,   // 0 文字 / 1 黑胶囊 / 2 左右半分 / 3 剪影
      numStyle: 1    // 0 细数字 / 1 背景数字 / 2 淡出 / 3 下方小字
    };
  }

  function requiredType(s) { return s.lastType === 0 ? 1 : 0; }

  function countTotal(s) { return s.base + s.total + s.bonus; }
  function countRound(s) { return s.round + s.bonus; }

  function isBusy(s) {
    return s.freeze > 0 || s.fever.on || !!s.hazard.cur ||
      s.skill.cur === 'auto' || !!s.skill.capsule || s.fever.lockUntil > 0;
  }

  function startRun(s, now) {
    s.phase = 'play';
    s.round = 0;
    s.bonus = 0;
    s.runNuts = [0, 0];
    s.combo = 0;
    s.revivesThisRun = 0;
    s.lastType = -1;
    s.lastPress = now;
    s.freeze = 0;
    s.pendingFail = null;
    s.doze = -1;
    s.dozeTick = 0;
    s.histBase = s.history.length;
    s.fever.g = 0;
    s.fever.on = false;
    s.fever.t = 0;
    s.fever.lockUntil = 0;
    s.fever.hint = -1;
    s.fever.pend = 0;
    s.hazard = { next: CFG.hazardFirst, cur: null, t: 0, burnt: false, nextTick: 0 };
    s.skill = {
      next: Math.floor(rnd(CFG.skillFirstMin, CFG.skillFirstMax)),
      cur: null, t: 0, dur: 0, autoT: 0, capsule: null
    };
    s.pull = { left: Math.floor(rnd(CFG.pullEveryMin, CFG.pullEveryMax)), t: -1, k: 0, dur: CFG.pullTime };
    s.t = now;
    push(s, 'run-start');
    return s;
  }

  function feverLevel(s) { return s.fever.level; }

  function rhythm(s) {
    return clamp(CFG.rhythmWindow / (1 + 0.18 * feverLevel(s)), 0.16, 1.0);
  }

  function startFever(s, now) {
    if (s.fever.on) return false;
    var order = FEVER_ORDER[s.fever.seq % FEVER_ORDER.length];
    s.fever.mode = s.fever.savedMode >= 0 ? s.fever.savedMode : order;
    s.fever.seq++;
    s.fever.on = true;
    s.fever.t = 0.001;
    s.fever.g = 1;
    s.fever.life++;
    s.fever.pend = 0;
    s.fever.hint = -1;
    push(s, 'fever-start', { mode: s.fever.mode });
    return true;
  }

  function endFever(s, quiet) {
    if (!s.fever.on) return;
    s.fever.on = false;
    s.fever.g = 0;
    s.fever.t = 0;
    if (!quiet) {
      s.fever.lockUntil = s.t + CFG.feverLock;
      s.fever.hint = requiredType(s);
      s.fever.level = Math.min(6, s.fever.level + 1);
      push(s, 'fever-end', { hint: s.fever.hint, level: s.fever.level });
    }
  }

  function pickSkill() {
    var sum = 0, i;
    for (i = 0; i < SKILL_KEYS.length; i++) sum += SKILLS[SKILL_KEYS[i]].weight;
    var r = Math.random() * sum;
    for (i = 0; i < SKILL_KEYS.length; i++) {
      r -= SKILLS[SKILL_KEYS[i]].weight;
      if (r <= 0) return SKILL_KEYS[i];
    }
    return 'x2';
  }

  function spawnCapsule(s) {
    if (s.skill.capsule) return;
    s.skill.capsule = { kind: pickSkill(), phase: 'fall', t: 0 };
    push(s, 'capsule-drop', { kind: s.skill.capsule.kind });
  }

  function applySkill(s, kind, now) {
    if (kind === 'fever') {
      startFever(s, now);
      push(s, 'skill-start', { kind: 'fever' });
      return;
    }
    s.skill.cur = kind;
    s.skill.t = CFG.skillDur;
    s.skill.dur = CFG.skillDur;
    s.skill.autoT = CFG.autoEvery;
    push(s, 'skill-start', { kind: kind });
  }

  function removeNut(s, n) {
    var removed = 0;
    while (removed < n && s.round > 0 && s.history.length > s.histBase) {
      var t = s.history.pop();
      s.round = Math.max(0, s.round - 1);
      s.total = Math.max(0, s.total - 1);
      s.nuts[t] = Math.max(0, s.nuts[t] - 1);
      s.runNuts[t] = Math.max(0, s.runNuts[t] - 1);
      removed++;
    }
    if (removed) push(s, 'remove', { n: removed });
    return removed;
  }

  function startHazard(s, kind) {
    var meta = HAZARD_META[kind];
    s.hazard.cur = {
      kind: kind,
      t: 0,
      lock: !!meta.lock,
      taps: 0,
      need: meta.tap || 0,
      done: false,
      removed: 0,
      removeN: kind === 'robot' ? 3 + Math.floor(Math.random() * 3) : 0,
      nextTick: 0
    };
    s.hazard.t = 0;
    push(s, 'hazard-start', { kind: kind });
  }

  function pickHazard(s) {
    var early = countRound(s) < 80;
    var hot = early ? 1.2 : 2.2;
    var tp = early ? 0.7 : 1.3;
    var w = {
      pigeon: 1, robot: 1, rain: 0.8, momonga: hot, fire: hot,
      wakame: hot, koala: tp, far: early ? 0 : 0.6, door: early ? 0.3 : 0.7
    };
    var sum = 0, k;
    for (k in w) sum += w[k];
    var r = Math.random() * sum;
    for (k in w) { r -= w[k]; if (r <= 0) return k; }
    return 'pigeon';
  }

  function pressure(s, type, now, auto) {
    if (s.phase !== 'play') return { ok: false, reason: 'phase' };
    if (s.freeze > 0) return { ok: false, reason: 'frozen' };
    if (s.fever.lockUntil > now) return { ok: false, reason: 'fever-lock' };
    if (s.hazard.cur && s.hazard.cur.lock) return { ok: false, reason: 'locked' };
    if (!auto && s.skill.cur === 'auto') return { ok: false, reason: 'auto' };

    var need = requiredType(s);
    if (!s.fever.on && type !== need) {
      s.freeze = CFG.wrongFreeze;
      s.pendingFail = 'wrong';
      s.combo = 0;
      push(s, 'wrong', { need: need, got: type });
      return { ok: false, reason: 'wrong', need: need };
    }

    var gap = now - s.lastPress;
    var good = gap < rhythm(s);

    s.lastPress = now;
    s.lastType = type;
    s.round++;
    s.total++;
    s.nuts[type]++;
    s.runNuts[type]++;

    var bonus = s.skill.cur === 'x2' ? 1 : (s.skill.cur === 'x3' ? 2 : 0);
    if (bonus) {
      s.bonus += bonus;
      s.nuts[type] += bonus;
      s.runNuts[type] += bonus;
    }

    s.history.push(type);
    if (s.history.length > 260) {
      s.history.shift();
      s.histBase = Math.max(0, s.histBase - 1);
    }
    s.combo++;
    if (s.combo > s.maxCombo) s.maxCombo = s.combo;
    s.doze = -1;
    s.dozeTick = 0;
    if (s.fever.hint >= 0) s.fever.hint = -1;

    if (!s.fever.on) {
      var gain = (good ? CFG.feverGainGood : CFG.feverGainBad) / (1 + 0.4 * feverLevel(s));
      s.fever.g = Math.min(1, s.fever.g + gain);
      if (s.fever.g >= 1 && !s.fever.pend) {
        // 没有长阻害/胶囊时立即进入；否则等它们结束（与原站一致）
        if (!s.hazard.cur && !s.skill.capsule) startFever(s, now);
        else s.fever.pend = now + 0.25;
      }
    }

    if (!s.fever.on && !auto) {
      if (!s.skill.cur && !s.skill.capsule) {
        s.skill.next--;
        if (s.skill.next <= 0) {
          s.skill.next = Math.floor(rnd(CFG.skillFirstMin, CFG.skillFirstMax));
          spawnCapsule(s);
        }
      }
      if (!s.hazard.cur && !s.skill.cur && !s.skill.capsule) {
        s.hazard.next--;
        if (s.hazard.next <= 0) {
          s.hazard.next = Math.floor(rnd(CFG.hazardEveryMin, CFG.hazardEveryMax));
          startHazard(s, pickHazard(s));
        }
      }
    }

    if (s.pull.t < 0 && !s.fever.on && !s.hazard.cur && !s.skill.cur && !s.skill.capsule) {
      s.pull.left--;
      if (s.pull.left <= 0) {
        s.pull.t = 0;
        s.pull.left = Math.floor(rnd(CFG.pullEveryMin, CFG.pullEveryMax));
        push(s, 'pull-start');
      }
    }

    push(s, 'tap', { type: type, good: good, auto: !!auto, bonus: bonus });
    return { ok: true, good: good, combo: s.combo, fever: s.fever.on, bonus: bonus };
  }

  function press(s, type, now) {
    return pressure(s, type, now, false);
  }

  function tapHazard(s, now) {
    var h = s.hazard.cur;
    if (!h || !h.need || h.done) return false;
    h.taps++;
    push(s, 'hazard-tap', { kind: h.kind, left: Math.max(0, h.need - h.taps) });
    if (h.taps >= h.need) {
      h.done = true;
      h.lock = false;
      s.lastPress = now;
      push(s, 'hazard-done', { kind: h.kind });
    }
    return true;
  }

  function fail(s, reason) {
    if (s.phase === 'punish' || s.phase === 'result' || s.phase === 'title') return false;
    if (s.fever.on) endFever(s, true);
    s.fever.lockUntil = 0;
    s.fever.hint = -1;
    s.phase = 'punish';
    s.punish = { kind: Math.floor(Math.random() * PUNISHES.length), t: 0 };
    s.lastFail = reason || 'idle';
    s.freeze = 0;
    s.pendingFail = null;
    s.doze = -1;
    s.dozeTick = 0;
    if (s.hazard.cur) s.hazard.cur = null;
    s.skill.capsule = null;
    s.skill.cur = null;
    s.skill.t = 0;
    push(s, 'punish', { kind: s.punish.kind, name: PUNISHES[s.punish.kind].name });
    return true;
  }

  /** 看广告复活：本局计数从 0 重新开始，累计保留，不回到标题。 */
  function revive(s, now) {
    if (s.phase !== 'result') return { ok: false, reason: 'phase' };
    if (s.revivesThisRun >= CFG.reviveMax) return { ok: false, reason: 'limit' };
    var used = s.revivesThisRun + 1;
    s.revived++;
    startRun(s, now);
    s.revivesThisRun = used;
    push(s, 'revive', { left: CFG.reviveMax - used });
    return { ok: true, round: 0, total: s.total, left: CFG.reviveMax - used };
  }

  function updateCapsule(s, now) {
    var c = s.skill.capsule;
    if (!c) return;
    c.t += s._dt;
    if (c.phase === 'fall' && c.t >= CFG.capsuleFall) {
      c.phase = 'rest'; c.t = 0;
      push(s, 'capsule-land', { kind: c.kind });
    } else if (c.phase === 'rest' && c.t >= CFG.capsuleRest) {
      c.phase = 'open'; c.t = 0;
      push(s, 'capsule-open', { kind: c.kind });
    } else if (c.phase === 'open' && c.t >= CFG.capsuleOpen) {
      var k = c.kind;
      s.skill.capsule = null;
      applySkill(s, k, now);
    }
  }

  function updateHazard(s, now) {
    var h = s.hazard.cur;
    if (!h) return;
    h.t += s._dt;
    var meta = HAZARD_META[h.kind];

    if (h.kind === 'pigeon') {
      if (h.t >= 1.5 && !h.removed) { h.removed = 1; removeNut(s, 1); }
    } else if (h.kind === 'robot') {
      if (h.t >= 1.0) h.lock = true;
      if (h.t >= 2.0 && h.t < 4.2) {
        h.nextTick -= s._dt;
        if (h.nextTick <= 0 && h.removed < h.removeN) {
          h.removed++;
          h.nextTick = 0.32;
          removeNut(s, 1);
        }
      }
      if (h.t >= 4.4) h.lock = false;
    } else if (h.kind === 'momonga') {
      if (h.t >= 1.3) h.lock = true;
    } else if (h.kind === 'fire') {
      if (h.t >= 0.9) h.lock = true;
      if (h.t >= 4.2 && h.lock) { h.lock = false; h.done = true; s.hazard.burnt = true; }
    } else if (h.kind === 'wakame' || h.kind === 'koala') {
      if (h.t >= 1.0) h.lock = true;
    } else if (h.kind === 'door') {
      if (h.t >= 1.4) h.lock = true;
      if (h.t >= 4.6) h.lock = false;
    }

    if (h.t >= meta.dur) {
      s.hazard.cur = null;
      push(s, 'hazard-end', { kind: h.kind });
    }
  }

  function updateSkill(s, now) {
    if (s.skill.capsule) { updateCapsule(s, now); return; }
    if (!s.skill.cur) return;
    s.skill.t -= s._dt;
    if (s.skill.cur === 'auto') {
      s.skill.autoT -= s._dt;
      if (s.skill.autoT <= 0) {
        s.skill.autoT = CFG.autoEvery;
        pressure(s, requiredType(s), now, true);
      }
    }
    if (s.skill.t <= 0) {
      var old = s.skill.cur;
      s.skill.cur = null;
      s.skill.t = 0;
      push(s, 'skill-end', { kind: old });
    }
  }

  function updatePull(s) {
    if (s.pull.t < 0) { s.pull.k = 0; return; }
    s.pull.t += s._dt;
    var u = s.pull.t;
    var dur = s.pull.dur;
    s.pull.k = u < 0 ? 0 : Math.max(0, Math.min(1,
      (function (x) { var t = Math.min(1, Math.max(0, x / 1.2)); return t * t * (3 - 2 * t); })(u) *
      (1 - (function (x) { var t = Math.min(1, Math.max(0, x / 1.2)); return t * t * (3 - 2 * t); })(u - (dur - 1.2)))
    ));
    if (u >= dur) { s.pull.t = -1; s.pull.k = 0; }
  }

  function tick(s, now, dt) {
    s.t = now;
    s._dt = Math.max(0, dt || 0);

    if (s.phase === 'play') {
      if (s.freeze > 0) {
        s.freeze -= s._dt;
        if (s.freeze <= 0) {
          s.freeze = 0;
          if (s.pendingFail) { fail(s, s.pendingFail); return; }
        }
      }

      if (s.fever.on) {
        s.fever.t += s._dt;
        if (s.fever.t >= CFG.feverTime) endFever(s, false);
      } else if (s.fever.pend && now >= s.fever.pend && !(s.hazard.cur && HAZARD_META[s.hazard.cur.kind].dur >= 8)) {
        s.fever.pend = 0;
        startFever(s, now);
      }

      if (!s.fever.on && !s.hazard.cur && !s.skill.capsule && now - s.lastPress > rhythm(s)) {
        s.fever.g = Math.max(0, s.fever.g - s._dt * 0.3 * (1 + 1.1 * feverLevel(s)));
      }

      if (s.fever.lockUntil) {
        if (now >= s.fever.lockUntil) {
          s.fever.lockUntil = 0;
          s.fever.hint = -1;
          push(s, 'fever-unlock');
        } else {
          s.lastPress = Math.max(s.lastPress, now - 0.5);
        }
      }

      if (s.hazard.cur) updateHazard(s, now);
      updateSkill(s, now);
      updatePull(s);

      var busy = s.freeze > 0 || s.fever.on || !!s.hazard.cur ||
        s.skill.cur === 'auto' || !!s.skill.capsule || s.fever.lockUntil > 0;
      if (busy) s.lastPress = Math.max(s.lastPress, now - 0.5);

      var idle = now - s.lastPress;
      if (idle >= CFG.dozeAt) {
        s.doze = Math.max(0, CFG.dozeN - (idle - CFG.dozeAt));
        var n = Math.max(1, Math.ceil(s.doze));
        if (n !== s.dozeTick) { s.dozeTick = n; push(s, 'doze-tick', { n: n }); }
        if (s.doze <= 0) { fail(s, 'idle'); return; }
      } else {
        s.doze = -1;
        s.dozeTick = 0;
      }
    } else if (s.phase === 'punish') {
      s.punish.t += s._dt;
      if (s.punish.t >= CFG.punishTime) {
        s.phase = 'result';
        push(s, 'result');
      }
    }
  }

  function score(s) { return (s.total + s.bonus) * 10 + s.maxCombo * 5; }
  function feverRemain(s) { return Math.max(0, CFG.feverTime - s.fever.t); }

  function drainEvents(s) {
    if (!s.events.length) return [];
    var out = s.events;
    s.events = [];
    return out;
  }

  root.NUTS_STATE = {
    CFG: CFG,
    HAZARDS: HAZARDS,
    HAZARD_META: HAZARD_META,
    SKILLS: SKILLS,
    SKILL_KEYS: SKILL_KEYS,
    FEVER_MODES: FEVER_MODES,
    FEVER_ORDER: FEVER_ORDER,
    PUNISHES: PUNISHES,
    createState: createState,
    startRun: startRun,
    press: press,
    tapHazard: tapHazard,
    tick: tick,
    fail: fail,
    revive: revive,
    startFever: startFever,
    requiredType: requiredType,
    countTotal: countTotal,
    countRound: countRound,
    isBusy: isBusy,
    score: score,
    feverRemain: feverRemain,
    drainEvents: drainEvents
  };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : (typeof globalThis !== 'undefined' ? globalThis : this));
