import httpx, json
c=httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent":"Mozilla/5.0"})
def g(u, **k):
    try:
        r=c.get(u, **k); print("\n==",u[:150],r.status_code); print(r.text[:1200].replace("\n"," ")); return r
    except Exception as e: print("ERR",u,e)
g("https://api.db.nomics.world/v22/search", params={"q":"gold reserves volume troy ounces","limit":10})
g("https://api.db.nomics.world/v22/series/IMF/IFS/M.CN.RAFAGOLDV_OZT?observations=1")
g("https://api.db.nomics.world/v22/datasets/IMF?limit=200")
g("https://api.db.nomics.world/v22/series/BIS/WS_CBPOL/M.TR?observations=1")
g("https://api.db.nomics.world/v22/series/BIS/WS_LONG_CPI/M.TR.771?observations=1")
g("https://api.imf.org/external/sdmx/3.0/structure/dataflow/IMF.STA/IRFCL")
for s in ["XHOLD.IS","XULAS.IS","XGIDA.IS","XELKT.IS","XKMYA.IS","XUHIZ.IS","XUMAL.IS","XUTEK.IS"]:
    r=c.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{s}?range=1mo&interval=1d"); print(s, r.status_code, r.text[:120])
