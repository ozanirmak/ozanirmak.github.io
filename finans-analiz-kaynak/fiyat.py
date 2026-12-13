"""Gun sonu fiyatlari: BIST 100, ons altin, USD/TRY (OHLC) ve raporlarda gecen hisseler (kapanis)."""
import json, re, os, time, datetime as dt
import httpx

KOK = os.path.join(os.path.dirname(__file__), "..", "finans-analiz", "data")
DOSYA = os.path.join(KOK, "fiyatlar.json")
ANA = {"XU100": "XU100.IS", "XAUUSD": "GC=F", "USDTRY": "TRY=X", "EURUSD": "EURUSD=X", "BRENT": "BZ=F"}
c = httpx.Client(headers={"User-Agent": "Mozilla/5.0"}, timeout=30, follow_redirects=True)


def cek(sembol, aralik):
    j = c.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{sembol}?range={aralik}&interval=1d").json()
    r = j["chart"]["result"][0]
    q = r["indicators"]["quote"][0]
    out = []
    for i, ts in enumerate(r.get("timestamp") or []):
        cl = q["close"][i]
        if cl is None:
            continue
        g = dt.datetime.fromtimestamp(ts + 3 * 3600, dt.timezone.utc).date().isoformat()
        out.append([g, round(q["open"][i] or cl, 4), round(q["high"][i] or cl, 4), round(q["low"][i] or cl, 4), round(cl, 4)])
    return out


def birlestir(eski, yeni):
    m = {r[0]: r for r in eski}
    m.update({r[0]: r for r in yeni})
    return [m[k] for k in sorted(m)][-800:]


def ana():
    bas = time.time()
    v = json.load(open(DOSYA, encoding="utf-8")) if os.path.exists(DOSYA) else {}
    v.setdefault("hisse", {})
    for k, s in ANA.items():
        try:
            v[k] = birlestir(v.get(k, []), cek(s, "2y" if len(v.get(k, [])) < 300 else "1mo"))
            print(f"[fiyat] {k}: {len(v[k])} gün, son {v[k][-1]}", flush=True)
        except Exception as e:
            print(f"[fiyat] {k} alınamadı: {e}", flush=True)
    raporlar = json.load(open(os.path.join(KOK, "raporlar.json"), encoding="utf-8"))
    kodlar = sorted({h["hisse"] for r in raporlar for h in r.get("hedefler") or []} |
                    {k for r in raporlar for k in (r.get("hisse_seviye") or {})} |
                    {(r.get("odak") or {}).get("varlik") for r in raporlar
                     if re.fullmatch(r"[A-Z]{4,6}", (r.get("odak") or {}).get("varlik") or "") and (r.get("odak") or {}).get("varlik") not in ANA})
    hata = 0
    for n, k in enumerate(kodlar[:400], 1):
        try:
            eski = v["hisse"].get(k, [])
            yeni = [[g, cl] for g, o, h, l, cl in cek(k + ".IS", "1y" if len(eski) < 150 else "1mo")]
            v["hisse"][k] = birlestir(eski, yeni)[-300:]
        except Exception:
            hata += 1
        if n % 25 == 0:
            print(f"[fiyat] hisseler %{n * 100 // len(kodlar)} ({n}/{len(kodlar)})", flush=True)
        time.sleep(0.15)
    v["guncelleme"] = dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).isoformat(timespec="minutes")
    json.dump(v, open(DOSYA, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"[fiyat] BİTTİ: {len(kodlar)} hisse ({hata} bulunamadı), {round(time.time() - bas)} sn", flush=True)


if __name__ == "__main__" and "--gecmis" not in os.sys.argv:
    ana()


def gecmis_fiyat():
    """Karne için uzun geçmiş: 3 ana varlık 5 yıl OHLC, geçmiş raporlarda geçen hisseler 5 yıl kapanış -> data/gecmis/fiyat.json"""
    G = os.path.join(KOK, "gecmis")
    if not os.path.isdir(G):
        return
    yol = os.path.join(G, "fiyat.json")
    v = json.load(open(yol, encoding="utf-8")) if os.path.exists(yol) else {"hisse": {}}
    for k in ("XU100", "XAUUSD", "USDTRY"):
        try:
            v[k] = cek(ANA[k], "5y" if len(v.get(k, [])) < 900 else "3mo") if len(v.get(k, [])) < 900 else \
                [r for r in {x[0]: x for x in v[k] + cek(ANA[k], "3mo")}.values()]
            v[k].sort()
        except Exception as e:
            print(f"[fiyat-geçmiş] {k}: {e}", flush=True)
    kodlar = set()
    for kok_, _, dosyalar in os.walk(G):
        for f in dosyalar:
            if re.fullmatch(r"\d{4}-\d\d\.json", f):
                for r in json.load(open(os.path.join(kok_, f), encoding="utf-8")):
                    kodlar |= set(r.get("hisse_seviye") or {}) | {h["hisse"] for h in r.get("hedefler") or []}
    for n, k in enumerate(sorted(kodlar - set(v["hisse"])), 1):
        try:
            v["hisse"][k] = [[g, cl] for g, o, h, l, cl in cek(k + ".IS", "5y")]
        except Exception:
            v["hisse"][k] = []
        time.sleep(0.15)
    json.dump(v, open(yol, "w", encoding="utf-8"), separators=(",", ":"))
    print(f"[fiyat-geçmiş] {len(v['hisse'])} hisse, XU100 {len(v.get('XU100', []))} gün", flush=True)


if __name__ == "__main__" and "--gecmis" in os.sys.argv:
    gecmis_fiyat()
