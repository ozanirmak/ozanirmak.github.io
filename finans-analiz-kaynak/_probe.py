import httpx, re, collections
c = httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent": "RasatBot/1.0 (+https://ozanirmak.github.io/finans-analiz/)"})
for u in ["https://www.foreks.com/robots.txt", "https://www.foreks.com/sitemap.xml", "https://www.foreks.com/sitemap-post.xml", "https://www.foreks.com/llms-analysis.txt"]:
    try:
        r = c.get(u); t = r.text
        print("URL", u, r.status_code, len(t))
        if "robots" in u: print(t[:1500])
        locs = re.findall(r"<loc>([^<]+)</loc>", t)
        print("  loc", len(locs), locs[:8])
        an = [l for l in locs if "/analiz-" in l]
        ay = collections.Counter()
        for l in an:
            d = re.search(r"-(\d\d)-(\d\d)-(\d\d)/?$", l)
            ay["20%s-%s" % (d.group(3), d.group(2)) if d else "?"] += 1
        print("  analiz", len(an), sorted(ay.items())[:40])
        if "llms" in u:
            ds = re.findall(r"Tarih[^0-9]*(\d{4}-\d\d-\d\d|\d\d\.\d\d\.\d{4})", t); print("  llms tarih", ds[:3], ds[-3:], len(ds))
    except Exception as e: print("ERR", u, e)
