import re, httpx
H={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36","Accept-Language":"tr-TR,tr"}
c=httpx.Client(headers=H,follow_redirects=True,timeout=40)
for site in ["https://bigpara.hurriyet.com.tr","https://www.foreks.com"]:
    r=c.get(site+"/robots.txt"); print("\n== robots",site,r.status_code); print(r.text[:1500])
    sms=re.findall(r'(?im)^sitemap:\s*(\S+)',r.text)
    for sm in sms[:8]:
        try:
            t=c.get(sm).text; locs=re.findall(r'<loc>([^<]+)</loc>',t)
            hits=[l for l in locs if 'analiz-' in l or 'araci-kurum' in l]
            print(" SM",sm,len(locs),"hits",len(hits)); [print("   ",l) for l in locs[:4]]; [print("   HIT",l) for l in hits[:6]]
            for sub in [l for l in locs if l.endswith('.xml')][:6]:
                tt=c.get(sub).text; ll=re.findall(r'<loc>([^<]+)</loc>',tt); hh=[l for l in ll if 'analiz-' in l]
                print("   sub",sub,len(ll),"hits",len(hh)); [print("     HIT",l) for l in hh[:4]]
                i=tt.find('analiz-'); 
                if i>0: print("     ctx",tt[max(0,i-400):i+400].replace("\n"," "))
        except Exception as e: print(" ERR",sm,e)
