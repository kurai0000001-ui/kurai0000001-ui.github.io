#!/usr/bin/env python3
"""產生網站 HTML 與 sitemap。用法：python3 scripts/build.py（在 repo 根目錄執行）。
新增工具：在 PAGES 加一筆，正文放在 scripts/pages/<slug>.html。"""
import json, os, datetime
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = "https://kurai0000001-ui.github.io"
SITE = "台灣小算盤"
TODAY = datetime.date.today().isoformat()
# AdSense：申請通過後把 ca-pub-XXXX 填進來即可，所有頁面自動帶入
ADSENSE_CLIENT = "ca-pub-4142752279365114"
# Google Analytics（與 /mystery/ 共用同一個評估 ID）
GA_ID = "G-LS0HB4CS7B"

PAGES = [
  dict(slug="", title=f"{SITE}｜薪資、勞健保、民國年換算等免費線上工具",
       desc="免費繁體中文線上小工具：2027 實領薪資與勞健保試算、加班費、資遣費、所得稅、房貸試算、民國西元年換算、坪數換算、日期天數計算、生肖查詢。打開就能用，不用註冊。",
       body="home", schema="site"),
  dict(slug="salary/", title="2027 實領薪資試算｜勞保、健保、勞退自提一次算（116年最新）",
       desc="輸入月薪，立即算出 2027（116年）勞保、就保、健保自付額與勞退自提後的實領薪資，並附雇主負擔成本。依最新投保級距與費率計算。",
       body="salary", schema="app", js="/assets/salary.js", name="實領薪資試算"),
  dict(slug="year/", title="民國西元年換算｜民國年、西元年、生肖、年齡對照",
       desc="民國年與西元年互相換算，同時顯示天干地支、生肖與今年實歲。也有民國西元對照表，免費線上使用。",
       body="year", schema="app", js="/assets/year.js", name="民國西元年換算"),
  dict(slug="overtime/", title="加班費試算｜平日、休息日、國定假日加班費怎麼算（勞基法）",
       desc="輸入月薪或時薪與加班時數，依勞基法算出平日延長工時、休息日、國定假日及特休出勤的加班費，附倍數對照表。",
       body="overtime", schema="app", js="/assets/overtime.js", name="加班費試算"),
  dict(slug="severance/", title="資遣費試算｜勞退新制資遣費、預告工資計算",
       desc="輸入到職日、離職日與平均月薪，依勞工退休金條例算出資遣費（每年 0.5 個月、上限 6 個月）與預告期間工資。",
       body="severance", schema="app", js="/assets/severance.js", name="資遣費試算"),
  dict(slug="tax/", title="2027 報稅所得稅試算｜115 年度綜合所得稅、免稅額、級距一次算",
       desc="輸入年薪與家庭狀況，算出 2027 年 5 月報稅（115 年度）應繳所得稅、退稅或補稅，自動比較夫妻合併與薪資分開計稅。",
       body="tax", schema="app", js="/assets/tax.js", name="所得稅試算"),
  dict(slug="mortgage/", title="房貸試算｜每月月付金、總利息、寬限期計算",
       desc="輸入貸款金額、利率、年限，算出房貸每月月付金與總利息，支援寬限期與本息平均、本金平均攤還比較，附每年還款明細。",
       body="mortgage", schema="app", js="/assets/mortgage.js", name="房貸試算"),
  dict(slug="ping/", title="坪數換算｜坪、平方公尺、平方英尺互換，附對照表",
       desc="坪數與平方公尺、平方英尺即時互換，1 坪等於 3.3058 平方公尺。附長方形面積計算與常用坪數對照表，買房租屋必備。",
       body="ping", schema="app", js="/assets/ping.js", name="坪數換算"),
  dict(slug="days/", title="日期天數計算｜兩個日期相差幾天、日期加減、倒數計時",
       desc="計算兩個日期相差幾天、幾週、幾個月，或從某天加減天數推算日期與星期幾。紀念日、合約到期、倒數都好用。",
       body="days", schema="app", js="/assets/days.js", name="日期天數計算"),
  dict(slug="games/", title="免費網頁小遊戲｜過年聚會、心算找零、麻將聽牌練習",
       desc="打開就能玩的繁體中文小遊戲：3D 飛鼠衝峽谷、全家推理、終極密碼鞭炮版、夜市找零、台灣 16 張麻將聽牌練習。手機電腦都能玩，免下載、免註冊。", body="games"),
  dict(slug="about/", title=f"關於{SITE}", desc=f"{SITE}提供免費、免註冊的繁體中文實用計算工具。", body="about"),
  dict(slug="privacy/", title=f"隱私權政策｜{SITE}", desc=f"{SITE}隱私權政策，說明 Cookie 與廣告使用方式。", body="privacy"),
]

# 不經過本程式產生的獨立頁面（自己維護 HTML），只列入 sitemap
STANDALONE = ["mystery/", "games/change/", "games/glide/", "games/boom/", "games/mahjong/"]

# 相關工具（站內互連，幫助 SEO 與使用者找到下一個工具）
TOOLS = {"salary/":"💰 實領薪資試算","overtime/":"⏰ 加班費試算","severance/":"📦 資遣費試算","tax/":"🧾 所得稅試算",
         "mortgage/":"🏠 房貸試算","ping/":"📐 坪數換算","year/":"📅 民國西元年換算","days/":"🗓️ 日期天數計算"}
