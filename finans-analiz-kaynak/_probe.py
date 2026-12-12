import httpx, re, collections
c = httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent": "Mozilla/5.0 RasatArsiv/1.0 (+https://ozanirmak.github.io/finans-analiz/)"})
t = c.get("https://arastirma.isyatirim.com.tr/sitemap_index.xml").text
sm = re.findall(r"<loc>([^<]+)</loc>", t); print("SM", len(sm), sm[:30])
urls = []
for s in [x for x in sm if "post-sitemap" in x][:40]:
    urls += re.findall(r"<loc>([^<]+)</loc>", c.get(s).text)
print("POST", len(urls))
cat = collections.Counter(re.sub(r"-\d\d-\d\d-\d{4}/?$", "", u.rstrip("/").split("/")[-1]) for u in urls)
print("TUR", cat.most_common(25))
pb = sorted(u for u in urls if "piyasalarda-bugun" in u); tb = sorted(u for u in urls if "teknik-bulten" in u)
print("PB", len(pb), pb[:2], pb[-2:]); print("TB", len(tb), tb[:2], tb[-2:])
for u in (pb[-1:] + tb[-1:]):
    h = c.get(u).text
    pdf = re.findall(r'href="([^"]+\.pdf[^"]*)"', h)
    print("SAYFA", u, "pdf", pdf[:3], "ozel" , "Müşterilere Özel" in h)
    if pdf:
        r = c.get(pdf[0]); print("  PDF", r.status_code, r.headers.get("content-type"), len(r.content))
