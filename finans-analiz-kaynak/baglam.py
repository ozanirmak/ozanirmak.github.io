"""Piyasa baglam verileri (rapor disi, ucretsiz ve acik kaynaklar):
- Merkez bankalarinin altin rezervleri (IMF IFS, DBnomics uzerinden)
- SPDR Gold Shares (GLD) altin tutari
- Altin/gumus orani, dolar endeksi, VIX (Yahoo)
- ABD 10 yil reel faiz (FRED)
- BIST sektor endeksleri, dolar bazli BIST 100 (Yahoo)
- Kurlar, sepet; TCMB politika faizi ve TUFE (IMF IFS, DBnomics)
Her kaynak bagimsizdir; biri calismazsa digerleri yazilir."""
import csv, io, json, os, time, datetime as dt
import httpx

KOK = os.path.join(os.path.dirname(__file__), "..", "finans-analiz", "data")
YOL = os.path.join(KOK, "baglam.json")
c = httpx.Client(headers={"User-Agent": "Mozilla/5.0 (compatible; RasatBot/1.0)"}, timeout=40, follow_redirects=True)
TON = 31.1035  # milyon ons -> ton
ULKE = {"CN": "Çin", "PL": "Polonya", "TR": "Türkiye", "IN": "Hindistan", "RU": "Rusya", "US": "ABD", "DE": "Almanya",
        "IT": "İtalya", "FR": "Fransa", "CH": "İsviçre", "JP": "Japonya", "CZ": "Çekya", "HU": "Macaristan",
        "QA": "Katar", "SG": "Singapur", "KZ": "Kazakistan", "UZ": "Özbekistan", "TH": "Tayland", "IQ": "Irak",
        "SA": "Suudi Arabistan", "GB": "İngiltere", "NL": "Hollanda", "PH": "Filipinler", "EG": "Mısır", "BR": "Brezilya"}
SEKTOR = {"XBANK": "Banka", "XUSIN": "Sanayi", "XHOLD": "Holding", "XULAS": "Ulaştırma", "XGIDA": "Gıda",
          "XELKT": "Elektrik", "XKMYA": "Kimya", "XMANA": "Metal ana", "XILTM": "İletişim", "XINSA": "İnşaat",
          "XTRZM": "Turizm", "XBLSM": "Bilişim", "XGMYO": "GYO", "XSGRT": "Sigorta", "XTCRT": "Ticaret", "XU030": "BIST 30"}


def log(m):
    print("[bağlam] " + m, flush=True)


def yahoo(sembol, aralik="1y"):
    j = c.get(f"https://query1.finance.yahoo.com/v8/finance/chart/{sembol}?range={aralik}&interval=1d").json()
    r = j["chart"]["result"][0]
    out = []
    for ts, cl in zip(r.get("timestamp") or [], r["indicators"]["quote"][0]["close"]):
        if cl is not None:
            out.append([dt.datetime.fromtimestamp(ts + 3 * 3600, dt.timezone.utc).date().isoformat(), round(cl, 4)])
    return out


def getiri(seri, gun):
    if len(seri) <= gun:
        return None
    return round((seri[-1][1] / seri[-1 - gun][1] - 1) * 100, 2)


def ytd(seri):
    yil = seri[-1][0][:4]
    onceki = [x for x in seri if x[0][:4] < yil]
    return round((seri[-1][1] / onceki[-1][1] - 1) * 100, 2) if onceki else None


def ozet(seri, n=180):
    return {"deger": seri[-1][1], "tarih": seri[-1][0], "g1": getiri(seri, 1), "h1": getiri(seri, 5), "a1": getiri(seri, 21),
            "yb": ytd(seri), "seri": seri[-n:]}


def fred(kod):
    t = c.get(f"https://fred.stlouisfed.org/graph/fredgraph.csv?id={kod}").text
    out = []
    for row in list(csv.reader(io.StringIO(t)))[1:]:
        try:
            out.append([row[0], float(row[1])])
        except (ValueError, IndexError):
            pass
    return out


def dbnomics(seri_kodlari, kaynak="IMF/IFS"):
    """DBnomics serileri; sozluk {seri_kodu: [[YYYY-MM, deger], ...]}"""
    out = {}
    j = c.get("https://api.db.nomics.world/v22/series", params={"series_ids": ",".join(f"{kaynak}/{k}" for k in seri_kodlari),
                                                              "observations": "1", "format": "json", "limit": 1000}).json()
    for d in j.get("series", {}).get("docs", []):
        per, val = d.get("period", []), d.get("value", [])
        out[d["series_code"]] = [[p, v] for p, v in zip(per, val) if isinstance(v, (int, float))]
    return out


