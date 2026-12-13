"""Kurum siteleri keşfi: robots.txt izni, site haritası, rapor/PDF bağlantıları ve tarih aralığı -> data/gecmis/kesif.json
Token harcamaz; GitHub Actions'ta çalışır."""
import concurrent.futures as cf, json, os, re, time, urllib.robotparser as rp, collections
import httpx
UA = "Mozilla/5.0 (compatible; RasatArsiv/1.0; +https://ozanirmak.github.io/finans-analiz/)"
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "finans-analiz", "data", "gecmis")
SITELER = {
    "Garanti BBVA Yatırım": "garantibbvayatirim.com.tr", "Yapı Kredi Yatırım": "ykyatirim.com.tr", "Gedik Yatırım": "gedik.com",
    "Ziraat Yatırım": "ziraatyatirim.com.tr", "Halk Yatırım": "halkyatirim.com.tr", "QNB Yatırım": "qnbyatirim.com",
    "Deniz Yatırım": "denizyatirim.com", "Tera Yatırım": "teramenkul.com", "Ak Yatırım": "akyatirim.com.tr",
    "Vakıf Yatırım": "vakifyatirim.com.tr", "İntegral Yatırım": "integralyatirim.com.tr", "İnfo Yatırım": "infoyatirim.com",
    "Burgan Yatırım": "burganyatirim.com.tr", "Ata Yatırım": "atayatirim.com.tr", "PhillipCapital": "phillipcapital.com.tr",
    "Osmanlı Yatırım": "osmanliyatirim.com.tr", "Ahlatcı Yatırım": "ahlatciyatirim.com.tr", "Destek Yatırım": "destekyatirim.com.tr",
    "Şeker Yatırım": "sekeryatirim.com.tr", "Alnus Yatırım": "alnusyatirim.com", "Marbaş Menkul": "marbas.com.tr",
    "Global Menkul": "globalmenkul.com.tr", "A1 Capital": "a1capital.com.tr", "Piramit Menkul": "piramitmenkul.com.tr",
    "Tacirler Yatırım": "tacirler.com.tr", "Bulls Yatırım": "bullsyatirim.com.tr", "Oyak Yatırım": "oyakyatirim.com.tr",
    "Hedef Yatırım": "hedefyatirim.com.tr", "Pusula Yatırım": "pusulayatirim.com.tr", "Meksa Yatırım": "meksa.com.tr",
    "ICBC Turkey Yatırım": "icbcyatirim.com.tr", "Trive Yatırım": "trive.com.tr", "Gcm Yatırım": "gcmyatirim.com.tr",
    "Info Yatırım (eski)": "infoyatirim.com.tr", "Matriks": "matriksdata.com",
}
RAPOR = re.compile(r"bulten|bülten|gunluk|günlük|sabah|piyasa|teknik|strateji|rapor|analiz|bulletin|daily|morning|research|arastirma|araştırma", re.I)
TARIH = re.compile(r"(20\d\d)[/_-](\d\d)[/_-](\d\d)|(\d\d)[._-](\d\d)[._-](20\d\d)|(\d\d)(\d\d)(2\d)\D")

def tarih(u):
    m = TARIH.search(u)
    if not m: return None
    if m.group(1): return f"{m.group(1)}-{m.group(2)}-{m.group(3)}"
    if m.group(4): return f"{m.group(6)}-{m.group(5)}-{m.group(4)}"
    return f"20{m.group(9)}-{m.group(8)}-{m.group(7)}"

def incele(kurum, alan):
    c = httpx.Client(headers={"User-Agent": UA}, follow_redirects=True, timeout=25, verify=False)
    o = {"kurum": kurum, "alan": alan}
    try:
        for kok in (f"https://www.{alan}", f"https://{alan}"):
            try:
                r = c.get(kok + "/robots.txt")
                if r.status_code < 500: o["kok"] = str(r.url).rsplit("/robots.txt", 1)[0]; break
            except Exception: pass
        if "kok" not in o: o["durum"] = "erisilemedi"; return o
        rb = rp.RobotFileParser(); txt = r.text if r.status_code == 200 and "<html" not in r.text[:300].lower() else ""
        rb.parse(txt.splitlines()); o["robots_izin"] = rb.can_fetch(UA, o["kok"] + "/")
        o["ai_yasak"] = bool(re.search(r"User-agent:\s*(ClaudeBot|anthropic|GPTBot)[^\n]*\n(?:[^\n]*\n)*?\s*Disallow:\s*/\s*$", txt, re.I | re.M))
        sm = re.findall(r"(?im)^sitemap:\s*(\S+)", txt) or [o["kok"] + p for p in ("/sitemap.xml", "/sitemap_index.xml", "/wp-sitemap.xml")]
        urls, gezilen, kuyruk = [], 0, list(dict.fromkeys(sm))
        while kuyruk and gezilen < 40:
            s = kuyruk.pop(0); gezilen += 1
            try:
                t = c.get(s).text
            except Exception: continue
            locs = re.findall(r"<loc>\s*([^<\s]+)\s*</loc>", t)
            if "<sitemapindex" in t: kuyruk += [l for l in locs if not re.search(r"product|urun|image|video|author|tag|categor", l)]
            else: urls += locs
            time.sleep(0.3)
        o["sitemap_url"] = len(urls)
        ra = [u for u in urls if RAPOR.search(u) and rb.can_fetch(UA, u)]
        pdf = [u for u in ra if u.lower().endswith(".pdf")]
        dt_ = sorted(filter(None, map(tarih, ra)))
        o.update({"rapor_url": len(ra), "pdf": len(pdf), "ilk": dt_[0] if dt_ else None, "son": dt_[-1] if dt_ else None,
                  "kalip": collections.Counter(re.sub(r"\d+", "#", u.split("://")[1].split("/", 1)[-1])[:60] for u in ra).most_common(6),
                  "ornek": ra[:3]})
        # örnek sayfada PDF ve giriş duvarı kontrolü
        for u in [x for x in ra if not x.lower().endswith(".pdf")][:2]:
            try:
                h = c.get(u).text
                o.setdefault("ornek_sayfa", []).append({"url": u, "pdf_link": len(re.findall(r'href="[^"]+\.pdf', h)),
                                                        "giris": bool(re.search(r"müşterilere özel|giriş yap|üye ol|login", h, re.I))})
            except Exception: pass
        o["durum"] = "ok"
    except Exception as e:
        o["durum"] = f"hata {type(e).__name__}"
    return o

if __name__ == "__main__":
    import warnings; warnings.filterwarnings("ignore")
    with cf.ThreadPoolExecutor(8) as ex:
        sonuc = list(ex.map(lambda kv: incele(*kv), SITELER.items()))
    os.makedirs(KOK, exist_ok=True)
    json.dump(sonuc, open(os.path.join(KOK, "kesif.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    for o in sorted(sonuc, key=lambda o: -(o.get("rapor_url") or 0)):
        print(f"{o['kurum'][:22]:22} {o.get('durum','')[:12]:12} izin={o.get('robots_izin')} ai_yasak={o.get('ai_yasak')} sitemap={o.get('sitemap_url')} rapor={o.get('rapor_url')} pdf={o.get('pdf')} {o.get('ilk')}..{o.get('son')} {o.get('kalip', [])[:3]} {o.get('ornek_sayfa', '')}")