RELATED = {"salary/":["overtime/","tax/","severance/"],"overtime/":["salary/","severance/","tax/"],
           "severance/":["salary/","overtime/","days/"],"tax/":["salary/","mortgage/","overtime/"],
           "mortgage/":["ping/","tax/","salary/"],"ping/":["mortgage/","days/","year/"],
           "year/":["days/","salary/","tax/"],"days/":["year/","severance/","mortgage/"]}

def related(slug):
    if slug not in RELATED: return ""
    cards = "".join(f'<div class="card"><a href="/{x}">{TOOLS[x]}</a></div>' for x in RELATED[slug])
    return f'<h2>你可能也需要</h2>\n<div class="grid">{cards}</div>\n'

def ad():
    return '<div class="ad-slot" aria-hidden="true"><!-- 廣告版位 --></div>'

def head(p):
    url = BASE + "/" + p["slug"]
    ld = []
    if p.get("schema") == "site":
        ld.append({"@context":"https://schema.org","@type":"WebSite","name":SITE,"url":BASE+"/","inLanguage":"zh-TW"})
    if p.get("schema") == "app":
        ld.append({"@context":"https://schema.org","@type":"WebApplication","name":p["name"],"url":url,
                   "applicationCategory":"FinanceApplication" if p["slug"] in ("salary/","overtime/","severance/","tax/","mortgage/") else "UtilitiesApplication",
                   "operatingSystem":"All","inLanguage":"zh-TW","offers":{"@type":"Offer","price":"0","priceCurrency":"TWD"}})
        ld.append({"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[
            {"@type":"ListItem","position":1,"name":SITE,"item":BASE+"/"},
            {"@type":"ListItem","position":2,"name":p["name"],"item":url}]})
    ads = (f'<meta name="google-adsense-account" content="{ADSENSE_CLIENT}">\n<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client={ADSENSE_CLIENT}" crossorigin="anonymous"></script>\n'
           if ADSENSE_CLIENT else "")
    if GA_ID:
        ads += (f'<script async src="https://www.googletagmanager.com/gtag/js?id={GA_ID}"></script>\n'
                f"<script>window.dataLayer=window.dataLayer||[];function gtag(){{dataLayer.push(arguments);}}gtag('js',new Date());"
                f"gtag('config','{GA_ID}',{{allow_google_signals:false,allow_ad_personalization_signals:false}});</script>\n")
    lds = "".join(f'<script type="application/ld+json">{json.dumps(x, ensure_ascii=False)}</script>\n' for x in ld)
    return f"""<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{p['title']}</title>
<meta name="description" content="{p['desc']}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="zh_TW">
<meta property="og:site_name" content="{SITE}">
<meta property="og:title" content="{p['title']}">
<meta property="og:description" content="{p['desc']}">
<meta property="og:url" content="{url}">
<link rel="stylesheet" href="/assets/style.css">
{ads}{lds}</head>
<body>
<header class="site"><div class="wrap"><a class="logo" href="/">🧮 {SITE}</a>
<nav><a href="/salary/">薪資</a><a href="/overtime/">加班費</a><a href="/severance/">資遣費</a><a href="/tax/">所得稅</a><a href="/mortgage/">房貸</a><a href="/year/">民國年</a><a href="/ping/">坪數</a><a href="/days/">日期</a><a href="/games/">小遊戲</a></nav></div></header>
<main><div class="wrap">
"""

FOOT = f"""</div></main>
<footer><div class="wrap"><a href="/about/">關於</a><a href="/privacy/">隱私權政策</a>
<p>© {datetime.date.today().year} {SITE}。計算結果僅供參考，實際金額以政府機關公告及公司計算為準。</p></div></footer>
"""

def build():
    for p in PAGES:
        with open(os.path.join(ROOT, "scripts", "pages", p["body"] + ".html"), encoding="utf-8") as f:
            body = f.read().replace("{{AD}}", ad())
        js = f'<script src="{p["js"]}"></script>\n' if p.get("js") else ""
        out = head(p) + body + related(p["slug"]) + FOOT + js + "</body>\n</html>\n"
        d = os.path.join(ROOT, p["slug"])
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, "index.html"), "w", encoding="utf-8") as f:
            f.write(out)
    # 404 頁（GitHub Pages 找不到網址時顯示）
    nf = dict(slug="404.html", title=f"找不到這個頁面｜{SITE}", desc="找不到這個頁面。", body=None)
    links = "".join(f'<div class="card"><a href="/{k}">{v}</a></div>' for k, v in TOOLS.items())
    with open(os.path.join(ROOT, "404.html"), "w", encoding="utf-8") as f:
        nfhead = "\n".join(l for l in head(nf).split("\n") if "pagead2" not in l)  # 404 頁不放廣告
        f.write(nfhead.replace('<link rel="canonical" href="'+BASE+'/404.html">\n', '<meta name="robots" content="noindex">\n')
                + f'<h1>找不到這個頁面</h1>\n<p>網址可能打錯了，或頁面已經移動。看看這些工具：</p>\n<div class="grid">{links}</div>\n' + FOOT + "</body>\n</html>\n")
    urls = "".join(f"<url><loc>{BASE}/{p['slug']}</loc><lastmod>{TODAY}</lastmod></url>\n" for p in PAGES + [dict(slug=x) for x in STANDALONE])
    with open(os.path.join(ROOT, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write(f'<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n{urls}</urlset>\n')
    with open(os.path.join(ROOT, "robots.txt"), "w", encoding="utf-8") as f:
        f.write(f"User-agent: *\nAllow: /\nSitemap: {BASE}/sitemap.xml\n")

if __name__ == "__main__":
    build()
    print("built", len(PAGES), "pages")
