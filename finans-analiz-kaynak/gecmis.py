"""Geçmiş rapor arşivi: kurumların kendi sitelerindeki eski günlük raporları indirir, güncel kurallarla okur.
Karne bu raporları gerçekleşen fiyatlarla karşılaştırarak kurumun yıllara yayılan isabetini ölçer.

Kurallar: her sitenin robots.txt'sine uyulur, saniyede en fazla 1 istek, yalnızca herkese açık PDF'ler.
Kaldığı yerden devam eder (data/gecmis/durum.json). Hem GitHub Actions'ta hem PC'de çalışır:
    python gecmis.py [--sure 2400] [--kaynak isyatirim_pb]
Çıktı: finans-analiz/data/gecmis/YYYY-MM.json (site arayüzü bunları yüklemez; yalnızca karne kullanır)."""
import argparse, json, os, re, sys, time, datetime as dt, urllib.robotparser as rp
import httpx, fitz
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cikar import cikar

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "finans-analiz", "data", "gecmis")
DURUM = os.path.join(KOK, "durum.json")
UA = "Mozilla/5.0 (compatible; RasatArsiv/1.0; +https://ozanirmak.github.io/finans-analiz/)"
c = httpx.Client(headers={"User-Agent": UA}, follow_redirects=True, timeout=60)
_robot = {}


def izinli(url):
    kok = re.match(r"https?://[^/]+", url).group(0)
    if kok not in _robot:
        r = rp.RobotFileParser(); r.set_url(kok + "/robots.txt")
        try:
            r.parse(c.get(kok + "/robots.txt").text.splitlines())
        except Exception:
            r.parse([])
        _robot[kok] = r
    return _robot[kok].can_fetch(UA, url)


_son = [0.0]
def al(url):
    if not izinli(url):
        raise PermissionError("robots.txt izin vermiyor: " + url)
    bekle = 1.0 - (time.time() - _son[0])
    if bekle > 0:
        time.sleep(bekle)
    _son[0] = time.time()
    for deneme in range(3):
        try:
            return c.get(url)
        except (httpx.ConnectTimeout, httpx.ReadTimeout):
            if deneme == 2: raise
        time.sleep(5 * (deneme + 1))


# ---------- Kaynaklar ----------
def isyatirim(tur, kurum="İş Yatırım"):
    """arastirma.isyatirim.com.tr (WordPress) — site haritasındaki günlük yazılar ve yazıdaki PDF."""
    def liste():
        idx = al("https://arastirma.isyatirim.com.tr/sitemap_index.xml").text
        out = []
        for s in re.findall(r"<loc>([^<]+post-sitemap\d*\.xml)</loc>", idx):
            out += [u for u in re.findall(r"<loc>([^<]+)</loc>", al(s).text) if f"/{tur}-" in u]
        return sorted(set(out), reverse=True)

    def oku(url):
        m = re.search(r"/(\d{4})/(\d\d)/(\d\d)/", url)
        gun = f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
        h = al(url).text
        if "Müşterilere Özel" in h:
            return {"ozel": True}
        y, a_, g_ = m.group(1), m.group(2), m.group(3)
        bicim = (gun, f"{g_}.{a_}.{y}", f"{g_}{a_}{y[2:]}", f"{g_}-{a_}-{y}", f"{g_}_{a_}_{y}")
        pdf = [p for p in re.findall(r'href="([^"]+/wp-content/uploads/[^"]+\.pdf)"', h)
               if f"/{y}/{a_}/" in p or any(b in p for b in bicim)]
        baslik = re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S)
        return {"kurum": kurum, "t": gun + "T07:30", "baslik": re.sub(r"<[^>]+>", "", baslik.group(1)).strip() if baslik else tur,
                "url": url, "dosya": pdf[0] if pdf else None}
    return liste, oku


AYLAR = {"january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6, "july": 7, "august": 8, "september": 9,
         "october": 10, "november": 11, "december": 12, "ocak": 1, "şubat": 2, "subat": 2, "mart": 3, "nisan": 4, "mayıs": 5, "mayis": 5, "haziran": 6, "temmuz": 7,
         "ağustos": 8, "agustos": 8, "eylül": 9, "eylul": 9, "ekim": 10, "kasım": 11, "kasim": 11, "aralık": 12, "aralik": 12}


