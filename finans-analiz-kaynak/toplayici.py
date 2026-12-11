"""Finans Analiz toplayicisi.
Kaynak: ForInvest'in yapay zeka/bot erisimine acik yayinladigi analiz akisi (llms-analysis.txt)
ve site haritasi (sitemap-post.xml). Rapor PDF'leri yalnizca bellekte okunur, depoya yazilmaz;
yayina sadece baslik, kurum, tarih, orijinal baglanti ve cikarilan sayisal veriler girer."""
import json, os, re, sys, time, datetime as dt
import httpx
import pymupdf as fitz
sys.path.insert(0, os.path.dirname(__file__))
from cikar import cikar, llm_cikar
GEMINI = os.environ.get("GEMINI_API_KEY", "")

KOK = os.path.join(os.path.dirname(__file__), "..", "finans-analiz", "data")
DOSYA = os.path.join(KOK, "raporlar.json")
META = os.path.join(KOK, "meta.json")
UA = {"User-Agent": "Mozilla/5.0 (compatible; FinansAnalizBot/1.0; +https://ozanirmak.github.io/finans-analiz/)",
      "Accept-Language": "tr-TR,tr"}
MAKS_YENI = int(os.environ.get("MAKS_YENI", "120"))
SAKLA = 4000
c = httpx.Client(headers=UA, follow_redirects=True, timeout=45)
basla = time.time()


def adim(i, n, mesaj):
    yuzde = int(i * 100 / max(n, 1))
    bar = "#" * (yuzde // 5) + "-" * (20 - yuzde // 5)
    print(f"[{bar}] %{yuzde:3d}  {mesaj}", flush=True)


def tur_bul(b):
    lb = b.lower()
    for tur, pat in [("Teknik", r"teknik"), ("Strateji", r"strateji|model portf|yatırım fikir|öneri"),
                     ("Global", r"dünya|uluslararası|yurtdışı|global|abd"),
                     ("Makro", r"ödemeler dengesi|enflasyon|tüfe|ppk|faiz|büyüme|istihdam|anket|bütçe|dış ticaret|sanayi|cari|makro|merkez bankası"),
                     ("Şirket", r"bilanço|sonuç|kar |kâr|çeyrek|\d[çÇ]\d|şirket|hedef fiyat|\b(?!BIST|VIOP|KAP)[A-ZÇĞİÖŞÜ]{5}\b"),
                     ("Günlük Bülten", r"günlük|bülten|sabah|piyasalarda bugün|açılış|kapanış|gün sonu")]:
        if re.search(pat, b if tur == "Şirket" else lb):
            return tur
    return "Diğer"


def ayir(baslik):
    b = baslik.strip()
    if b.startswith("("):
        b = b[1:-1] if b.endswith(")") else b[1:]
    b = re.sub(r"^ANAL[İI]Z\s*-\s*", "", b).strip()
    m = re.search(r"\(([^()]+)\)\s*$", b)
    kurum = m.group(1).strip() if m else "Diğer"
    ad = b[:m.start()].strip() if m else b
    return kurum_norm(kurum), ad


KURUM_ESLE = {"fibayatırım": "Fiba Yatırım", "fiba yatirim": "Fiba Yatırım", "is yatirim": "İş Yatırım",
              "iş yatırım menkul değerler": "İş Yatırım", "garanti bbva yatirim": "Garanti BBVA Yatırım",
              "garanti yatırım": "Garanti BBVA Yatırım", "qnb ınvest": "QNB Invest", "qnb yatırım": "QNB Invest",
              "yapı kredi yatırım menkul değerler": "Yapı Kredi Yatırım", "ak yatirim": "Ak Yatırım",
              "vakıf yatırım menkul değerler": "Vakıf Yatırım", "ncm ınvestment": "NCM Investment"}
_kurum_onbellek = {}


def kurum_norm(k):
    k = re.sub(r"\s+", " ", k).strip(" .-")
    k = re.sub(r"\s*(A\.?Ş\.?|Menkul Değerler A\.Ş\.?)$", "", k, flags=re.I).strip()
    anahtar = k.casefold()
    if anahtar in KURUM_ESLE:
        return KURUM_ESLE[anahtar]
    return _kurum_onbellek.setdefault(anahtar, k)


def akis():
    t = c.get("https://www.foreks.com/llms-analysis.txt").text
    out = []
    for blok in t.split("\n---"):
        bm = re.search(r"^###\s*(.+)$", blok, re.M)
        tm = re.search(r"\*\*Tarih:\*\*\s*([\d-]+ [\d:]+)", blok)
        um = re.search(r"\((https://www\.foreks\.com/haber/detay/[^)]+)\)", blok)
        if bm and tm and um and bm.group(1).upper().startswith("ANAL"):
            out.append({"url": um.group(1), "baslik": bm.group(1).strip(), "t": tm.group(1).replace(" ", "T")})
    return out


def harita():
    try:
        t = c.get("https://www.foreks.com/sitemap-post.xml").text
    except Exception:
        return []
    return [{"url": u, "baslik": None, "t": None} for u in re.findall(r"<loc>([^<]+/FRKS/tr/analiz-[^<]+)</loc>", t)]


def rid(url):
    m = re.search(r"/detay/([0-9a-f]{16,})/", url)
    return m.group(1) if m else url


def detay(item):
    h = c.get(item["url"]).text
    if not item["baslik"]:
        m = re.search(r'<meta property="og:title" content="([^"]+)"', h) or re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S)
        item["baslik"] = re.sub(r"<[^>]+>|\s+\|.*$", "", m.group(1)).strip() if m else ""
    if not item["t"]:
        m = re.search(r'"datePublished"\s*:\s*"([^"]+)"', h)
        item["t"] = m.group(1)[:16] if m else None
        if not item["t"]:
            d = re.search(r"-(\d\d)-(\d\d)-(\d\d)/?$", item["url"])
            item["t"] = f"20{d.group(3)}-{d.group(2)}-{d.group(1)}T09:00" if d else dt.datetime.now().isoformat()[:16]
    h = h.replace("\\u002F", "/").replace("\\/", "/")
    m = re.search(r'href="(https?://[^"]+?\.(?:pdf|xlsx?)(?:\?[^"]*)?)"', h, re.I) or \
        re.search(r'(https://mona-forinvest[^"\s<>\\]+?\.pdf)', h, re.I) or \
        re.search(r'(https://news-files\.foreks\.com/attachment/[^"\s<]+)', h) or \
        re.search(r'<a[^>]+href="(https?://[^"]+)"[^>]*>\s*(?:<[^>]+>\s*)*Raporun tamam', h, re.I)
    return m.group(1).replace("&amp;", "&") if m else None


