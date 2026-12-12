import httpx, re
c = httpx.Client(timeout=40, follow_redirects=True, headers={"User-Agent": "RasatBot/1.0 (+https://ozanirmak.github.io/finans-analiz/)"})
for u in ["https://www.foreks.com/analizler/piyasa-raporlari/", "https://www.foreks.com/analizler/piyasa-analizleri/", "https://www.foreks.com/analizler/hisse-tahminleri/", "https://www.foreks.com/analizler/piyasa-raporlari/?page=10", "https://www.foreks.com/analizler/piyasa-raporlari/2/"]:
    try:
        r = c.get(u); t = r.text.replace("\\u002F", "/")
        det = re.findall(r'/analiz/detay/[0-9a-f]+/[^"\'\s<\\\\]+', t)
        tar = re.findall(r'-(\d\d-\d\d-\d\d)/', " ".join(det))
        print("URL", u, r.status_code, len(t), "detay", len(set(det)), "tarih", sorted(set(tar))[:3], sorted(set(tar))[-3:])
        print("  api", sorted(set(re.findall(r'["\'](/api/[^"\']+|https://[a-z.]*foreks[^"\']*api[^"\']*)', t)))[:10])
        print("  sayfa", sorted(set(re.findall(r'(?:page|sayfa|pageIndex|skip|offset)["=:]\s*"?\d+', t)))[:10])
        if "tahmin" in u:
            i = t.find("THYAO"); print("  ornek", re.sub(r"<[^>]+>", " ", t[i-300:i+500])[:600] if i>0 else "yok")
    except Exception as e: print("ERR", u, e)