def tarih_bul(m):
    """URL ya da metinden YYYY-MM-DD."""
    for r in (r"(20\d\d)[/_-](\d\d)[/_-](\d\d)", r"(\d\d)[._/-](\d\d)[._/-](20\d\d)"):
        x = re.search(r, m)
        if x:
            a, b, c_ = x.groups()
            y, mo, g = (a, b, c_) if len(a) == 4 else (c_, b, a)
            if 1 <= int(mo) <= 12 and 1 <= int(g) <= 31:
                return f"{y}-{mo}-{g}"
    x = re.search(r"(\d{1,2})[\s-]+(" + "|".join(AYLAR) + r")[\s-]+(20\d\d)", m.lower())
    if x:
        return f"{x.group(3)}-{AYLAR[x.group(2)]:02d}-{int(x.group(1)):02d}"
    x = re.search(r"(" + "|".join(AYLAR) + r")\s+(\d{1,2}),?\s+(20\d\d)", m.lower())
    if x:
        return f"{x.group(3)}-{AYLAR[x.group(1)]:02d}-{int(x.group(2)):02d}"
    return None


def site(kok, desen, kurum, haric=r"$^"):
    """Genel kaynak: robots.txt'teki site haritalarından desene uyan sayfalar; sayfadaki rapor PDF'i ya da sayfa metni."""
    def liste():
        txt = al(kok + "/robots.txt").text
        kuyruk = re.findall(r"(?im)^sitemap:\s*(\S+)", txt) or [kok + "/sitemap.xml"]
        out, n = {}, 0
        while kuyruk and n < 80:
            sm = kuyruk.pop(0); n += 1
            try:
                t = al(sm).text
            except Exception:
                continue
            if "<sitemapindex" in t:
                kuyruk += re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", t)
                continue
            for blok in re.findall(r"<url>(.*?)</url>", t, re.S):
                loc = re.search(r"<loc>\s*([^<\s]+)", blok)
                if loc and re.search(desen, loc.group(1)) and not re.search(haric, loc.group(1)):
                    lm = re.search(r"<lastmod>\s*([\d-]{10})", blok)
                    out[loc.group(1).replace("&amp;", "&")] = lm.group(1) if lm else ""
        _lastmod.update(out)
        return sorted(out, key=lambda u: (tarih_bul(u) or out[u] or ""), reverse=True)

    def oku(url):
        r = al(url)
        if r.content[:5] == b"%PDF-":
            return {"kurum": kurum, "t": None, "baslik": url.rsplit("/", 1)[-1], "url": url, "dosya": url, "_pdf": r.content}
        h = r.text
        govde = re.search(r"<(article|main)[^>]*>(.*?)</\1>", h, re.S)
        govde = govde.group(2) if govde else h
        yasak = r"faaliyet|politika|sozlesme|sözleşme|form|kvkk|aydinlatma|bilgilendirme|ucret|tarife|bagimsiz|denetim|esas-sozlesme"
        pdfler = [x for x in re.findall(r'href="([^"]+\.pdf[^"]*)"', govde, re.I) if not re.search(yasak, x, re.I)]
        nd = re.search(r'"pdfDataUrl"\s*:\s*"(https?://[^"]+?\.pdf)"', h)  # Next.js sayfa verisi (ör. Gedik)
        if not pdfler and nd:
            pdfler = [nd.group(1)]
            zt = re.search(r'"datetime"\s*:\s*"(20\d\d-\d\d-\d\d)', h)
            if zt:
                _lastmod[url] = zt.group(1)
        if not pdfler:  # sayfa gövdesi dışında, adı tarih ya da bülten içeren PDF
            pdfler = [x for x in re.findall(r'href="([^"]+\.pdf[^"]*)"', h, re.I)
                      if not re.search(yasak, x, re.I) and (tarih_bul(x) or re.search(r"bulten|bülten|analiz|rapor", x, re.I))]
        metin = re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", re.sub(r"<(script|style|nav|header|footer)[^>]*>.*?</\1>", " ", govde, flags=re.S))).strip()
        baslik = re.search(r"<h1[^>]*>(.*?)</h1>", h, re.S) or re.search(r"<title>(.*?)</title>", h, re.S)
        baslik = re.sub(r"<[^>]+>|\s+", " ", baslik.group(1)).strip() if baslik else url.rsplit("/", 2)[-2]
        if not pdfler and len(metin) < 600:
            return {"ozel": True} if re.search(r"müşterilerimize özel|giriş yap|üye girişi", metin, re.I) else None
        dosya = httpx.URL(url).join(pdfler[0]).__str__() if pdfler else None
        return {"kurum": kurum, "t": None, "baslik": baslik[:160], "url": url, "dosya": dosya, "_metin": None if dosya else metin[:60000],
                "_ipucu": metin[:800]}
    return liste, oku