def pdf_metni(url):
    """Baglantiyi izler; PDF ise metni dondurur (bellekte), degilse sayfadaki ilk PDF'e bir kez bakar."""
    if not url or re.search(r"\.xlsx?($|\?)", url, re.I):
        return "", [], url
    for _ in range(2):
        r = c.get(url)
        if r.status_code != 200 or len(r.content) > 30_000_000:
            return "", [], url
        if r.content[:5] == b"%PDF-":
            with fitz.open(stream=r.content, filetype="pdf") as d:
                metin = "\n".join(d[i].get_text() for i in range(min(len(d), 40)))
                tablolar = []
                for i in range(min(len(d), 12)):
                    try:
                        tablolar += [t.extract() for t in d[i].find_tables().tables]
                    except Exception:
                        pass
                return metin, tablolar, str(r.url)
        m = re.search(r'href="([^"]+?\.pdf[^"]*)"', r.text or "", re.I)
        if not m:
            return "", [], url
        url = str(httpx.URL(str(r.url)).join(m.group(1).replace("&amp;", "&")))
    return "", [], url


ARSIV = os.path.join(KOK, "arsiv")
PENCERE_GUN = 120


def arsiv_oku():
    os.makedirs(ARSIV, exist_ok=True)
    tum = {}
    for f in sorted(os.listdir(ARSIV)):
        if re.fullmatch(r"\d{4}-\d{2}\.json", f):
            for r in json.load(open(os.path.join(ARSIV, f), encoding="utf-8")):
                tum[r["id"]] = r
    if os.path.exists(DOSYA):
        for r in json.load(open(DOSYA, encoding="utf-8")):
            tum.setdefault(r["id"], r)
    return list(tum.values())


