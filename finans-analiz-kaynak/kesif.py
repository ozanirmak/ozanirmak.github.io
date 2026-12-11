import re, httpx
H={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36","Accept-Language":"tr-TR,tr"}
c=httpx.Client(headers=H,follow_redirects=True,timeout=30)
def show(u,pat=None,n=40):
    try:
        r=c.get(u); t=r.text
        print(f"\n=== {u} -> {r.status_code} {len(t)}B ct={r.headers.get('content-type')}")
        hrefs=sorted(set(re.findall(r'href="([^"]+)"',t)))
        sel=[h for h in hrefs if (pat is None or re.search(pat,h))]
        for h in sel[:n]: print("  href",h)
        for m in sorted(set(re.findall(r'["\'](https?://[^"\']*(?:api|json|feed|rss)[^"\']*)["\']',t,re.I)))[:30]: print("  api",m)
        for m in sorted(set(re.findall(r'src="([^"]+\.js[^"]*)"',t)))[:15]: print("  js",m)
        return t
    except Exception as e: print("ERR",u,e)
show("https://bigpara.hurriyet.com.tr/haberler/araci-kurum-raporlari/",r"analiz|araci-kurum")
show("https://bigpara.hurriyet.com.tr/haberler/araci-kurum-raporlari/2/",r"analiz")
show("https://bigpara.hurriyet.com.tr/rss/",r"rss|xml")
for u in ["https://bigpara.hurriyet.com.tr/rss/araci-kurum-raporlari","https://bigpara.hurriyet.com.tr/rss/haberler/araci-kurum-raporlari/"]:
    show(u,r".",10)
show("https://www.foreks.com/analizler/piyasa-raporlari/",r"haber|detay|rapor")
t=show("https://www.foreks.com/haber/detay/6abca922ad83d96fc18ba3da/FRKS/tr/analiz-gunluk-bulten-vakif-yatirim-30-09-26/",r"pdf|attachment|files")
if t:
    for m in sorted(set(re.findall(r'https?://news-files[^"\'\s<]+',t)))[:5]: print("  file",m)
    for m in sorted(set(re.findall(r'"(/[^"]*api[^"]*)"',t)))[:20]: print("  relapi",m)
