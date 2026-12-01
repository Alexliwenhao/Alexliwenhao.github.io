/**
 * 轻量 i18n：中文 / English。
 * 只翻译界面与提示；标题品牌保持中文竖排。
 */
(function (root) {
  'use strict';

  var D = {
    zh: {
      pea: '花生', pistachio: '开心果',
      total: '累计', round: '本局', combo: '连击',
      start: '开始游戏', rank: '排行榜',
      tagline1: '摆错顺序，', tagline2: '就要挨骂。',
      tail0: '就要挨骂。', tail1: '会被制裁。', tail2: '会消失。', tail3: '就完了。',
      taglineSmall: '越摆越快 · 越摆越疯',
      kicker: '手速 · 节奏 · 一万颗的执念',
      bestLine: '最高一局 {best}   ·   累计 {total}',
      settings: '设置', language: '语言', man: '男人', buttons: '按钮', numbers: '数字', titleTail: '标题',
      close: '关闭',
      man0: '标准', man1: '中年', man2: '瘦', man3: '肌肉', man4: '无脸',
      btn0: '文字', btn1: '黑胶囊', btn2: '左右半分', btn3: '剪影',
      num0: '细数字', num1: '背景数字', num2: '数字淡出', num3: '下方小字',
      resultTitle: '这局结束了', newBest: '新纪录！',
      localRank: '本地第 {n} 名',
      statTotal: '累计', statRound: '本次', statPea: '花生', statPis: '开心果',
      last: '最期',
      reviveAd: '看广告 · 继续', reviveNoAd: '继续（广告不可用）',
      again: '重新开始', shareBtn: '分享成绩',
      revivesLeft: '本局还可复活 {n} 次 · 复活后本局从 0 开始',
      board: '排行榜', boardCloud: '全服排行榜',
      boardSub: '按单局最多摆放数排名', noRecords: '还没有记录，先去玩一局',
      tap: '点', me: '我', anotherLine: '“走吧。”',
      sk_x2_label: '2 倍', sk_x2_note: '向对面也坐着一个自己',
      sk_x3_label: '3 倍', sk_x3_note: '对面坐着两个自己',
      sk_auto_label: '代行', sk_auto_note: '换个大叔替你摆',
      sk_fever_label: 'FEVER', sk_fever_note: '现在想怎么摆都行',
      hz_pigeon: '鸽子', hz_robot: '扫地机器人', hz_momonga: '鼯鼠',
      hz_fire: '头发着火', hz_rain: '雨', hz_wakame: '裙带菜',
      hz_koala: '考拉', hz_far: '远方的自己', hz_door: '门',
      hzTap: '{name} · 点击 {n} 次', hzLock: '{name} · 按键被锁',
      pun_0: '被一巴掌压扁', pun_1: '被拎起来扔掉', pun_2: '整个人飘走了',
      pun_3: '被魔法阵吞掉', pun_4: '被扫描删除', pun_5: '被吸进黑洞',
      pun_6: '走进了后室', pun_7: '被野牛撞飞', pun_8: '被另一个自己带走', pun_9: '被远处的狙击命中',
      punishPrefix: '制裁 · {name}',
      toastSoundOn: '音效已打开', toastSoundOff: '音效已关闭',
      toastStyle: '已切换', toastShare: '分享入口只在微信里可用',
      toastReviveLimit: '本局复活次数已用完，重新开始',
      toastAdCancel: '广告没看完，再试一次', toastAdUnavailable: '广告不可用，直接重开',
      toastContinue: '继续！本局从 0 开始（还可复活 {n} 次）',
      toastFever: '狂热！现在摆什么都行', toastHazard: '{name}！点画面甩掉它',
      toastBoardUnavailable: '排行榜不可用'
    },
    en: {
      pea: 'Peanut', pistachio: 'Pistachio',
      total: 'Total', round: 'Round', combo: 'Combo',
      start: 'Start', rank: 'Ranking',
      tagline1: 'Lay them in order,', tagline2: 'or else.',
      tail0: 'or else.', tail1: 'or get punished.', tail2: 'or vanish.', tail3: 'or it is over.',
      taglineSmall: 'faster · crazier · ten thousand nuts',
      kicker: 'speed · rhythm · ten thousand nuts',
      bestLine: 'Best {best}   ·   Total {total}',
      settings: 'Settings', language: 'Language', man: 'Man', buttons: 'Buttons', numbers: 'Numbers', titleTail: 'Title',
      close: 'Close',
      man0: 'Standard', man1: 'Middle-aged', man2: 'Thin', man3: 'Muscular', man4: 'Faceless',
      btn0: 'Text', btn1: 'Black pill', btn2: 'Split', btn3: 'Silhouette',
      num0: 'Thin', num1: 'Background', num2: 'Fade', num3: 'Small below',
      resultTitle: 'Round over', newBest: 'New best!',
      localRank: 'Local #{n}',
      statTotal: 'Total', statRound: 'Round', statPea: 'Peanuts', statPis: 'Pistachios',
      last: 'Last',
      reviveAd: 'Watch ad · Continue', reviveNoAd: 'Continue (ad unavailable)',
      again: 'Play again', shareBtn: 'Share score',
      revivesLeft: '{n} revives left · revive restarts the round at 0',
      board: 'Ranking', boardCloud: 'Global ranking',
      boardSub: 'Ranked by most nuts in one round', noRecords: 'No records yet. Play a round.',
      tap: 'TAP', me: 'Me', anotherLine: '“Let’s go.”',
      sk_x2_label: '2×', sk_x2_note: 'another you sits opposite',
      sk_x3_label: '3×', sk_x3_note: 'two more of you sit opposite',
      sk_auto_label: 'Auto', sk_auto_note: 'an uncle takes over',
      sk_fever_label: 'FEVER', sk_fever_note: 'lay anything you want',
      hz_pigeon: 'Pigeon', hz_robot: 'Robot vacuum', hz_momonga: 'Momonga',
      hz_fire: 'Hair on fire', hz_rain: 'Rain', hz_wakame: 'Wakame',
      hz_koala: 'Koala', hz_far: 'Far-away you', hz_door: 'Door',
      hzTap: '{name} · tap {n} times', hzLock: '{name} · buttons locked',
      pun_0: 'Crushed by a palm', pun_1: 'Picked up and thrown', pun_2: 'Floated away',
      pun_3: 'Swallowed by a magic circle', pun_4: 'Deleted by a scan', pun_5: 'Sucked into a black hole',
      pun_6: 'Walked into the backrooms', pun_7: 'Hit by a bison', pun_8: 'Taken by another you', pun_9: 'Sniped from far away',
      punishPrefix: 'Punishment · {name}',
      toastSoundOn: 'Sound on', toastSoundOff: 'Sound off',
      toastStyle: 'Changed', toastShare: 'Sharing is available in WeChat only',
      toastReviveLimit: 'No revives left. Restarting.',
      toastAdCancel: 'Ad not finished. Try again.', toastAdUnavailable: 'Ad unavailable. Restarting.',
      toastContinue: 'Continue! Round restarts at 0 ({n} revives left)',
      toastFever: 'FEVER! Anything goes', toastHazard: '{name}! Tap the screen to shake it off',
      toastBoardUnavailable: 'Ranking unavailable'
    }
  };

  function t(lang, key, args) {
    var d = D[lang] || D.zh;
    var v = d[key];
    if (v == null) v = D.zh[key];
    if (v == null) v = key;
    if (args && typeof v === 'string') {
      v = v.replace(/\{(\w+)\}/g, function (_, k) { return args[k] == null ? '' : args[k]; });
    }
    return v;
  }

  function tails(lang) {
    return [t(lang, 'tail0'), t(lang, 'tail1'), t(lang, 'tail2'), t(lang, 'tail3')];
  }

  root.NUTS_I18N = { t: t, tails: tails, dict: D };
})(typeof GameGlobal !== 'undefined' ? GameGlobal : globalThis);