def arsiv_yaz(kayitlar):
    aylar = {}
    for r in kayitlar:
        aylar.setdefault((r["t"] or "0000-00")[:7], []).append(r)
    for ay, l in aylar.items():
        l.sort(key=lambda r: r["t"] or "", reverse=True)
        json.dump(l, open(os.path.join(ARSIV, ay + ".json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    json.dump(sorted(aylar, reverse=True), open(os.path.join(ARSIV, "index.json"), "w"), ensure_ascii=False)
    sinir = (dt.date.today() - dt.timedelta(days=PENCERE_GUN)).isoformat()
    son = sorted([r for r in kayitlar if (r["t"] or "") >= sinir], key=lambda r: r["t"] or "", reverse=True)
    json.dump(son, open(DOSYA, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    return son


def ana():
    global GEMINI
    os.makedirs(KOK, exist_ok=True)
    eski = arsiv_oku()
    for r in eski:
        r["kurum"] = kurum_norm(r["kurum"])
    bilinen = {r["id"] for r in eski}
    adim(0, 1, "Kaynak listesi okunuyor (ForInvest analiz akışı + site haritası)")
    adaylar, gor = [], set()
    for it in akis() + harita():
        i = rid(it["url"])
        if i not in bilinen and i not in gor:
            gor.add(i); it["id"] = i; adaylar.append(it)
    adaylar = adaylar[:MAKS_YENI]
    print(f"Yeni rapor: {len(adaylar)} (önceden kayıtlı: {len(bilinen)})", flush=True)
    yeni, hata = [], 0
    for n, it in enumerate(adaylar, 1):
        try:
            dosya = detay(it)
            kurum, ad = ayir(it["baslik"] or "")
            try:
                metin, tablolar, dosya = pdf_metni(dosya)
            except Exception as e:
                print(f"  dosya okunamadı ({type(e).__name__}), yalnızca bağlantı kaydedildi", flush=True)
                metin, tablolar = "", []
            veri = cikar(metin, tablolar) if metin else {"seviyeler": {}, "hedefler": [], "hisse_seviye": {}, "ton": 0.0, "etiketler": []}
            if metin and GEMINI:
                try:
                    ek = llm_cikar(metin, GEMINI)
                    if ek:
                        veri["ozet"] = ek["ozet"]
                        if not veri["hedefler"]:
                            veri["hedefler"] = ek["hedefler"]
                        for k, d in ek["seviyeler"].items():
                            veri["seviyeler"].setdefault(k, d)
                except Exception as e:
                    if "KotaBitti" in type(e).__name__: GEMINI = None
                    print(f"  yapay zeka adımı atlandı: {type(e).__name__} {str(e)[:300]}", flush=True)
            yeni.append({"id": it["id"], "t": it["t"], "kurum": kurum, "baslik": ad, "tur": tur_bul(ad),
                         "url": it["url"], "dosya": dosya, "okundu": bool(metin), **veri})
            adim(n, len(adaylar), f"{kurum[:28]:28} | {ad[:50]}")
        except Exception as e:
            hata += 1
            adim(n, len(adaylar), f"HATA {it['url'][-60:]}: {e}")
        time.sleep(0.6)
    # Gemini anahtari varsa: daha once ozetsiz islenmis raporlari geriye donuk tamamla
    geri = int(os.environ.get("LLM_GERI", "15"))
    if GEMINI and geri:
        aday = [r for r in eski if r.get("okundu") and r.get("dosya") and not r.get("ozet") and r.get("ozet_deneme", 0) < 3]
        aday.sort(key=lambda r: r.get("t") or "", reverse=True)
        aday = aday[:geri]
        ok = 0
        butce = time.time() + int(os.environ.get("LLM_SURE_SN", "420"))
        for n, r in enumerate(aday, 1):
            if time.time() > butce:
                print(f"Gemini süre bütçesi doldu; kalan {len(aday) - n + 1} rapor sonraki çalışmaya kaldı", flush=True)
                break
            try:
                metin, _, _ = pdf_metni(r["dosya"])
                ek = llm_cikar(metin, GEMINI) if metin else {}
                r["ozet"] = (ek or {}).get("ozet", "")
                if not r["ozet"]: r["ozet_deneme"] = r.get("ozet_deneme", 0) + 1
                if ek:
                    if not r.get("hedefler"):
                        r["hedefler"] = ek["hedefler"]
                    for k, d in ek["seviyeler"].items():
                        r.setdefault("seviyeler", {}).setdefault(k, d)
                    ok += 1
            except Exception as e:
                if "KotaBitti" in type(e).__name__:
                    print("Gemini: tüm modellerin günlük kotası doldu, kalanlar yarın tamamlanır", flush=True)
                    break
                print(f"  yapay zeka (geriye dönük) atlandı: {type(e).__name__} {str(e)[:300]}", flush=True)
            adim(n, len(aday), f"Gemini özet (geriye dönük) {r['kurum'][:24]}")
            time.sleep(4)
        print(f"Gemini: {ok}/{len(aday)} eski rapora özet eklendi", flush=True)
    tum = arsiv_yaz(yeni + eski)
    json.dump({"guncelleme": dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).isoformat(timespec="minutes"),
               "toplam": len(tum), "son_eklenen": len(yeni), "hata": hata,
               "sure_sn": round(time.time() - basla, 1)}, open(META, "w", encoding="utf-8"), ensure_ascii=False)
    print(f"BİTTİ: {len(yeni)} yeni rapor eklendi, {hata} hata, toplam {len(tum)} kayıt, "
          f"{round(time.time() - basla)} sn.", flush=True)


if __name__ == "__main__":
    ana()