def merkez_bankalari():
    kodlar = [f"M.{k}.RAFAGOLDV_OZT" for k in ULKE]
    veri = dbnomics(kodlar)
    satir = []
    for k, ad in ULKE.items():
        s = veri.get(f"M.{k}.RAFAGOLDV_OZT") or []
        if len(s) < 13:
            continue
        son = s[-1]
        def ton(v):
            return round(v * TON, 1)
        bir_yil = next((x for x in reversed(s) if x[0] <= f"{int(son[0][:4]) - 1}{son[0][4:]}"), s[0])
        satir.append({"ulke": ad, "kod": k, "donem": son[0], "ton": ton(son[1]), "degisim_1a": round(ton(son[1]) - ton(s[-2][1]), 1),
                      "degisim_12a": round(ton(son[1]) - ton(bir_yil[1]), 1),
                      "seri": [[p, ton(v)] for p, v in s[-24:]]})
    satir.sort(key=lambda x: -x["degisim_12a"])
    log(f"merkez bankaları: {len(satir)} ülke, son dönemler: {sorted({x['donem'] for x in satir})[-3:]}")
    return {"ulkeler": satir, "toplam_12a": round(sum(x["degisim_12a"] for x in satir), 1),
            "kaynak": "IMF Uluslararası Finansal İstatistikler (DBnomics)"}


def gld():
    t = c.get("https://www.spdrgoldshares.com/assets/dynamic/GLD/GLD_US_archive_EN.csv").text.replace("\r\n", "\n").replace("\r", "\n")
    rows = list(csv.reader(io.StringIO(t, newline="")))
    bas = next(i for i, r in enumerate(rows) if r and r[0].strip().lower() == "date")
    h = [x.strip().lower() for x in rows[bas]]
    ti = next(i for i, x in enumerate(h) if "tonnes" in x)
    out = []
    for r in rows[bas + 1:]:
        try:
            d = dt.datetime.strptime(r[0].strip(), "%d-%b-%Y").date().isoformat()
            out.append([d, float(r[ti].replace(",", ""))])
        except (ValueError, IndexError):
            pass
    out.sort()
    return {"ton": out[-1][1], "tarih": out[-1][0], "degisim_30g": round(out[-1][1] - out[-22][1], 1) if len(out) > 22 else None,
            "degisim_yb": round(out[-1][1] - [x for x in out if x[0][:4] < out[-1][0][:4]][-1][1], 1), "seri": out[-250:],
            "kaynak": "SPDR Gold Shares (GLD)"}


def ana():
    bas = time.time()
    v = json.load(open(YOL, encoding="utf-8")) if os.path.exists(YOL) else {}
    v.setdefault("altin", {}); v.setdefault("borsa", {}); v.setdefault("doviz", {})
    adimlar = [
        ("altin", "merkez_bankalari", merkez_bankalari),
        ("altin", "etf", gld),
        ("altin", "altin_gumus", lambda: (lambda a, g: ozet([[d, round(a[d] / g[d], 2)] for d in sorted(a) if d in g]))(
            dict(yahoo("GC=F", "2y")), dict(yahoo("SI=F", "2y")))),
        ("altin", "reel_faiz", lambda: ozet(fred("DFII10")[-500:], 250) | {"kaynak": "FRED DFII10"}),
        ("altin", "dolar_endeksi", lambda: ozet(yahoo("DX-Y.NYB", "2y"))),
        ("borsa", "vix", lambda: ozet(yahoo("^VIX", "1y"))),
        ("borsa", "sektorler", lambda: [{"kod": k, "ad": ad, **{x: y for x, y in ozet(yahoo(k + ".IS", "1y"), 60).items() if x != "seri"}}
                                        for k, ad in SEKTOR.items()]),
        ("borsa", "usd_bist", lambda: (lambda b, u: ozet([[d, round(b[d] / u[d], 2)] for d in sorted(b) if d in u], 250))(
            dict(yahoo("XU100.IS", "2y")), dict(yahoo("TRY=X", "2y")))),
        ("doviz", "kurlar", lambda: (lambda u, e, g: {"USDTRY": ozet(u), "EURTRY": ozet(e), "GBPTRY": ozet(g),
                                                     "SEPET": ozet([[d, round((dict(u)[d] + dict(e)[d]) / 2, 4)] for d, _ in u if d in dict(e)])})(
            yahoo("TRY=X", "2y"), yahoo("EURTRY=X", "2y"), yahoo("GBPTRY=X", "2y"))),
        ("doviz", "makro", lambda: {"politika_faizi": dbnomics(["M.TR"], "BIS/WS_CBPOL").get("M.TR", [])[-24:],
                                    "enflasyon": dbnomics(["M.TR.771"], "BIS/WS_LONG_CPI").get("M.TR.771", [])[-24:],
                                    "kaynak": "BIS (DBnomics)"}),
    ]
    tamam = 0
    for i, (bolum, ad, f) in enumerate(adimlar, 1):
        t0 = time.time()
        try:
            v[bolum][ad] = f()
            tamam += 1
            log(f"[{'#' * (i * 20 // len(adimlar)):20}] %{i * 100 // len(adimlar)} {bolum}/{ad} tamam ({time.time() - t0:.1f} sn)")
        except Exception as e:
            log(f"[{'#' * (i * 20 // len(adimlar)):20}] %{i * 100 // len(adimlar)} {bolum}/{ad} alınamadı: {type(e).__name__} {str(e)[:120]}")
    v["guncelleme"] = dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).isoformat(timespec="minutes")
    json.dump(v, open(YOL, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    log(f"BİTTİ: {tamam}/{len(adimlar)} kaynak, {round(time.time() - bas)} sn")


if __name__ == "__main__":
    ana()
