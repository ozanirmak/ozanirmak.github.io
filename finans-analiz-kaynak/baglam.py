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
ULKE = {"CHN": "Çin", "POL": "Polonya", "TUR": "Türkiye", "IND": "Hindistan", "RUS": "Rusya", "USA": "ABD", "DEU": "Almanya",
        "ITA": "İtalya", "FRA": "Fransa", "CHE": "İsviçre", "JPN": "Japonya", "CZE": "Çekya", "HUN": "Macaristan",
        "QAT": "Katar", "SGP": "Singapur", "KAZ": "Kazakistan", "UZB": "Özbekistan", "THA": "Tayland", "IRQ": "Irak",
        "SAU": "Suudi Arabistan", "GBR": "İngiltere", "NLD": "Hollanda", "PHL": "Filipinler", "EGY": "Mısır", "BRA": "Brezilya",
        "AZE": "Azerbaycan", "SRB": "Sırbistan", "GHA": "Gana", "KGZ": "Kırgızistan", "MNG": "Moğolistan"}
# Yahoo cogu BIST sektor endeksini vermiyor; sektor, buyuk hisselerinin esit agirlikli ortalamasiyla izlenir.
SEKTOR = {"Banka": ["AKBNK", "GARAN", "ISCTR", "YKBNK", "HALKB", "VAKBN"], "Holding": ["KCHOL", "SAHOL", "DOHOL", "AGHOL", "TKFEN"],
          "Ulaştırma": ["THYAO", "PGSUS", "TAVHL", "CLEBI"], "Gıda-içecek": ["ULKER", "CCOLA", "AEFES", "TATGD"],
          "Perakende": ["BIMAS", "MGROS", "SOKM", "MAVI"], "Enerji": ["ENJSA", "AKSEN", "ZOREN", "ODAS"],
          "Petrokimya": ["TUPRS", "PETKM", "SASA", "AKSA", "GUBRF"], "Metal": ["EREGL", "KRDMD"],
          "Otomotiv": ["FROTO", "TOASO", "DOAS", "TTRAK", "OTKAR"], "İletişim": ["TCELL", "TTKOM"], "Savunma": ["ASELS", "OTKAR"],
          "İnşaat-çimento": ["ENKAI", "CIMSA", "OYAKC"], "GYO": ["EKGYO", "ISGYO", "TRGYO"], "Sigorta": ["ANSGR", "AKGRT", "TURSG", "AGESA"],
          "Cam": ["SISE"], "Madencilik": ["KOZAL", "TRALT", "KOZAA"]}


def sektorler():
    out = []
    for ad, kodlar in SEKTOR.items():
        ozetler = []
        for k in kodlar:
            try:
                sr = yahoo(k + ".IS", "1y")
                if len(sr) > 30:
                    ozetler.append(ozet(sr, 0))
            except Exception:
                pass
            time.sleep(0.1)
        if not ozetler:
            continue
        ort = lambda a: round(sum(o[a] for o in ozetler if o[a] is not None) / max(1, sum(o[a] is not None for o in ozetler)), 2) \
            if any(o[a] is not None for o in ozetler) else None
        out.append({"ad": ad, "hisseler": kodlar, "g1": ort("g1"), "h1": ort("h1"), "a1": ort("a1"), "yb": ort("yb")})
    return out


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
    """gun: islem gunu sayisi (1, 5, 21, 250) -> takvim gunune cevrilip tarihe gore aranir (seyrek seriler icin)."""
    if len(seri) < 2:
        return None
    if gun == 1:
        return round((seri[-1][1] / seri[-2][1] - 1) * 100, 2)
    takvim = {5: 7, 21: 30, 250: 365}.get(gun, gun)
    son = dt.date.fromisoformat(seri[-1][0][:10])
    hedef = (son - dt.timedelta(days=takvim)).isoformat()
    onceki = [x for x in seri if x[0][:10] <= hedef]
    if not onceki or (son - dt.date.fromisoformat(onceki[-1][0][:10])).days > takvim + 10:
        return None
    return round((seri[-1][1] / onceki[-1][1] - 1) * 100, 2)


def ytd(seri):
    yil = seri[-1][0][:4]
    onceki = [x for x in seri if x[0][:4] < yil]
    return round((seri[-1][1] / onceki[-1][1] - 1) * 100, 2) if onceki else None


