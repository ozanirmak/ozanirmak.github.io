import re, httpx
H={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36","Accept-Language":"tr-TR,tr"}
c=httpx.Client(headers=H,follow_redirects=True,timeout=30)
def ctx(s,k,n=3,w=700):
    for m in list(re.finditer(re.escape(k),s))[:n]: print(f"  [{k}]",s[max(0,m.start()-w):m.start()+w].replace("\n"," "))
s=c.get("https://core-static-bigpara.hurriyet.com.tr/static/bigpara/scripts/components/category-fetch-content.js").text
print("CFC",s[:6000].replace("\n"," "))
t=c.get("https://bigpara.hurriyet.com.tr/haberler/araci-kurum-raporlari/").text
ctx(t,"category-allNews-widget",2,900)
for js in ["9226acb.js","3280a41.js","937cae2.js"]:
    s=c.get("https://www.foreks.com/_nuxt/"+js).text
    print("\n==",js,len(s))
    for k in ["web-api.forinvestcdn.com","tools/reports","/api/bff","news"]:
        ctx(s,k,2,400)
