// Google Play 用のスクリーンショットを、各言語のゲーム画面で撮る(Web 版のテスト用フック window.Toruio を使う)
// 使い方: python3 -m http.server 8123 をリポジトリ直下で起動してから
//   node scripts/play-images/capture.js [言語コード...]
// 出力: scripts/play-images/raw/<言語>/<場面>.png (スマホの横画面 960x540 を 2 倍で撮った 1920x1080。文字の帯を付ける前の画面)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const URL = process.env.GAME_URL || 'http://localhost:8123/index.html';
const OUT = path.join(__dirname, 'raw');
const ALL = ['ja', 'en', 'es', 'pt', 'de', 'fr', 'it', 'ko', 'zh-TW', 'id', 'ru', 'vi', 'tr', 'th', 'ar'];
const langs = process.argv.slice(2).length ? process.argv.slice(2) : ALL;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open(browser, lang, best) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, hasTouch: true, deviceScaleFactor: 2 });
  await ctx.addInitScript(([l, b]) => {
    localStorage.setItem('toruio.lang', l);
    if (b) localStorage.setItem('toruio.best', JSON.stringify(b)); else localStorage.removeItem('toruio.best');
  }, [lang, best]);
  const page = await ctx.newPage();
  await page.goto(URL);
  await page.waitForFunction(() => window.Toruio && window.I18N);
  // 撮影では音を有効にして「音が出ないときはタップ」を消し、Web 版だけのアプリへのリンクも隠す
  await page.evaluate(() => {
    Sound.init();
    const s = document.getElementById('storeLink');
    if (s) s.style.display = 'none';
  });
  await sleep(1500);
  return { ctx, page };
}

// 走者を自動で動かす: リード → 投球でスタート → ヘッドスライディング
const RUN_BOT = `(s) => {
  const T = window.Toruio, r = s.runner;
  if (s.phase === 'lead') return { lead: true };
  if (s.phase === 'run') return { dash: true, head: T.slideReady().head };
  return {};
}`;

// 盗塁(from → 次の塁)を、ヘッドスライディングで飛び込んだ瞬間に止めて撮る
async function slideShot(page, from, file) {
  for (let tryN = 0; tryN < 12; tryN++) {
    await page.evaluate(([f, bot]) => {
      const T = window.Toruio;
      T.hold = false;
      T.setBot(eval(bot));
      T.startAt(f);
    }, [from, RUN_BOT]);
    const ok = await page.waitForFunction(() => {
      const T = window.Toruio, s = T.state, r = s.runner;
      if (s.phase === 'run' && r && r.slid && r.mode === 'head' && T.BL - T.tip(r) < 2.6) { T.hold = true; return 'shot'; }
      if (s.phase === 'result' || s.phase === 'over' || (s.phase === 'ready' && s.phaseT > 0.5 && s.from !== undefined && s.challenge > 0)) return 'miss';
      return false;
    }, null, { timeout: 20000, polling: 'raf' }).then((h) => h.jsonValue()).catch(() => 'timeout');
    if (ok === 'shot') {
      await sleep(250);
      await page.screenshot({ path: file });
      await page.evaluate(() => { window.Toruio.hold = false; window.Toruio.setBot(null); });
      return true;
    }
  }
  throw new Error('slide shot failed: ' + file);
}

async function leadShot(page, file) {
  await page.evaluate(() => {
    const T = window.Toruio;
    T.hold = false;
    T.setBot((s) => ({ lead: s.phase === 'lead' }));
    T.startAt(1);
  });
  await page.waitForFunction(() => {
    const s = window.Toruio.state;
    if (s.phase === 'lead' && s.runner && s.runner.s > 4.0 && s.pitcher.mode !== 'pickoff' && s.pitcher.mode !== 'feint') { window.Toruio.hold = true; return true; }
    return false;
  }, null, { timeout: 20000, polling: 'raf' });
  await sleep(250);
  await page.screenshot({ path: file });
}

async function pickoffShot(page, file) {
  await page.evaluate(() => {
    const T = window.Toruio;
    T.hold = false;
    T.setBot((s) => ({ lead: s.phase === 'lead' }));
    T.startAt(1);
  });
  await page.waitForFunction(() => {
    const s = window.Toruio.state;
    return s.phase === 'lead' && s.runner && s.runner.s > 3.2;
  }, null, { timeout: 20000, polling: 'raf' });
  await page.evaluate(() => { window.Toruio.state.cue = null; window.Toruio.startPickoff(false); });
  await page.waitForFunction(() => {
    const s = window.Toruio.state;
    if (s.cue && s.cue.t > 0.3) { window.Toruio.hold = true; return true; }
    return false;
  }, null, { timeout: 5000, polling: 'raf' });
  await sleep(250);
  await page.screenshot({ path: file });
}

async function resultShot(page, file) {
  await page.evaluate(() => {
    const T = window.Toruio;
    T.hold = false; T.setBot(null);
    T.newGame();
    Object.assign(T.state, {
      challenge: 100, steals: 168, home: 27, s2: 82, s3: 59, pickOuts: 6, csOuts: 12, bestStreak: 14,
      tries: { 2: 92, 3: 68, 0: 39, 1: 0 },
    });
    T.gameOver();
  });
  await sleep(2500);
  await page.screenshot({ path: file });
}

(async () => {
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  for (const lang of langs) {
    const dir = path.join(OUT, lang);
    fs.mkdirSync(dir, { recursive: true });
    // タイトル(ベスト記録あり)
    let { ctx, page } = await open(browser, lang, { steals: 152, home: 24 });
    await page.screenshot({ path: path.join(dir, 'title.png') });
    // 遊び方(ストア画像には使わないが、文字のはみ出し確認用)
    await page.click('#helpBtn');
    await sleep(500);
    await page.screenshot({ path: path.join(dir, 'help.png') });
    await ctx.close();
    ({ ctx, page } = await open(browser, lang, null));
    await slideShot(page, 3, path.join(dir, 'homesteal.png'));
    await slideShot(page, 1, path.join(dir, 'headfirst.png'));
    await leadShot(page, path.join(dir, 'lead.png'));
    await pickoffShot(page, path.join(dir, 'pickoff.png'));
    await resultShot(page, path.join(dir, 'result.png'));
    await ctx.close();
    console.log('captured', lang);
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
