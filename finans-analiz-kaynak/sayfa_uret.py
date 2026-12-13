"""SEO icin statik hisse ve kurum sayfalari, sitemap.xml ve rss.xml uretir.
Kullanim: python3 sayfa_uret.py [veri_klasoru] [cikti_klasoru]
Varsayilan: finans-analiz/data  finans-analiz   (yalniz standart kutuphane)"""
import json, os, re, sys, shutil, html, datetime as dt
from email.utils import format_datetime

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
VERI = sys.argv[1] if len(sys.argv) > 1 else os.path.join(KOK, "finans-analiz", "data")
CIKTI = sys.argv[2] if len(sys.argv) > 2 else os.path.join(KOK, "finans-analiz")
SITE = "https://ozanirmak.github.io/finans-analiz/"
AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"]
TRK = str.maketrans("ıİşŞğĞüÜöÖçÇ", "iissgguuoocc")
e = lambda s: html.escape(str(s if s is not None else ""), quote=True)
YASAL = ("Buradaki bilgiler yatırım danışmanlığı kapsamında değildir. Raporların tüm hakları yayımlayan kurumlara aittir; "
         "bu sayfada yalnızca başlık, tarih, orijinal bağlantı ve raporlardan otomatik çıkarılan sayısal veriler gösterilir. "
         "Otomatik çıkarımda hata olabilir; karar vermeden önce orijinal raporu okuyun.")


def slug(s):
    s = str(s or "").translate(TRK).lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-") or "diger"