def ozet(seri, n=180):
    return {"deger": seri[-1][1], "tarih": seri[-1][0], "g1": getiri(seri, 1), "h1": getiri(seri, 5), "a1": getiri(seri, 21),
            "yb": ytd(seri), "seri": seri[-n:] if n else []}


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


def imf_altin():
    """IMF IRFCL: resmi rezervlerdeki altin hacmi (ince troy ons), aylik."""
    bas = f"{dt.date.today().year - 2}-01"
    u = (f"https://api.imf.org/external/sdmx/2.1/data/IMF.STA,IRFCL/{'+'.join(ULKE)}.IRFCLDT1_IRFCL56V_FTO..M"
         f"?startPeriod={bas}&dimensionAtObservation=TIME_PERIOD")
    j = c.get(u, headers={"Accept": "application/json"}, timeout=90).json()
    st_ = j.get("structure") or j["data"]["structure"] if "data" in j else j["structure"]
    seri_boyut = st_["dimensions"]["series"]
    zaman = [v["id"] for v in st_["dimensions"]["observation"][0]["values"]]
    ds = (j.get("dataSets") or j["data"]["dataSets"])[0]
    ulke_i = next(i for i, d in enumerate(seri_boyut) if d["id"] == "COUNTRY")
    out = {}
    for anahtar, ser in ds["series"].items():
        kod = seri_boyut[ulke_i]["values"][int(anahtar.split(":")[ulke_i])]["id"]
        obs = sorted((zaman[int(k)], float(v[0])) for k, v in ser["observations"].items() if v and v[0] not in (None, ""))
        if obs and (kod not in out or len(obs) > len(out[kod])):
            out[kod] = obs
    return out


def bis(akis, anahtar):
    """BIS SDMX API (guncel); olmazsa DBnomics yedegi."""
    try:
        t = c.get(f"https://stats.bis.org/api/v2/data/dataflow/BIS/{akis}/1.0/{anahtar}",
                  params={"startPeriod": f"{dt.date.today().year - 5}-01", "format": "csv"}).text
        rows = list(csv.DictReader(io.StringIO(t)))
        out = sorted([r["TIME_PERIOD"][:7], float(r["OBS_VALUE"])] for r in rows if r.get("OBS_VALUE") not in (None, "", "NaN"))
        if out:
            return out
    except Exception as e:
        log(f"BIS doğrudan alınamadı ({akis}): {type(e).__name__}")
    return dbnomics([anahtar], f"BIS/{akis}").get(anahtar, [])


