// 小遊戲共用：統計、分享、存檔、可重現的亂數。
// 統計只在正式網站送出，只送事件名稱與次數類數字。
const GA_ID = 'G-LS0HB4CS7B', HOME = 'https://kurai0000001-ui.github.io';
const LIVE = typeof location !== 'undefined' && location.origin === HOME;
if (LIVE) {
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { dataLayer.push(arguments); };
  gtag('js', new Date());
  gtag('config', GA_ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
  const s = document.createElement('script');
  s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
  document.head.append(s);
}
function track(name, params) { if (LIVE) gtag('event', name, params); }
async function shareGame(path, text, status) {
  const url = HOME + path;
  track('share_click', { game: path });
  if (navigator.share) try { return await navigator.share({ text, url }); } catch (e) { if (e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text + '\n' + url); status.textContent = '已複製，貼到 LINE 群組就可以了。'; }
  catch (e) { status.textContent = '請複製這個網址：' + url; }
}
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
function seeded(text) { // 同一段文字永遠得到同一串亂數
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = h + 0x6D2B79F5 | 0;
    let t = Math.imul(h ^ h >>> 15, 1 | h);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
if (typeof module !== 'undefined') module.exports = { seeded };
