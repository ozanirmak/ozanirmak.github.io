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
    return c.get(url)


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


KAYNAKLAR = {
    "isyatirim_pb": (*isyatirim("piyasalarda-bugun"), "Günlük Bülten"),
    "isyatirim_fx": (*isyatirim("fx-teknik-analiz-raporu"), "Teknik"),
}


def pdf_oku(url):
    r = al(url)
    if r.status_code != 200 or r.content[:5] != b"%PDF-":
        return "", []
    with fitz.open(stream=r.content, filetype="pdf") as d:
        metin = "\n".join(d[i].get_text() for i in range(min(len(d), 30)))
        tablolar = []
        for i in range(min(len(d), 8)):
            try:
                tablolar += [t.extract() for t in d[i].find_tables().tables]
            except Exception:
                pass
    return metin, tablolar


def yukle(ay):
    yol = os.path.join(KOK, ay + ".json")
    return json.load(open(yol, encoding="utf-8")) if os.path.exists(yol) else []


def ana():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sure", type=int, default=2400, help="saniye cinsinden çalışma bütçesi")
    ap.add_argument("--kaynak", default=",".join(KAYNAKLAR))
    ap.add_argument("--baslangic", default="2023-01-01", help="bu tarihten eski raporlara inme")
    a = ap.parse_args()
    os.makedirs(KOK, exist_ok=True)
    durum = json.load(open(DURUM, encoding="utf-8")) if os.path.exists(DURUM) else {"bitti": {}, "surum": 2}
    if durum.get("surum", 1) < 2:  # PDF eşleştirme genişledi: 'pdf-yok' kalanları bir kez daha dene
        durum["bitti"] = {u: v for u, v in durum["bitti"].items() if v != "pdf-yok"}; durum["surum"] = 2
    bas, yeni = time.time(), {}
    for ad in a.kaynak.split(","):
        liste, oku, tur = KAYNAKLAR[ad]
        print(f"[geçmiş] {ad}: liste alınıyor…", flush=True)
        try:
            urls = [u for u in liste() if (re.search(r"/(\d{4}/\d\d/\d\d)/", u) or [None, "9999"])[1].replace("/", "-") >= a.baslangic]
        except Exception as e:
            print(f"[geçmiş] {ad} listelenemedi: {e}", flush=True); continue
        yapilacak = [u for u in urls if u not in durum["bitti"]]
        print(f"[geçmiş] {ad}: {len(urls)} rapor, {len(yapilacak)} tanesi okunacak", flush=True)
        for n, u in enumerate(yapilacak, 1):
            if time.time() - bas > a.sure:
                print("[geçmiş] süre bütçesi doldu; kalan raporlar sonraki çalışmada", flush=True); break
            try:
                r = oku(u)
                if r and r.get("ozel"):
                    durum["bitti"][u] = "musteri-ozel"; continue
                if not r or not r["dosya"]:
                    durum["bitti"][u] = "pdf-yok"; continue
                metin, tablolar = pdf_oku(r["dosya"])
                v = cikar(metin, tablolar) if metin else {}
                kayit = {"id": "g-" + re.sub(r"[^a-z0-9]+", "-", u.split("://")[1].lower()).strip("-")[-60:], "tur": tur,
                         "okundu": bool(metin), "kaynak": "gecmis", **r, **{k: v.get(k) for k in
                         ("seviyeler", "hedefler", "hisse_seviye", "ton", "etiketler", "yuzdeler", "dolar_tahmin") if v.get(k)}}
                yeni.setdefault(kayit["t"][:7], {})[kayit["id"]] = kayit
                durum["bitti"][u] = "ok"
            except PermissionError as e:
                print("  " + str(e), flush=True); durum["bitti"][u] = "robots"
            except Exception as e:
                print(f"  atlandı: {type(e).__name__} {u[-50:]}", flush=True)
            p = n * 100 // len(yapilacak)
            print(f"[{'#' * (p // 5):20}] %{p:3} {ad} {u.rstrip('/').split('/')[-1][:40]}", flush=True)
            if n % 50 == 0:
                kaydet(yeni, durum); yeni = {}
    kaydet(yeni, durum)
    tum = sum(len(yukle(f[:-5])) for f in os.listdir(KOK) if re.fullmatch(r"\d{4}-\d\d\.json", f))
    print(f"[geçmiş] BİTTİ: arşivde {tum} geçmiş rapor, {round(time.time() - bas)} sn", flush=True)


def kaydet(yeni, durum):
    for ay, d in yeni.items():
        m = {r["id"]: r for r in yukle(ay)}; m.update(d)
        json.dump(sorted(m.values(), key=lambda r: r["t"], reverse=True), open(os.path.join(KOK, ay + ".json"), "w", encoding="utf-8"),
                  ensure_ascii=False, separators=(",", ":"))
    json.dump(durum, open(DURUM, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    ana()
