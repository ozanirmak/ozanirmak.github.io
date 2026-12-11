import re, httpx
H={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36","Accept-Language":"tr-TR,tr"}
c=httpx.Client(headers=H,follow_redirects=True,timeout=40)
r=c.get("https://www.foreks.com/robots.txt").text
print("SMAPS",re.findall(r'(?im)^sitemap:\s*\S+',r))
for p in ["llms.txt","llms-news.txt","llms-analysis.txt"]:
    t=c.get("https://www.foreks.com/"+p).text
    print(f"\n== {p} {len(t)}"); print(t[:2500])
    for l in [l for l in t.splitlines() if re.search(r'ANAL|analiz-|B[üu]lten',l)][:15]: print(" HIT",l[:300])
for sm in re.findall(r'(?im)^sitemap:\s*(\S+)',r)[:6]:
    t=c.get(sm).text; locs=re.findall(r'<loc>([^<]+)</loc>',t); print("\nSM",sm,len(locs)); [print("  ",l) for l in locs[:8]]
    h=[l for l in locs if 'analiz-' in l]; [print("  HIT",l) for l in h[:5]]
    i=t.find('analiz-')
    if i>0: print("  ctx",t[max(0,i-500):i+300].replace("\n"," "))
