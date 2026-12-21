const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const REPO=path.resolve(__dirname,'../..'), OUT=REPO+'/fastlane/metadata/android';
// 見出しは docs/store/listings/listings.json の screenshotCaptions、タイトルは Google Play の登録名(titles.json)
const L=JSON.parse(fs.readFileSync(path.join(REPO,'docs/store/listings/listings.json'))).listings;
const caps=Object.fromEntries(Object.entries(L).map(([k,v])=>[k,v.screenshotCaptions])),titles=JSON.parse(fs.readFileSync(path.join(__dirname,'titles.json')));
const PLAY=REPO+'/docs/store/play';
// ストアの言語 → ゲームの言語。画面は scripts/play-images/capture.js で各言語のゲームから撮ったもの
const GAME={'ja-JP':'ja','en-US':'en','es-419':'es','pt-BR':'pt','de-DE':'de','fr-FR':'fr','it-IT':'it','ko-KR':'ko','zh-TW':'zh-TW','id':'id','ru-RU':'ru','vi':'vi','tr-TR':'tr','th':'th','ar':'ar'};
const scenes=['homesteal','headfirst','lead','pickoff','result','title'];
const lang={'ja-JP':'ja','ko-KR':'ko','zh-TW':'zh-Hant','ar':'ar','th':'th'};
const FONT={ja:"'Noto Sans CJK JP'",ko:"'Noto Sans CJK KR'",'zh-Hant':"'Noto Sans CJK TC'",ar:"'Noto Sans Arabic','Noto Naskh Arabic'",th:"'Noto Sans Thai','Noto Sans Thai UI'"};
const b64=f=>'data:image/png;base64,'+fs.readFileSync(f).toString('base64');
(async()=>{const br=await chromium.launch();const pg=await br.newPage({deviceScaleFactor:1});
const only=process.argv[2];
for(const loc of Object.keys(caps)){ if(only&&loc!==only)continue;
 const lg=lang[loc]||loc.split('-')[0], rtl=lg==='ar', ff=(FONT[lg]?FONT[lg]+',':'')+"'Noto Sans','Noto Sans CJK JP',sans-serif";
 const dir=path.join(OUT,loc,'images','phoneScreenshots'); fs.mkdirSync(dir,{recursive:true});
 const pdir=path.join(PLAY,loc,'screenshots'); fs.mkdirSync(pdir,{recursive:true});
 for(let i=0;i<6;i++){const img=b64(`${__dirname}/raw/${GAME[loc]}/${scenes[i]}.png`);
  // 1 枚目(いちばんの見どころ)は帯を高く、文字を大きく
  const bandH=i===0?190:150, fs0=i===0?96:64;
  await pg.setViewportSize({width:1920,height:1080});
  await pg.setContent(`<html lang="${lg}"><body style="margin:0;width:1920px;height:1080px;overflow:hidden;position:relative;background:#0d1b2a;font-family:${ff}">
  <div style="position:absolute;inset:0;background:url(${img}) center/cover;filter:blur(28px) brightness(.45);transform:scale(1.1)"></div>
  <div style="position:absolute;left:0;right:0;top:0;height:${bandH}px;display:flex;align-items:center;justify-content:center;background:linear-gradient(#0b1626,#13263d);border-bottom:5px solid #ffd43b">
   <div id="cap" dir="${rtl?'rtl':'ltr'}" style="color:#fff;font-weight:${i===0?900:700};font-size:${fs0}px;line-height:1.25;color:${i===0?'#ffd43b':'#fff'};text-align:center;padding:0 60px;white-space:nowrap">${caps[loc][i]}</div></div>
  <img src="${img}" style="position:absolute;top:${bandH+5}px;left:${(1920-(1075-bandH)*16/9)/2}px;width:${(1075-bandH)*16/9}px;height:${1075-bandH}px;box-shadow:0 0 40px #000">
  </body></html>`);
  await pg.evaluate(()=>document.fonts.ready);
  // shrink font to fit one line
  await pg.evaluate(()=>{const c=document.getElementById('cap');let s=parseFloat(c.style.fontSize);while(c.scrollWidth>1800&&s>36){s-=2;c.style.fontSize=s+'px';}});
  await pg.screenshot({path:path.join(dir,`${i+1}.png`)});
  await pg.screenshot({path:path.join(pdir,`${i+1}.jpg`),type:'jpeg',quality:90});
 }
 // feature graphic
 const t=titles[loc]; const m=t.match(/^(.+?)\s?[:：]\s?(.+)$/); const main=m?m[1]:t, sub=m?m[2]:'';
 const bg=b64(`${REPO}/docs/store/ja-4-headfirst.png`);
 await pg.setViewportSize({width:1024,height:500});
 await pg.setContent(`<html lang="${lg}"><body style="margin:0;width:1024px;height:500px;overflow:hidden;position:relative;font-family:${ff}">
  <div style="position:absolute;width:1024px;height:500px;background:url(${bg}) no-repeat;background-size:1966px 1106px;background-position:-430px -300px;${rtl?"transform:scaleX(-1)":""}"></div>
  <div style="position:absolute;inset:0;background:linear-gradient(${rtl?'to left':'to right'},rgba(5,12,24,.85) 0%,rgba(5,12,24,.6) 45%,rgba(5,12,24,0) 75%)"></div>
  <div style="position:absolute;top:0;bottom:0;${rtl?'right':'left'}:56px;width:680px;display:flex;flex-direction:column;justify-content:center;align-items:flex-start" dir="${rtl?'rtl':'ltr'}">
   <div id="t1" style="color:#ffd43b;font-weight:900;font-size:92px;line-height:1.15;-webkit-text-stroke:3px #1a1a1a;paint-order:stroke fill;text-shadow:0 4px 10px rgba(0,0,0,.6)">${main}</div>
   ${sub?`<div id="t2" style="color:#fff;font-weight:700;font-size:44px;line-height:1.3;margin-top:14px;white-space:nowrap;display:inline-block;text-shadow:0 3px 8px rgba(0,0,0,.8)">${sub}</div>`:''}
  </div></body></html>`);
 await pg.evaluate(()=>document.fonts.ready);
 await pg.evaluate(()=>{for(const [id,mx,min] of [['t1',150,40],['t2',200,24]]){const e=document.getElementById(id);if(!e)continue;let s=parseFloat(e.style.fontSize);
   while((e.scrollWidth>680||e.offsetHeight>mx)&&s>min){s-=2;e.style.fontSize=s+'px';}}});
 await pg.screenshot({path:path.join(OUT,loc,'images','featureGraphic.png')});
 fs.copyFileSync(path.join(OUT,loc,'images','featureGraphic.png'),path.join(PLAY,loc,'feature-graphic.png'));
 console.log('done',loc);}
await br.close();})();
