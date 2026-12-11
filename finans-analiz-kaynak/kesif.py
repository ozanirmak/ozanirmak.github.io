import re, httpx
H={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36","Accept-Language":"tr-TR,tr"}
c=httpx.Client(headers=H,follow_redirects=True,timeout=30)
def g(u):
    r=c.get(u); print(f"\n=== {u} -> {r.status_code} {len(r.text)}B"); return r.text
t=g("https://bigpara.hurriyet.com.tr/haberler/araci-kurum-raporlari/")
for m in re.findall(r'data-[a-z-]+="[^"]{1,80}"',t):
    if re.search(r'categ|api|url|id|page|endpoint',m,re.I): print(" attr",m)
i=t.find("ANAL"); print(" ANAL idx",i, t[max(0,i-300):i+300].replace("\n"," ") if i>=0 else "")
for js in ["category-fetch-content.js","newsCard.js","index.js"]:
    path={"index.js":"core/index.js"}.get(js,"components/"+js)
    s=g("https://core-static-bigpara.hurriyet.com.tr/static/bigpara/scripts/"+path)
    for m in sorted(set(re.findall(r'["\'`]([^"\'`]*(?:api|/news|haber|categor)[^"\'`]*)["\'`]',s)))[:40]: print("  s",m[:160])
f=g("https://www.foreks.com/analizler/piyasa-raporlari/")
for k in ["ANAL","__NUXT__","news-files","apiUrl","baseURL","api."]:
    i=f.find(k); print(" ",k,i, f[max(0,i-200):i+400].replace("\n"," ") if i>=0 else "")
for m in sorted(set(re.findall(r'https?://[a-z0-9.-]*foreks[a-z0-9.-]*\.[a-z]+[^"\'\s]*',f)))[:30]: print(" fhost",m[:150])
for js in sorted(set(re.findall(r'src="(/_nuxt/[^"]+\.js)"',f))):
    s=c.get("https://www.foreks.com"+js).text
    for m in sorted(set(re.findall(r'["\'`]((?:https?://[^"\'`]*|/)[^"\'`]*(?:api|news|haber|rapor|report)[^"\'`]{0,80})["\'`]',s)))[:25]: print("  ",js,m[:170])
