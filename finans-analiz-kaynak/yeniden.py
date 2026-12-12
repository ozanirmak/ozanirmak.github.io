"""Arşivdeki raporları güncel çıkarım kurallarıyla yeniden okur (karne için geçmiş gözlemleri artırır).
Yalnızca boş kalan alanları doldurur; elle/Gemini ile gelen veriyi ezmez. Token harcamaz."""
import os, sys, time
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from toplayici import pdf_metni, arsiv_yaz
from cikar import cikar
from analiz import oku

R = oku()
aday = [r for r in R if r.get("dosya") and r.get("okundu")]
bas, deg = time.time(), 0
for n, r in enumerate(aday, 1):
    try:
        metin, tablolar, _ = pdf_metni(r["dosya"])
        if not metin:
            continue
        v = cikar(metin, tablolar)
        once = (len(r.get("seviyeler") or {}), len(r.get("hedefler") or []), len(r.get("hisse_seviye") or {}))
        for k in ("seviyeler", "hedefler", "hisse_seviye", "etiketler", "anmalar", "yuzdeler", "dolar_tahmin"):
            if not r.get(k) and v.get(k):
                r[k] = v[k]
        if not r.get("ton") and v.get("ton"):
            r["ton"] = v["ton"]
        deg += once != (len(r.get("seviyeler") or {}), len(r.get("hedefler") or []), len(r.get("hisse_seviye") or {}))
    except Exception as e:
        print(f"  atlandı {r['id']}: {type(e).__name__}", flush=True)
    p = n * 100 // len(aday)
    print(f"[{'#' * (p // 5):20}] %{p:3} {r['kurum'][:24]}", flush=True)
    time.sleep(0.5)
arsiv_yaz(R)
print(f"[yeniden] BİTTİ: {len(aday)} rapor okundu, {deg} raporda yeni seviye/hedef bulundu, {round(time.time() - bas)} sn", flush=True)
