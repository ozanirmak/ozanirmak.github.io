import httpx, re, datetime as dt
c=httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent":"Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36","Accept-Language":"tr-TR,tr"})
def g(u, n=600, **k):
    try:
        r=c.get(u, **k); print("\n==",u[:140],r.status_code,len(r.text)); print(r.text[:n].replace("\n"," ")); return r
    except Exception as e: print("ERR",u,e)
for site in ["https://www.tefas.gov.tr","https://www.hangikredi.com","https://www.hesapkurdu.com","https://www.enuygun.com","https://www.tcmb.gov.tr"]:
    g(site+"/robots.txt", 700)
b=(dt.date.today()-dt.timedelta(days=30)).strftime("%d.%m.%Y"); e=dt.date.today().strftime("%d.%m.%Y")
try:
    r=c.post("https://www.tefas.gov.tr/api/DB/BindComparisonFundReturns", data={"calismatipi":"2","fontip":"YAT","sfontur":"","kurucukod":"","fongrup":"","bastarih":b,"bittarih":e,"fonturkod":"","fonunvantip":"","strperiod":"1,1,1,1,1,1,1","islemdurum":"1"},
             headers={"X-Requested-With":"XMLHttpRequest","Referer":"https://www.tefas.gov.tr/FonKarsilastirma.aspx","Origin":"https://www.tefas.gov.tr"})
    print("\nTEFAS",r.status_code,r.text[:1500])
except Exception as x: print("TEFAS ERR",x)
r=g("https://www.hangikredi.com/yatirim-araclari/mevduat-faiz-oranlari", 300)
if r is not None:
    t=r.text; print("faiz hits", len(re.findall(r"%\s?\d{1,2}[,.]\d{1,2}",t)), re.findall(r'"(?:bankName|name)"\s*:\s*"([^"]{2,40})"',t)[:15]); print(re.findall(r'(?:interestRate|rate)"\s*:\s*([\d.]+)',t)[:15])
r=g("https://www.hesapkurdu.com/mevduat", 300)
if r is not None: t=r.text; print("hk", re.findall(r'"(?:bankName|BankName|name)"\s*:\s*"([^"]{2,40})"',t)[:15], re.findall(r'(?:interestRate|InterestRate|rate)"\s*:\s*([\d.]+)',t)[:15])
r=g("https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Egilim+Anketleri/Piyasa+Katilimcilari+Anketi/", 200)
if r is not None: print([u for u in re.findall(r'href="([^"]+)"', r.text) if re.search(r"xls|pdf|PKA|anket",u,re.I)][:15])
