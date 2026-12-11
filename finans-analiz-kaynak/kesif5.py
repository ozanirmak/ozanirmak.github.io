import httpx, re
c=httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent":"Mozilla/5.0 (compatible; RasatBot/1.0)"})
r=c.get("https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Egilim+Anketleri/Piyasa+Katilimcilari+Anketi/")
links=[u for u in re.findall(r'href="([^"]+)"', r.text) if "MOD=AJPERES" in u or re.search(r"\.(xlsx?|pdf)", u, re.I)]
print("PKA", len(links)); [print(" ", u) for u in links[:25]]
i=r.text.find("Döviz Kuru"); print(re.sub(r"<[^>]+>"," ",r.text[max(0,i-800):i+800])[:1200] if i>0 else "nokur")
