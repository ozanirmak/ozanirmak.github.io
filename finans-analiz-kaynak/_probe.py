import httpx
from playwright.sync_api import sync_playwright
for u in ["https://www.fundturkey.com.tr/FonKarsilastirma.aspx"]:
    try:
        r=httpx.get(u,timeout=30,follow_redirects=True,headers={"User-Agent":"Mozilla/5.0 Chrome/131.0"}); print("FT",r.status_code,len(r.text))
    except Exception as e: print("FT ERR",e)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page()
    pg.on("request", lambda q: print("REQ",q.method,q.url[:160], (q.post_data or "")[:200]) if q.resource_type in ("xhr","fetch") else None)
    pg.goto("https://www.tefas.gov.tr/FonKarsilastirma.aspx", wait_until="networkidle", timeout=60000)
    pg.wait_for_timeout(5000); print("TITLE",pg.title(), len(pg.content()))
    print("TXT", pg.inner_text("body")[:600].replace("\n"," | "))