_lastmod = {}

KAYNAKLAR = {
    "isyatirim_pb": (*isyatirim("piyasalarda-bugun"), "Günlük Bülten"),
    "isyatirim_fx": (*isyatirim("fx-teknik-analiz-raporu"), "Teknik"),
    "gedik_bulten": (*site("https://gedik.com", r"/gunluk-bulten/gunluk-bulten-", "Gedik Yatırım"), "Günlük Bülten"),
    "gedik_oneri": (*site("https://gedik.com", r"/gunluk-oneri-bulteni/", "Gedik Yatırım"), "Öneri"),
    "gedik_viop": (*site("https://gedik.com", r"/viop-gunluk-bulten/", "Gedik Yatırım"), "Günlük Bülten"),
    "garanti": (*site("https://www.garantibbvayatirim.com.tr", r"/medium/ResearchReports-constant-\d+\.vsf", "Garanti BBVA Yatırım"), "Rapor"),
    "a1capital": (*site("https://a1capital.com.tr", r"teknik-degerleme|gunluk-bulten|piyasa-degerlendirme", "A1 Capital"), "Teknik"),
    "marbas": (*site("https://marbas.com.tr", r"/gunluk-bultenler/|/hisse-analizleri/", "Marbaş Menkul"), "Günlük Bülten"),
    "tacirler": (*site("https://www.tacirler.com.tr", r"/gunluk-bulten--\d+|/global-piyasalar-bulteni--\d+", "Tacirler Yatırım", r"/en/"), "Günlük Bülten"),
    "gcm": (*site("https://www.gcmyatirim.com.tr", r"/arastirma-analiz/", "GCM Yatırım", r"/egitim/"), "Rapor"),
    "ahlatci": (*site("https://www.ahlatciyatirim.com.tr", r"/arastirma/(destek-direnc|gun-ici-endeks|teknik|gunluk)", "Ahlatcı Yatırım"), "Teknik"),
    "trive": (*site("https://trive.com.tr", r"gunluk-analiz/", "Trive Yatırım"), "Günlük Bülten"),
}
ESKI = {"isyatirim_pb", "isyatirim_fx"}  # ilk sürümden: ortak durum.json ve gecmis/YYYY-MM.json


def pdf_oku(url, icerik=None):
    if icerik is None:
        r = al(url)
        if r.status_code != 200 or r.content[:5] != b"%PDF-":
            return "", []
        icerik = r.content
    with fitz.open(stream=icerik, filetype="pdf") as d:
        metin = "\n".join(d[i].get_text() for i in range(min(len(d), 30)))
        tablolar = []
        for i in range(min(len(d), 8)):
            try:
                tablolar += [t.extract() for t in d[i].find_tables().tables]
            except Exception:
                pass
    return metin, tablolar


def yukle(ay, alt=""):
    yol = os.path.join(KOK, alt, ay + ".json")
    return json.load(open(yol, encoding="utf-8")) if os.path.exists(yol) else []


