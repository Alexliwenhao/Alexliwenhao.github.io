/**
 * 合成音效：不加载任何原站音频，全部用 WebAudio 现场合成。
 * 微信小游戏用 wx.createWebAudioContext()，浏览器预览用 AudioContext。
 * 没有音频环境时静默降级，不影响玩法。
 */
(function (root) {
  'use strict';

  function create(options) {
    options = options || {};
    var muted = !!options.muted;
    var ctx = null;
    var master = null;
    var sceneName = 'title';
    var nodes = [];
    var bellTimer = null;
    var voiceCache = {};
    var currentVoice = null;

    function ensure() {
      if (ctx) return ctx;
      try {
        if (typeof wx !== 'undefined' && wx && typeof wx.createWebAudioContext === 'function') {
          ctx = wx.createWebAudioContext();
        } else if (typeof window !== 'undefined') {
          var AC = window.AudioContext || window.webkitAudioContext;
          if (AC) ctx = new AC();
        }
      } catch (e) { ctx = null; }
      if (ctx) {
        try {
          master = ctx.createGain();
          master.gain.value = 0.5;
          master.connect(ctx.destination);
        } catch (e) { ctx = null; master = null; }
      }
      return ctx;
    }

    function clearAmbience() {
      if (bellTimer) { clearInterval(bellTimer); bellTimer = null; }
      for (var i = 0; i < nodes.length; i++) {
        try { nodes[i].o.stop(); } catch (e) {}
        try { nodes[i].g.disconnect(); } catch (e) {}
      }
      nodes = [];
    }

    function pad(freq, vol, type) {
      if (!ctx) return;
      try {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = type || 'sine';
        o.frequency.value = freq;
        g.gain.value = 0;
        o.connect(g);
        g.connect(master);
        o.start();
        g.gain.setTargetAtTime(vol, ctx.currentTime + 0.05, 0.8);
        nodes.push({ o: o, g: g });
      } catch (e) {}
    }

    function applyScene() {
      if (!ctx || muted) { clearAmbience(); return; }
      clearAmbience();
      if (sceneName === 'title') {
        pad(110, 0.010, 'sine');
        pad(164.81, 0.006, 'sine');
        pad(220, 0.003, 'triangle');
        bellTimer = setInterval(function () {
          if (!muted && ctx) {
            tone(880, 0.7, 'sine', 0.018);
            tone(1318.5, 0.9, 'sine', 0.012, 0.25);
          }
        }, 7000);
      } else if (sceneName === 'play') {
        pad(55, 0.008, 'sine');
        pad(82.41, 0.004, 'sine');
      } else if (sceneName === 'punish') {
        pad(73.42, 0.012, 'sine');
        pad(110, 0.005, 'triangle');
      } else if (sceneName === 'result') {
        pad(98, 0.008, 'sine');
        pad(146.83, 0.004, 'triangle');
      }
    }

    function resume() {
      var c = ensure();
      if (c && c.state === 'suspended' && c.resume) {
        try { c.resume(); } catch (e) {}
      }
      if (c && !muted) applyScene();
    }

    function scene(name) {
      sceneName = name || 'off';
      if (ctx && !muted) applyScene();
    }

    /** 原创 TTS 语音（audio/*.wav），微信用 InnerAudioContext，浏览器用 Audio。 */
    function voice(name) {
      if (muted) return;
      try {
        var a = voiceCache[name];
        if (!a) {
          if (typeof wx !== 'undefined' && wx && typeof wx.createInnerAudioContext === 'function') {
            a = wx.createInnerAudioContext();
            a.src = 'audio/' + name + '.wav';
            a.volume = 0.75;
          } else if (typeof Audio !== 'undefined') {
            a = new Audio('audio/' + name + '.wav');
            a.preload = 'auto';
            a.volume = 0.75;
          }
          if (!a) return;
          voiceCache[name] = a;
        }
        if (currentVoice && currentVoice !== a) {
          try {
            if (currentVoice.stop) currentVoice.stop();
            else currentVoice.pause();
          } catch (e) {}
        }
        currentVoice = a;
        try {
          if (a.stop) a.stop();
          else { a.pause(); a.currentTime = 0; }
          var p = a.play();
          if (p && p.catch) p.catch(function () {});
        } catch (e) {}
      } catch (e) {}
    }

    function tone(freq, dur, type, vol, delay, slideTo) {
      if (muted) return;
      var c = ensure();
      if (!c) return;
      try {
        var t0 = c.currentTime + (delay || 0) + 0.005;
        var o = c.createOscillator();
        var g = c.createGain();
        o.type = type || 'sine';
        o.frequency.setValueAtTime(Math.max(20, freq), t0);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(Math.max(0.0001, vol || 0.1), t0 + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        o.connect(g);
        g.connect(master);
        o.start(t0);
        o.stop(t0 + dur + 0.03);
      } catch (e) {}
    }

    function chord(list, type, vol, step) {
      for (var i = 0; i < list.length; i++) tone(list[i], 0.22, type || 'triangle', vol || 0.08, i * (step || 0.06));
    }

    function play(name, data) {
      if (muted) return;
      switch (name) {
        case 'tap':
          tone(data && data.type ? 990 : 880, 0.055, 'triangle', 0.14);
          tone(data && data.type ? 1320 : 1174, 0.04, 'sine', 0.045, 0.012);
          break;
        case 'wrong':
          tone(170, 0.22, 'sawtooth', 0.14, 0, 90);
          tone(90, 0.28, 'square', 0.06);
          break;
        case 'fever-start':
          chord([523.3, 659.3, 784, 1046.5], 'triangle', 0.085, 0.055);
          break;
        case 'fever-end':
          chord([660, 523, 392], 'sawtooth', 0.07, 0.08);
          break;
        case 'fever-unlock':
          tone(880, 0.1, 'sine', 0.07);
          tone(1174, 0.16, 'sine', 0.05, 0.09);
          break;
        case 'capsule-drop':
          tone(1200, 0.32, 'sine', 0.06, 0, 280);
          break;
        case 'capsule-land':
          tone(180, 0.1, 'sine', 0.13, 0, 80);
          break;
        case 'capsule-open':
          tone(880, 0.12, 'triangle', 0.09);
          tone(1320, 0.2, 'triangle', 0.07, 0.08);
          break;
        case 'skill-start':
          chord([660, 880, 1100], 'triangle', 0.08, 0.05);
          break;
        case 'skill-end':
          tone(440, 0.18, 'sine', 0.05);
          break;
        case 'hazard-start':
          tone(220, 0.28, 'square', 0.05, 0, 170);
          break;
        case 'hazard-tap':
          tone(720, 0.055, 'triangle', 0.09);
          break;
        case 'hazard-done':
          tone(990, 0.12, 'triangle', 0.08);
          break;
        case 'remove':
          tone(300, 0.08, 'sine', 0.06);
          break;
        case 'punish':
          tone(70, 0.55, 'sine', 0.26, 0, 38);
          tone(190, 0.18, 'square', 0.07);
          break;
        case 'doze-tick':
          tone(data && data.n === 1 ? 1318 : 1046, 0.06, 'square', 0.04);
          break;
        case 'result':
          tone(392, 0.5, 'sine', 0.07);
          break;
        case 'revive':
          tone(523, 0.12, 'triangle', 0.08);
          tone(784, 0.22, 'triangle', 0.07, 0.1);
          break;
        case 'pull-start':
          tone(130, 0.8, 'sine', 0.04);
          break;
        default:
          break;
      }
    }

    return {
      play: play,
      resume: resume,
      scene: scene,
      voice: voice,
      status: function () {
        return {
          muted: muted,
          scene: sceneName,
          context: !!ctx,
          state: ctx && ctx.state ? ctx.state : 'n/a',
          voices: Object.keys(voiceCache).length
        };
      },
      setMuted: function (v) {
        muted = !!v;
        if (muted) {
          clearAmbience();
          if (currentVoice) {
            try {
              if (currentVoice.stop) currentVoice.stop();
              else currentVoice.pause();
            } catch (e) {}
          }
        } else resume();
      },
      isMuted: function () { return muted; }
    };
  }

  root.NUTS_SFX = { create: create };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis);