def pka():
    """TCMB Piyasa Katilimcilari Anketi raporu (PDF): kur, politika faizi ve enflasyon beklentileri."""
    import re as _re
    sayfa = c.get("https://www.tcmb.gov.tr/wps/wcm/connect/TR/TCMB+TR/Main+Menu/Istatistikler/Egilim+Anketleri/Piyasa+Katilimcilari+Anketi/").text
    m = _re.search(r'href="([^"]*PKA_Rapor\.pdf[^"]*)"', sayfa)
    if not m:
        raise RuntimeError("PKA raporu bağlantısı yok")
    import pymupdf
    url = "https://www.tcmb.gov.tr" + m.group(1).replace("&amp;", "&")
    d = pymupdf.open(stream=c.get(url).content, filetype="pdf")
    metin = _re.sub(r"\s+", " ", " ".join(p.get_text() for p in d))
    sayi_ = lambda x: float(x.replace(".", "").replace(",", ".")) if _re.search(r",", x) else float(x)
    cumleler = _re.split(r"(?<=[.])\s+(?=[A-ZÇĞİÖŞÜ0-9])", metin)
    out = {"kur": [], "faiz": [], "enflasyon": [], "kaynak": "TCMB Piyasa Katılımcıları Anketi", "url": url}
    donem = _re.search(r"(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık)\s+(20\d\d)", metin)
    out["donem"] = donem.group(0) if donem else None
    out["buyume"] = []
    for cu in cumleler:
        lc = cu.lower()
        if "beklenti" not in lc or lc.startswith("grafik") or len(cu) > 400:
            continue
        uf = _re.search(r"cari yıl sonu|(\d{1,2})\s*ay\s*sonrası|(20\d\d)\s*yılı", lc)
        ikili = _re.search(r"(\d{1,3},\d{1,2})\s?(?:TL)?\s*iken[^0-9]{0,80}?(\d{1,3},\d{1,2})", cu)
        tek = _re.search(r"yüzde\s*(\d{1,3},\d{1,2})", cu)
        if uf:
            ufuk = "yıl sonu" if uf.group(0).startswith("cari") else f"{uf.group(1)} ay sonra" if uf.group(1) else uf.group(2)
        else:
            ufuk = "bu ay"
        if ("döviz kuru" in lc or "dolar" in lc) and ikili:
            out["kur"].append({"ufuk": ufuk, "onceki": sayi_(ikili.group(1)), "simdi": sayi_(ikili.group(2))})
        elif "politika faiz" in lc and (ikili or tek):
            out["faiz"].append({"ufuk": ufuk, "onceki": sayi_(ikili.group(1)) if ikili else None, "simdi": sayi_(ikili.group(2) if ikili else tek.group(1))})
        elif ("tüfe" in lc or "enflasyon" in lc) and ikili:
            out["enflasyon"].append({"ufuk": ufuk, "onceki": sayi_(ikili.group(1)), "simdi": sayi_(ikili.group(2))})
        elif "büyüme" in lc and ikili:
            out["buyume"].append({"ufuk": ufuk, "onceki": sayi_(ikili.group(1)), "simdi": sayi_(ikili.group(2))})
    yol = _re.search(r"Repo Gecelik Faiz Oranı \(Cari Ay Sonu\)\s*((?:\d{1,2},\d\s*){3,8})", metin)
    if yol:
        out["faiz_patikasi"] = [sayi_(x) for x in yol.group(1).split()]
    for k in ("kur", "faiz", "enflasyon", "buyume"):
        tekil = {}
        for x in out[k]:
            tekil.setdefault(x["ufuk"], x)
        out[k] = list(tekil.values())[:4]
    log(f"PKA {out['donem']}: kur {out['kur']}, faiz {out['faiz']} patika {out.get('faiz_patikasi')}, enflasyon {out['enflasyon']}, büyüme {out['buyume']}")
    return out


def faiz_getirisi(pf_aylik):
    """Politika faiziyle (aylik ortalama, brut) yilbasindan bugune gunluk bilesik getiri."""
    if not pf_aylik:
        return None
    oran = dict(pf_aylik)
    bugun = dt.date.today()
    g, top = dt.date(bugun.year, 1, 1), 1.0
    son = pf_aylik[-1][1]
    while g < bugun:
        r = oran.get(g.strftime("%Y-%m"), son)
        top *= 1 + r / 100 / 365
        g += dt.timedelta(days=1)
    return round((top - 1) * 100, 2)


def merkez_bankalari():
    veri = imf_altin()
    satir = []
    for k, ad in ULKE.items():
        s = veri.get(k) or []
        if len(s) < 13:
            continue
        ton = lambda v: round(v / 1e6 * TON, 1)
        if ton(s[-1][1]) > 9000 or abs(ton(s[-1][1]) - ton(s[-13][1])) > 400:
            log(f"merkez bankaları: {ad} birim tutarsız, atlandı")
            continue
        son = s[-1]
        yil, ay = son[0].split("-M") if "-M" in son[0] else son[0].split("-")
        hedef = f"{int(yil) - 1}-{ay}"
        bir_yil = next((x for x in reversed(s) if x[0].replace("-M", "-") <= hedef), s[0])
        satir.append({"ulke": ad, "kod": k, "donem": son[0].replace("-M", "-"), "ton": ton(son[1]), "degisim_1a": round(ton(son[1]) - ton(s[-2][1]), 1),
                      "degisim_12a": round(ton(son[1]) - ton(bir_yil[1]), 1),
                      "seri": [[p.replace("-M", "-"), ton(v)] for p, v in s[-24:]]})
    satir.sort(key=lambda x: -x["degisim_12a"])
    log(f"merkez bankaları: {len(satir)} ülke, son dönemler: {sorted({x['donem'] for x in satir})[-3:]}")
    return {"ulkeler": satir, "toplam_12a": round(sum(x["degisim_12a"] for x in satir), 1),
            "kaynak": "IMF, uluslararası rezerv şablonu (IRFCL)"}


