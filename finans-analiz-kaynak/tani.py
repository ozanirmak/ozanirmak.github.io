import json, re, sys, os, httpx, pymupdf
sys.path.insert(0, os.path.dirname(__file__))
from toplayici import pdf_metni, c
R = json.load(open("finans-analiz/data/raporlar.json"))
sec = [r for r in R if r["dosya"] and re.search(r"tablo|teknik|destek|portf|öneri|strateji|hedef|hisse|bülten", r["baslik"], re.I)][:14]
for r in sec:
    try:
        x = c.get(r["dosya"]); 
        if x.content[:5] != b"%PDF-": print("\n## NOPDF", r["kurum"], r["baslik"]); continue
        d = pymupdf.open(stream=x.content, filetype="pdf")
        print(f"\n## {r['kurum']} | {r['baslik']} | {len(d)} sayfa")
        n = 0
        for p in d.pages(0, min(len(d), 6)):
            for t in p.find_tables().tables:
                rows = t.extract()
                if len(rows) < 3: continue
                n += 1
                print(f" TABLO s{p.number+1} {len(rows)}x{len(rows[0])}")
                for row in rows[:5]: print("   ", [str(v)[:18].replace("\n"," ") if v else "" for v in row][:9])
                if n >= 3: break
            if n >= 3: break
        txt = "\n".join(p.get_text() for p in d)
        for l in [l for l in txt.splitlines() if re.search(r"hedef|destek|diren", l, re.I)][:4]: print("  L", l[:160])
    except Exception as e: print("ERR", r["baslik"], e)
for sym in ["XU100.IS", "GC=F", "TRY=X", "THYAO.IS"]:
    try:
        j = c.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?range=1mo&interval=1d").json()
        res = j["chart"]["result"][0]; print("YAHOO", sym, len(res["timestamp"]), res["indicators"]["quote"][0]["close"][-1])
    except Exception as e: print("YAHOO ERR", sym, e)
