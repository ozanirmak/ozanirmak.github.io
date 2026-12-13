"""Mağaza ürün sayfasındaki güncel fiyatı (schema.org Offer) okur, prices.json yazar."""
import json, re, sys, datetime as dt
from playwright.sync_api import sync_playwright

URLS = {
    "Trendyol": "https://www.trendyol.com/milenyum/10-gr-22-ayar-ajda-bilezik-mucevher-p-117435799?merchantId=107131&itemNumber=189105289&boutiqueId=61",
    "Hepsiburada": "https://www.hepsiburada.com/ahlatci-10-gr-22-ayar-3-mm-kibrit-copu-bilezik-p-HBCV000012R16J?magaza=AHLATCI",
    "n11": "https://www.n11.com/urun/ahlatci-10-gr-22-ayar-3-mm-kibrit-copu-bilezik-19291978?magaza=ahlatcikuyumculuk",
    "idefix": "https://www.idefix.com/10-gr-22-ayar-ajda-bilezik-milenyum-mucevher-p-5684269?vendorId=5397",
}

# Diğer üç mağaza bulut sunucularını 403 ile engelliyor; buradan istek atılmaz.
CLOUD = ["idefix"]

def offer_price(blocks):
    for text in blocks:
        m = re.search(r'"@type"\s*:\s*"Offer".{0,600}?"price"\s*:\s*"?([\d.]+)', text, re.S)
        if m and 20000 < float(m.group(1)) < 500000:
            return float(m.group(1))

def read(page, url):
    r = page.goto(url, wait_until="domcontentloaded", timeout=45000)
    page.wait_for_timeout(2500)
    blocks = page.eval_on_selector_all('script[type="application/ld+json"]', "e=>e.map(x=>x.textContent)")
    price = offer_price(blocks)
    if price is None:
        raise RuntimeError(f"HTTP {r.status if r else '?'}, fiyat yok: {page.title()[:60]}")
    return price

def main(out, previous):
    try:
        data = json.load(open(previous))
    except Exception:
        data = {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for name in CLOUD:
            url = URLS[name]
            page = browser.new_page(locale="tr-TR")
            item = data.get(name, {})
            item["url"] = url
            try:
                item["price"] = read(page, url)
                item["time"] = dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")
                item.pop("error", None)
            except Exception as e:
                item["error"] = str(e).splitlines()[0][:150]
            data[name] = item
            print(name, item.get("price"), item.get("error", "OK"), flush=True)
            page.close()
        browser.close()
    json.dump(data, open(out, "w"), ensure_ascii=False, indent=1)

if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