def karsilastirma():
    ons, kur, gum, bist = dict(yahoo("GC=F", "2y")), dict(yahoo("TRY=X", "2y")), dict(yahoo("SI=F", "2y")), dict(yahoo("XU100.IS", "2y"))
    gram = {d: ons[d] * kur[d] / TON for d in ons if d in kur}
    sira = lambda m: sorted(m.items())
    out = []
    for ad, m in [("Gram altın", gram), ("Ons altın ($)", ons), ("Gümüş ($)", gum), ("Dolar/TL", kur), ("BIST 100", bist)]:
        sr = [[d, v] for d, v in sira(m)]
        out.append({"ad": ad, "yb": ytd(sr), "a1": getiri(sr, 21), "y1": getiri(sr, 250)})
    try:
        pf = bis("WS_CBPOL", "M.TR")
        out.append({"ad": "TL faiz (brüt)", "yb": faiz_getirisi(pf), "a1": round(pf[-1][1] / 12, 2) if pf else None, "y1": pf[-1][1] if pf else None,
                    "not": "Politika faiziyle günlük bileşik, vergi öncesi"})
    except Exception as e:
        log(f"faiz getirisi hesaplanamadı: {e}")
    return out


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
        ("altin", "karsilastirma", karsilastirma),
        ("altin", "altin_gumus", lambda: (lambda a, g: ozet([[d, round(a[d] / g[d], 2)] for d in sorted(a) if d in g]))(
            dict(yahoo("GC=F", "2y")), dict(yahoo("SI=F", "2y")))),
        ("altin", "reel_faiz", lambda: ozet(fred("DFII10")[-500:], 250) | {"kaynak": "FRED DFII10"}),
        ("altin", "dolar_endeksi", lambda: ozet(yahoo("DX-Y.NYB", "2y"))),
        ("borsa", "vix", lambda: ozet(yahoo("^VIX", "1y"))),
        ("borsa", "sektorler", sektorler),
        ("borsa", "usd_bist", lambda: (lambda b, u: ozet([[d, round(b[d] / u[d], 2)] for d in sorted(b) if d in u], 250))(
            dict(yahoo("XU100.IS", "2y")), dict(yahoo("TRY=X", "2y")))),
        ("doviz", "kurlar", lambda: (lambda u, e, g: {"USDTRY": ozet(u), "EURTRY": ozet(e), "GBPTRY": ozet(g),
                                                     "SEPET": ozet([[d, round((dict(u)[d] + dict(e)[d]) / 2, 4)] for d, _ in u if d in dict(e)])})(
            yahoo("TRY=X", "2y"), yahoo("EURTRY=X", "2y"), yahoo("GBPTRY=X", "2y"))),
        ("doviz", "pka", pka),
        ("faiz", "abd", lambda: {"politika_faizi": bis("WS_CBPOL", "M.US")[-60:], "enflasyon": bis("WS_LONG_CPI", "M.US.771")[-60:],
                                 "tahvil10": ozet(fred("DGS10")[-1300:], 1250), "tahvil2": ozet(fred("DGS2")[-1300:], 1250),
                                 "reel10": ozet(fred("DFII10")[-1300:], 1250),
                                 "kaynak": "BIS (politika faizi, TÜFE), FRED (tahvil faizleri)"}),
        ("doviz", "makro", lambda: {"politika_faizi": bis("WS_CBPOL", "M.TR")[-60:], "enflasyon": bis("WS_LONG_CPI", "M.TR.771")[-60:],
                                    "kaynak": "BIS (Uluslararası Ödemeler Bankası)"}),
    ]
    tamam = 0
    for i, (bolum, ad, f) in enumerate(adimlar, 1):
        t0 = time.time()
        try:
            v.setdefault(bolum, {})[ad] = f()
            tamam += 1
            log(f"[{'#' * (i * 20 // len(adimlar)):20}] %{i * 100 // len(adimlar)} {bolum}/{ad} tamam ({time.time() - t0:.1f} sn)")
        except Exception as e:
            log(f"[{'#' * (i * 20 // len(adimlar)):20}] %{i * 100 // len(adimlar)} {bolum}/{ad} alınamadı: {type(e).__name__} {str(e)[:120]}")
    v["guncelleme"] = dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).isoformat(timespec="minutes")
    json.dump(v, open(YOL, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    log(f"BİTTİ: {tamam}/{len(adimlar)} kaynak, {round(time.time() - bas)} sn")


if __name__ == "__main__":
    ana()
