import httpx
c=httpx.Client(headers={"User-Agent":"Mozilla/5.0"},timeout=30)
for s in ["XHOLD.IS","XULAS.IS","XBANK.IS"]:
    for rng in ["1y","6mo","3mo"]:
        j=c.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{s}?range={rng}&interval=1d").json()["chart"]["result"][0]
        cl=j["indicators"]["quote"][0]["close"]; ts=j.get("timestamp") or []
        print(s,rng,len(ts),sum(x is not None for x in cl), j["meta"].get("dataGranularity"), j["meta"].get("firstTradeDate"))