def oku(ad, vars_=None):
    p = os.path.join(VERI, ad)
    try:
        with open(p, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return vars_


def gun_ad(t):
    if not t:
        return "—"
    y, m, g = t[:10].split("-")
    return f"{int(g)} {AYLAR[int(m) - 1]} {y}"


def sayi(v, d=2):
    if v is None:
        return "—"
    s = f"{v:,.{d}f}"
    return s.replace(",", "X").replace(".", ",").replace("X", ".")


def raporlar():
    m = {}
    for r in oku("raporlar.json", []) or []:
        m[r["id"]] = r
    for ay in oku("arsiv/index.json", []) or []:
        for r in oku(f"arsiv/{ay}.json", []) or []:
            m.setdefault(r["id"], r)
    return sorted(m.values(), key=lambda r: r.get("t") or "", reverse=True)


def sablon(baslik, aciklama, yol, govde, derinlik=2):
    k = "../" * derinlik
    return f"""<!DOCTYPE html>
<html lang="tr"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>{e(baslik)}</title>
<meta name="description" content="{e(aciklama)}">
<link rel="canonical" href="{SITE}{yol}">
<meta property="og:title" content="{e(baslik)}"><meta property="og:description" content="{e(aciklama)}"><meta property="og:type" content="website"><meta property="og:url" content="{SITE}{yol}">
<meta name="theme-color" content="#07090D">
<link rel="alternate" type="application/rss+xml" title="Rasat" href="{k}rss.xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
<link rel="stylesheet" href="{k}stil.css?v=3">
</head><body>
<header class="ust"><a class="marka" href="{k}"><span class="logo">R</span><div><b>Rasat</b><small>Kurumların piyasa görüşü, tek ekranda</small></div></a>
<nav class="sekmeler"><a class="sek" href="{k}#akis">Akış</a><a class="sek" href="{k}#hedef">Hedef Fiyatlar</a><a class="sek" href="{k}#karne">Kurum Karnesi</a></nav></header>
{govde}
<footer class="alt"><p>{YASAL}</p><p class="mono kucuk"><a class="ilink" href="{k}">Ana sayfa</a> · <a class="ilink" href="{k}rss.xml">RSS</a></p></footer>
<div id="tamekran" class="tamekran" hidden><div class="tamekran-ic" id="tamekran-ic"></div><span class="tamekran-not">Kapatmak için dokun</span></div>
<script>document.addEventListener("click",e=>{{const t=document.getElementById("tamekran"),z=e.target.closest(".grafik svg");if(z&&!e.target.closest("#tamekran")){{const k=document.getElementById("tamekran-ic");k.innerHTML="";k.appendChild(z.cloneNode(true));t.hidden=false;document.body.classList.add("kilit");}}else if(e.target.closest("#tamekran")){{t.hidden=true;document.body.classList.remove("kilit");}}}});document.addEventListener("keydown",e=>{{if(e.key==="Escape"){{document.getElementById("tamekran").hidden=true;document.body.classList.remove("kilit");}}}});</script>
</body></html>"""


def spark(seri, W=900, H=140):
    seri = [x for x in (seri or []) if x and x[-1] is not None][-120:]
    if len(seri) < 2:
        return ""
    v = [x[-1] for x in seri]
    lo, hi = min(v), max(v)
    pad = (hi - lo) * .1 or hi * .01
    lo, hi = lo - pad, hi + pad
    pts = " ".join(f"{8 + i * (W - 16) / (len(v) - 1):.1f},{8 + (1 - (y - lo) / (hi - lo)) * (H - 32):.1f}" for i, y in enumerate(v))
    renk = "#22C38E" if v[-1] >= v[0] else "#F23645"
    return (f'<svg class="spark" viewBox="0 0 {W} {H}" role="img" aria-label="Fiyat grafiği">'
            f'<polyline fill="none" stroke="{renk}" stroke-width="2" points="{pts}"/>'
            f'<text x="8" y="{H - 6}" style="font:11px JetBrains Mono,monospace;fill:#8B93A7">{gun_ad(seri[0][0])}</text>'
            f'<text x="{W - 8}" y="{H - 6}" text-anchor="end" style="font:11px JetBrains Mono,monospace;fill:#8B93A7">{gun_ad(seri[-1][0])} · {sayi(v[-1])}</text></svg>')


def tav(t):
    return f'<span class="tav {e(t)}">{e(t)}</span>' if t else ""


def rapor_listesi(l, k):
    if not l:
        return '<div class="bos">Rapor yok.</div>'
    return "".join(
        f'<div class="rapor-satir"><span class="mono">{gun_ad(r.get("t"))}</span>'
        f'<span><a class="ilink" href="{k}kurum/{slug(r.get("kurum"))}/">{e(r.get("kurum"))}</a> · '
        f'<a href="{e(r.get("dosya") or r.get("url"))}" target="_blank" rel="noopener">{e(r.get("baslik"))} ↗</a>'
        + (f'<br><span class="not">{e(r["ozet"])}</span>' if r.get("ozet") else "") + "</span></div>" for r in l)


def yaz(yol, icerik):
    os.makedirs(os.path.dirname(yol), exist_ok=True)
    with open(yol, "w", encoding="utf-8") as f:
        f.write(icerik)


def main():
    R = raporlar()
    fy = oku("fiyatlar.json", {}) or {}
    karne = (oku("karne.json", {}) or {}).get("kurumlar", {}) or {}
    bugun = dt.date.today().isoformat()
    url_list = [(SITE, bugun)]

    # --- hisse sayfalari
    hisse, seviye = {}, {}
    for r in R:
        for h in r.get("hedefler") or []:
            hisse.setdefault(h["hisse"], []).append((r, h))
        for kod, v in (r.get("hisse_seviye") or {}).items():
            seviye.setdefault(kod, {}).setdefault(r.get("kurum"), (r, v))
    for kod in seviye:
        hisse.setdefault(kod, [])
    for d in ("hisse", "kurum"):
        shutil.rmtree(os.path.join(CIKTI, d), ignore_errors=True)
    for kod, l in hisse.items():
        if not re.fullmatch(r"[A-ZÇĞİÖŞÜ0-9]{3,6}", kod):
            continue
        son = {}
        for r, h in l:
            son.setdefault(r.get("kurum"), (r, h))
        hedefler = [h["hedef"] for _, h in son.values() if h.get("hedef")]
        ort = sum(hedefler) / len(hedefler) if hedefler else None
        seri = (fy.get("hisse") or {}).get(kod) or []
        fiyat = seri[-1][-1] if seri else None
        pot = (ort / fiyat - 1) * 100 if ort and fiyat else None
        say = {t: sum(1 for _, h in son.values() if h.get("tavsiye") == t) for t in ("AL", "TUT", "SAT")}
        k = "../../"
        kurum_satir = "".join(
            f'<tr><td><a class="ilink" href="{k}kurum/{slug(kur)}/">{e(kur)}</a></td><td class="n">{sayi(h["hedef"])}</td>'
            f'<td>{tav(h.get("tavsiye"))}</td><td class="n">{gun_ad(r.get("t"))}</td>'
            f'<td><a class="git" href="{e(r.get("dosya") or r.get("url"))}" target="_blank" rel="noopener">Rapor ↗</a></td></tr>'
            for kur, (r, h) in sorted(son.items(), key=lambda x: x[1][0].get("t") or "", reverse=True))
        gecmis = "".join(
            f'<tr><td class="n">{gun_ad(r.get("t"))}</td><td>{e(r.get("kurum"))}</td><td class="n">{sayi(h["hedef"])}</td><td>{tav(h.get("tavsiye"))}</td></tr>'
            for r, h in l[:100])
        sv = seviye.get(kod, {})
        sev_satir = "".join(
            f'<tr><td><a class="ilink" href="{k}kurum/{slug(kur)}/">{e(kur)}</a></td>'
            f'<td class="n d">{" / ".join(sayi(x) for x in v.get("destek") or []) or "—"}</td>'
            f'<td class="n r">{" / ".join(sayi(x) for x in v.get("direnc") or []) or "—"}</td>'
            f'<td class="n">{sayi(v.get("kapanis"))}</td><td class="n">{gun_ad(r.get("t"))}</td></tr>'
            for kur, (r, v) in sorted(sv.items(), key=lambda x: x[1][0].get("t") or "", reverse=True))
        rap = [r for r, _ in l] + [r for r, _ in sv.values() if r not in [x for x, _ in l]]
        rap.sort(key=lambda r: r.get("t") or "", reverse=True)
        if not fiyat and sv:
            fiyat = next((v.get("kapanis") for _, v in sorted(sv.values(), key=lambda x: x[0].get("t") or "", reverse=True) if v.get("kapanis")), None)
            pot = (ort / fiyat - 1) * 100 if ort and fiyat else None
        if son:
            aciklama = (f"{kod} hisse senedi için {len(son)} aracı kurumun hedef fiyatı: ortalama {sayi(ort)} TL"
                        + (f", son fiyata göre %{sayi(pot, 1)} potansiyel" if pot is not None else "") + ". Kurum bazlı tavsiyeler ve rapor bağlantıları.")
        else:
            aciklama = f"{kod} hisse senedi için {len(sv)} aracı kurumun teknik destek ve direnç seviyeleri, rapor bağlantıları."
        govde = f"""<section class="sayfa-bas"><a class="geri ilink" href="{k}#hedef">← Hedef fiyatlar</a>
<h1><span class="mono">{e(kod)}</span> aracı kurum hedef fiyatları</h1><p>{e(aciklama)}</p></section>
<section class="kpi">
<div class="kart"><h5>Ortalama hedef</h5><div class="buyuk">{sayi(ort)}</div><div class="alt-y">{len(son)} kurum</div></div>
<div class="kart"><h5>Son fiyat</h5><div class="buyuk">{sayi(fiyat)}</div><div class="alt-y">{gun_ad(seri[-1][0]) if seri else "fiyat verisi yok"}</div></div>
<div class="kart"><h5>Potansiyel</h5><div class="buyuk {'d' if (pot or 0) >= 0 else 'r'}">{('+' if (pot or 0) >= 0 else '') + sayi(pot, 1) + '%' if pot is not None else '—'}</div><div class="alt-y">Ortalama hedef / son fiyat</div></div>
<div class="kart"><h5>Al · Tut · Sat</h5><div class="buyuk"><span class="d">{say['AL']}</span> · {say['TUT']} · <span class="r">{say['SAT']}</span></div><div class="alt-y">Kurum başına son tavsiye</div></div>
</section>
<main>
{f'<div class="panel"><div class="panel-bas"><h2>Fiyat</h2><span class="not">Günlük kapanış</span></div><div class="grafik">{spark(seri)}</div></div>' if len(seri) > 1 else ''}
{f'<div class="panel"><div class="panel-bas"><h2>Kurum bazlı son hedefler</h2></div><div class="tablo-sar"><table class="tablo"><thead><tr><th>Kurum</th><th class="n">Hedef (TL)</th><th>Tavsiye</th><th class="n">Tarih</th><th></th></tr></thead><tbody>{kurum_satir}</tbody></table></div></div>' if son else ''}
{f'<div class="panel"><div class="panel-bas"><h2>Kurumların teknik seviyeleri</h2><span class="not">Kurum başına en güncel destek/direnç</span></div><div class="tablo-sar"><table class="tablo"><thead><tr><th>Kurum</th><th class="n">Destek</th><th class="n">Direnç</th><th class="n">Kapanış</th><th class="n">Tarih</th></tr></thead><tbody>{sev_satir}</tbody></table></div></div>' if sv else ''}
{f'<div class="panel"><div class="panel-bas"><h2>Hedef geçmişi</h2></div><div class="tablo-sar"><table class="tablo"><thead><tr><th class="n">Tarih</th><th>Kurum</th><th class="n">Hedef (TL)</th><th>Tavsiye</th></tr></thead><tbody>{gecmis}</tbody></table></div></div>' if l else ''}
<div class="panel"><div class="panel-bas"><h2>İlgili raporlar</h2></div>{rapor_listesi(rap[:30], k)}</div>
</main>"""
        yol = f"hisse/{kod}/"
        yaz(os.path.join(CIKTI, "hisse", kod, "index.html"),
            sablon(f"{kod} {'hedef fiyat ve aracı kurum tavsiyeleri' if son else 'destek ve direnç seviyeleri'} | Rasat", aciklama, yol, govde))
        url_list.append((SITE + yol, ((rap[0].get("t") if rap else None) or bugun)[:10]))

    # --- kurum sayfalari
    kurum = {}
    for r in R:
        kurum.setdefault(r.get("kurum") or "Diğer", []).append(r)
    for ad, l in kurum.items():
        s = slug(ad)
        kr = karne.get(ad) or {}
        sv, hd, yn = kr.get("seviye") or {}, kr.get("hedef") or {}, kr.get("yon") or {}
        oran = lambda o: "—" if o is None else f"%{sayi(o * 100, 0)}"
        sans = lambda o: f"kıyas oranı %{sayi(o['sans'] * 100, 0)} · {o['n']} gözlem" if o.get("n") else "gözlem yok"
        KANIT = {"guclu": "anlamlı fark", "zayif": "zayıf sinyal", "belirsiz": "kıyastan ayrışmıyor", "yetersiz": "örneklem yetersiz"}
        k = "../../"
        aciklama = f"{ad} günlük bülten, teknik analiz ve hedef fiyat raporları: son {min(len(l), 50)} rapor, tahmin isabet karnesi."
        govde = f"""<section class="sayfa-bas"><a class="geri ilink" href="{k}#kurum">← Kurumlar</a>
<h1>{e(ad)}</h1><p>{e(aciklama)}</p></section>
<section class="kpi">
<div class="kart"><h5>Güvenilirlik</h5><div class="buyuk" style="color:{'#3FE0A6' if (kr.get('guven') or 50) >= 80 else '#9BE6C3' if (kr.get('guven') or 50) >= 60 else '#FF7A85' if (kr.get('guven') or 50) <= 20 else '#FFB37A' if (kr.get('guven') or 50) <= 40 else 'inherit'}">{('%' + str(kr.get('guven'))) if kr.get('guven') is not None else '—'}</div><div class="alt-y">kıyas oranını aştığına dair kanıtın gücü · {KANIT.get(kr.get('kanit'), '')}</div></div>
<div class="kart"><h5>Seviye isabeti</h5><div class="buyuk">{oran(sv.get('oran'))}</div><div class="alt-y">{sans(sv)}</div></div>
<div class="kart"><h5>Ertesi gün yön isabeti</h5><div class="buyuk">{oran(yn.get('oran'))}</div><div class="alt-y">{sans(yn)}</div></div>
<div class="kart"><h5>Toplam rapor</h5><div class="buyuk">{len(l)}</div><div class="alt-y">Son: {gun_ad(l[0].get('t'))}</div></div>
</section>
<main><div class="panel"><div class="panel-bas"><h2>Son raporlar</h2></div>{rapor_listesi(l[:50], k)}</div></main>"""
        yol = f"kurum/{s}/"
        yaz(os.path.join(CIKTI, "kurum", s, "index.html"),
            sablon(f"{ad} analiz raporları ve tahmin karnesi | Rasat", aciklama, yol, govde))
        url_list.append((SITE + yol, (l[0].get("t") or bugun)[:10]))

    # --- sitemap
    yaz(os.path.join(CIKTI, "sitemap.xml"), '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"<url><loc>{e(u)}</loc><lastmod>{d}</lastmod></url>\n" for u, d in url_list) + "</urlset>\n")

    # --- rss
    def rfc(t):
        try:
            return format_datetime(dt.datetime.fromisoformat(t[:16]).replace(tzinfo=dt.timezone(dt.timedelta(hours=3))))
        except (TypeError, ValueError):
            return format_datetime(dt.datetime.now(dt.timezone.utc))
    ogeler = "".join(
        f"<item><title>{e(r.get('kurum'))}: {e(r.get('baslik'))}</title><link>{e(r.get('dosya') or r.get('url'))}</link>"
        f"<guid isPermaLink=\"false\">{e(r.get('id'))}</guid><pubDate>{rfc(r.get('t'))}</pubDate>"
        f"<category>{e(r.get('tur'))}</category><description>{e(r.get('ozet') or (r.get('tur') or '') + ' · ' + (r.get('kurum') or ''))}</description></item>\n"
        for r in R[:50])
    yaz(os.path.join(CIKTI, "rss.xml"), f"""<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>
<title>Rasat — kurum raporları</title><link>{SITE}</link>
<atom:link href="{SITE}rss.xml" rel="self" type="application/rss+xml"/>
<description>Banka ve aracı kurumların günlük analiz raporları</description><language>tr</language>
<lastBuildDate>{format_datetime(dt.datetime.now(dt.timezone.utc))}</lastBuildDate>
{ogeler}</channel></rss>
""")
    print(f"BİTTİ: {len(hisse)} hisse, {len(kurum)} kurum sayfası, sitemap {len(url_list)} adres, rss {min(len(R), 50)} öğe.")


if __name__ == "__main__":
    main()
