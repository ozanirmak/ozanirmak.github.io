import httpx, re
H={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36"}
c=httpx.Client(headers=H,timeout=30,follow_redirects=True)
for u in ["https://www.tefas.gov.tr/FonKarsilastirma.aspx","https://www.tefas.gov.tr/"]:
    r=c.get(u); print("PAGE",u,r.status_code,r.url,len(r.text)); print(r.text[:300].replace("\n"," "))
    js=set(re.findall(r'src="([^"]+\.js[^"]*)"',r.text)); print("JS",list(js)[:15])
    for a in sorted(set(re.findall(r'["\'](/?api/[^"\']+)',r.text)))[:30]: print("API",a)
    for j in list(js)[:12]:
        try:
            t=c.get(httpx.URL(str(r.url)).join(j)).text
            for a in sorted(set(re.findall(r'["\'`](/?api/[A-Za-z0-9_/]+)',t)))[:40]: print("JSAPI",j[-40:],a)
        except Exception as e: print("ERR",j,e)
