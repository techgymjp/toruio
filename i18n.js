'use strict';
// 表示言語(15 言語)。端末の言語に合わせて選び、対応していなければ英語。タイトル画面で切り替えも可能
// 構成は techgymjp/center-fly の i18n.js と同じ
window.I18N = (() => {
  // 文言は lang/<言語>.js にある(index.html で先に読み込む)
  const dict = window.I18N_DICT || {};
  // タイトル画面の言語メニューに出す順番と表示名
  const LANGS = [
    ['ja', '日本語'], ['en', 'English'], ['es', 'Español'], ['pt', 'Português'], ['de', 'Deutsch'],
    ['fr', 'Français'], ['it', 'Italiano'], ['ko', '한국어'], ['zh-TW', '繁體中文'], ['id', 'Bahasa Indonesia'],
    ['ru', 'Русский'], ['vi', 'Tiếng Việt'], ['tr', 'Türkçe'], ['th', 'ไทย'], ['ar', 'العربية'],
  ].filter(([code]) => dict[code]);
  const RTL = { ar: true };

  // 端末の言語から、対応している言語を選ぶ(なければ英語)
  function detect(tag) {
    const l = String(tag || '').toLowerCase();
    if (/^zh/.test(l)) return 'zh-TW';
    if (/^(in|id)\b/.test(l)) return 'id';
    const base = l.split(/[-_]/)[0];
    return dict[base] ? base : 'en';
  }

  const STORE_KEY = 'toruio.lang';
  let saved = null;
  try { saved = localStorage.getItem(STORE_KEY); } catch (e) { /* 保存不可 */ }
  const deviceLang = (navigator.languages && navigator.languages[0]) || navigator.language || 'en';
  let lang = dict[saved] ? saved : detect(deviceLang);
  const listeners = [];

  // t('hud.ch', { n: 3, t: 100 }) → 'チャレンジ 3 / 100'
  function t(key, vars) {
    let s = dict[lang][key];
    if (s === undefined) s = dict.en[key];
    if (s === undefined) s = dict.ja[key];
    if (s === undefined) return key;
    return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
  }

  // data-i18n(文字)/ data-i18n-href(リンク先)の付いた要素を書き換える
  function apply() {
    document.documentElement.lang = lang;
    document.documentElement.dir = RTL[lang] ? 'rtl' : 'ltr';
    document.title = t('doc.title');
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-href]').forEach((el) => { el.href = t(el.dataset.i18nHref); });
    const pick = document.getElementById('langPick');
    if (pick) {
      if (!pick.options.length) {
        for (const [code, name] of LANGS) pick.add(new Option(name, code));
      }
      pick.value = lang;
    }
  }

  function setLang(l) {
    if (!dict[l] || l === lang) return;
    lang = l;
    try { localStorage.setItem(STORE_KEY, l); } catch (e) { /* 保存不可 */ }
    apply();
    listeners.forEach((f) => f(l));
  }

  return {
    t, apply, setLang,
    get lang() { return lang; },
    get rtl() { return !!RTL[lang]; },
    onChange(f) { listeners.push(f); },
  };
})();
