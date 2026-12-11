import re, httpx
H={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36","Accept-Language":"tr-TR,tr"}
c=httpx.Client(headers=H,follow_redirects=True,timeout=30)
def ctx(s,k,n=3,w=500,tag=""):
    for m in list(re.finditer(re.escape(k),s))[:n]: print(f"  [{tag}{k}]",s[max(0,m.start()-w):m.start()+w].replace("\n"," "))
f=c.get("https://www.foreks.com/analizler/piyasa-raporlari/").text
files=set(re.findall(r'/_nuxt/[a-z0-9]+\.js',f))
r=c.get("https://www.foreks.com/_nuxt/3280a41.js").text
files|=set("/_nuxt/"+x for x in re.findall(r'"([a-f0-9]{7})"',r))
seen=0
for js in sorted(files):
    s=c.get("https://www.foreks.com"+js).text
    if "getNews" in s or "MarketReport" in s or "861:" in s or "/news" in s:
        print("\n==",js,len(s)); seen+=1
        ctx(s,"getNews:",2,900,js); ctx(s,"861:function",1,1500,js); ctx(s,'"/news',3,300,js); ctx(s,"REPORT",3,300,js)
print("files",len(files),seen)