def ana():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sure", type=int, default=2400, help="saniye cinsinden çalışma bütçesi")
    ap.add_argument("--kaynak", default=",".join(KAYNAKLAR))
    ap.add_argument("--baslangic", default="2022-01-01", help="bu tarihten eski raporlara inme")
    a = ap.parse_args()
    bas = time.time()
    for ad in a.kaynak.split(","):
        liste, oku, tur = KAYNAKLAR[ad]
        alt = "" if ad in ESKI else ad
        dyol = DURUM if ad in ESKI else os.path.join(KOK, ad, "durum.json")
        os.makedirs(os.path.join(KOK, alt), exist_ok=True)
        durum = json.load(open(dyol, encoding="utf-8")) if os.path.exists(dyol) else {"bitti": {}, "surum": 3}
        if durum.get("surum", 2) < 3:  # tarih ve PDF bulma genişledi: bulunamayanları bir kez daha dene
            durum["bitti"] = {u: v for u, v in durum["bitti"].items() if v not in ("tarih-yok", "pdf-yok")}; durum["surum"] = 3
        print(f"[geçmiş] {ad}: liste alınıyor…", flush=True)
        try:
            if durum.get("liste") and time.time() - durum.get("liste_t", 0) < 7 * 86400:
                urls = durum["liste"]; _lastmod.update(durum.get("lastmod", {}))
            else:
                urls = liste(); durum.update({"liste": urls, "liste_t": time.time(), "lastmod": {u: _lastmod.get(u, "") for u in urls}})
        except Exception as e:
            print(f"[geçmiş] {ad} listelenemedi: {type(e).__name__} {e}", flush=True); continue
        yapilacak = [u for u in urls if u not in durum["bitti"] and (tarih_bul(u) or _lastmod.get(u) or "9999") >= a.baslangic]
        print(f"[geçmiş] {ad}: {len(urls)} sayfa, {len(yapilacak)} tanesi okunacak", flush=True)
        yeni = {}
        for n, u in enumerate(yapilacak, 1):
            if time.time() - bas > a.sure:
                print("[geçmiş] süre bütçesi doldu; kalan raporlar sonraki çalışmada", flush=True); break
            try:
                r = oku(u)
                if r and r.get("ozel"):
                    durum["bitti"][u] = "musteri-ozel"; continue
                if not r or not (r.get("dosya") or r.get("_metin")):
                    durum["bitti"][u] = "pdf-yok"; continue
                if r.get("_metin"):
                    metin, tablolar = r["_metin"], []
                else:
                    metin, tablolar = pdf_oku(r["dosya"], r.get("_pdf"))
                gun = r["t"][:10] if r.get("t") else (tarih_bul(u) or tarih_bul(r.get("baslik") or "") or tarih_bul((metin or "")[:5000])
                                                      or tarih_bul(r.get("_ipucu") or "") or _lastmod.get(u) or None)
                if not gun or gun < a.baslangic or gun > time.strftime("%Y-%m-%d"):
                    durum["bitti"][u] = "tarih-yok" if not gun else "kapsam-disi"; continue
                v = cikar(metin, tablolar) if metin else {}
                kayit = {"id": "g-" + re.sub(r"[^a-z0-9]+", "-", u.split("://")[1].lower()).strip("-")[-60:], "tur": tur, "okundu": bool(metin),
                         "kaynak": "gecmis", "kurum": r["kurum"], "t": gun + "T07:30", "baslik": r.get("baslik"), "url": u, "dosya": r.get("dosya"),
                         **{k: v.get(k) for k in ("seviyeler", "hedefler", "hisse_seviye", "ton", "etiketler", "yuzdeler", "dolar_tahmin") if v.get(k)}}
                yeni.setdefault(gun[:7], {})[kayit["id"]] = kayit
                durum["bitti"][u] = "ok"
            except PermissionError as e:
                print("  " + str(e), flush=True); durum["bitti"][u] = "robots"
            except Exception as e:
                print(f"  atlandı: {type(e).__name__} {u[-50:]}", flush=True)
            p = n * 100 // len(yapilacak)
            print(f"[{'#' * (p // 5):20}] %{p:3} {ad} {u.rstrip('/').split('/')[-1][:40]}", flush=True)
            if n % 50 == 0:
                kaydet(yeni, durum, alt, dyol); yeni = {}
        kaydet(yeni, durum, alt, dyol)
        sayac = {}
        for v in durum["bitti"].values():
            sayac[v] = sayac.get(v, 0) + 1
        print(f"[geçmiş] {ad} durumu: {sayac}", flush=True)
    print(f"[geçmiş] BİTTİ: {round(time.time() - bas)} sn", flush=True)


def kaydet(yeni, durum, alt="", dyol=DURUM):
    for ay, d in yeni.items():
        m = {r["id"]: r for r in yukle(ay, alt)}; m.update(d)
        json.dump(sorted(m.values(), key=lambda r: r["t"], reverse=True), open(os.path.join(KOK, alt, ay + ".json"), "w", encoding="utf-8"),
                  ensure_ascii=False, separators=(",", ":"))
    json.dump(durum, open(dyol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    ana()
