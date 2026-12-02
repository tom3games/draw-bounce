// 韓国語版の検査（2026-12-02）。使い方: VPORT=6990 node verify-ko.mjs
import './mute-auto.mjs'
import { chromium, webkit } from 'playwright'
import { serve } from './server.mjs'
const PORT = +process.env.VPORT || 6990
const srv = await serve(PORT)
const url = q => `http://localhost:${PORT}/play/draw-bounce/${q}`
const SHOT = new URL('./shots/', import.meta.url).pathname
const KANA = /[぀-ヿ一-鿿「」『』]/
let fail = 0
const ok = (name, c, extra = '') => { console.log(c ? 'ok  ' : 'FAIL', name, extra); if (!c) fail++ }
const vis = (p, sel) => p.evaluate(s => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.display !== 'none' && cs.visibility !== 'hidden' }, sel)
const text = p => p.evaluate(() => [...document.querySelectorAll('#overlay,#tmSupport,#tmHome,#tmApp,#langBtn')].map(e => e.innerText || e.textContent).join('|'))
async function tap(p, sel) { const b = await p.locator(sel).boundingBox(); await p.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) }
for (const [name, br] of [['chromium', chromium], ['webkit', webkit]]) for (const vp of [[360, 640], [390, 844]]) {
  const b = await br.launch()
  const ctx = await b.newContext({ viewport: { width: vp[0], height: vp[1] }, hasTouch: true, isMobile: true, locale: 'ko-KR' })
  const p = await ctx.newPage(); const errs = []
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/ResizeObserver|font|net::|Failed to load/i.test(m.text())) errs.push(m.text()) })
  const tag = `${name}_${vp[0]}x${vp[1]}`
  // 1) ko-KR の端末で韓国語（?lang= 無し）
  await p.goto(url(''), { waitUntil: 'load' }); await p.waitForFunction(() => window.__dbReady); await p.waitForTimeout(1200)
  ok(`${tag} 端末ko-KRで韓国語`, (await p.evaluate(() => document.documentElement.lang)) === 'ko' && !KANA.test((await text(p)).replace(/DRAW BOUNCE/, '')), (await text(p)).slice(0, 60).replace(/\n/g, ' '))
  await p.screenshot({ path: SHOT + `ko_${tag}_home.png` })
  ok(`${tag} 言語ボタン`, await vis(p, '#langBtn'), await p.evaluate(() => document.getElementById('langBtn').textContent))
  // 2) 一覧を開く→日本語→韓国語
  await tap(p, '#langBtn'); await p.waitForTimeout(200)
  ok(`${tag} 一覧が開く(2項目・한국に印)`, (await vis(p, '#langMenu')) && (await p.locator('#langMenu button').count()) === 2 && (await p.locator('#langMenu [aria-checked=true]').getAttribute('data-l')) === 'ko')
  await p.screenshot({ path: SHOT + `ko_${tag}_menu.png` })
  await tap(p, '#langMenu [data-l=ja]'); await p.waitForTimeout(300)
  ok(`${tag} 日本語に切替`, (await p.evaluate(() => document.documentElement.lang)) === 'ja' && /スタート/.test(await p.evaluate(() => document.getElementById('startBtn').textContent)))
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__dbReady); await p.waitForTimeout(500)
  ok(`${tag} 保存値(日本語)が効く`, (await p.evaluate(() => document.documentElement.lang)) === 'ja')
  await p.goto(url('?lang=ko'), { waitUntil: 'load' }); await p.waitForFunction(() => window.__dbReady); await p.waitForTimeout(800)
  ok(`${tag} ?lang=ko`, (await p.evaluate(() => document.documentElement.lang)) === 'ko')
  // 3) 遊ぶ→結果
  await tap(p, '#startBtn'); await p.waitForTimeout(600)
  ok(`${tag} 遊ぶ中は言語ボタンを隠す`, !(await vis(p, '#langBtn')))
  const vw = p.viewportSize(); await p.mouse.move(vw.width * .3, vw.height * .75); await p.mouse.down(); await p.mouse.move(vw.width * .7, vw.height * .75, { steps: 8 }); await p.mouse.up()
  await p.waitForFunction(() => document.getElementById('overlay').classList.contains('result') && !document.getElementById('overlay').classList.contains('hide'), null, { timeout: 150000 })
  await p.waitForTimeout(1200)
  const t = await text(p)
  ok(`${tag} 結果にかな・漢字なし`, !KANA.test(t.replace(/DRAW BOUNCE/, '')), t.replace(/\n/g, ' ').slice(0, 140))
  ok(`${tag} 支援リンクが韓国語`, /개발자/.test(t) && /요코초/.test(t))
  await p.screenshot({ path: SHOT + `ko_${tag}_over.png` })
  const bad = await p.evaluate(() => [...document.querySelectorAll('button,a,#resTitle,#resSub')].filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1) }).map(e => e.id || e.tagName))
  ok(`${tag} はみ出しなし`, bad.length === 0, bad.join())
  ok(`${tag} エラーなし`, errs.length === 0, errs.join(' / ').slice(0, 200))
  await b.close()
}
console.log(fail ? `FAIL ${fail}` : 'ALL OK'); srv.close()
