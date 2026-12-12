import httpx, re
c = httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent": "RasatBot/1.0 (+https://ozanirmak.github.io/finans-analiz/)"})
for u in ["https://www.foreks.com/analizler/", "https://www.foreks.com/analizler/hisse-raporlari/", "https://www.foreks.com/analizler/?page=5", "https://www.foreks.com/sitemap-ai.xml", "https://www.foreks.com/llms.txt"]:
    try:
        r = c.get(u); t = r.text.replace("\\u002F", "/")
        print("URL", u, r.status_code, len(t))
        links = sorted(set(re.findall(r'href="(/analizler/[^"#?]+)"', t)))[:40]; print("  kat", links)
        det = re.findall(r'/analiz/detay/[0-9a-f]+/[^"\'\s<]+', t); print("  detay", len(det), det[:3])
        pg = sorted(set(re.findall(r'[?&](?:page|sayfa|p)=\d+', t)))[:10]; print("  sayfa", pg)
        if "llms" in u or "ai.xml" in u: print(t[:1200])
    except Exception as e: print("ERR", u, e)
