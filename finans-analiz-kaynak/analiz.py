"""Kurum karnesi ve sinyaller.
Karne: kurumlarin destek/direnc seviyeleri ve hedef fiyat yonleri, sonraki gunlerin gercek fiyatlariyla olculur.
Sinyaller: hedef revizyonlari, ton endeksi, ton-fiyat ayrismasi, hedef ve seviye konsensusu."""
import json, os, os, re, sys, statistics as st, datetime as dt

KOK = os.path.join(os.path.dirname(__file__), "..", "finans-analiz", "data")
ARSIV = os.path.join(KOK, "arsiv")
SEVIYE_GUN, HEDEF_GUN = 5, 20
simdi = dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).isoformat(timespec="minutes")


def oku():
    tum = {}
    for f in sorted(os.listdir(ARSIV)) if os.path.isdir(ARSIV) else []:
        if re.fullmatch(r"\d{4}-\d{2}\.json", f):
            for r in json.load(open(os.path.join(ARSIV, f), encoding="utf-8")):
                tum[r["id"]] = r
    yol = os.path.join(KOK, "raporlar.json")
    if os.path.exists(yol):
        for r in json.load(open(yol, encoding="utf-8")):
            tum.setdefault(r["id"], r)
    return sorted(tum.values(), key=lambda r: r["t"] or "")


class Seri:
    def __init__(self, satirlar):  # [[g,o,h,l,c]] veya [[g,c]]
        self.g = [s[0] for s in satirlar]
        self.s = {s[0]: (s[1:] if len(s) == 5 else [s[1]] * 4) for s in satirlar}

    def sonraki(self, t, n):
        g = t[:10]
        sabah = t[11:13] < "10"
        i = next((k for k, x in enumerate(self.g) if x > g or (sabah and x == g)), len(self.g))
        return [self.s[x] for x in self.g[i:i + n]]

    def kapanis(self, t):
        g = t[:10]
        onceki = [x for x in self.g if x <= g]
        return self.s[onceki[-1]][3] if onceki else None


def seviye_test(gunler, destek, direnc):
    """(test edildi mi, tuttu mu) cifti listesi"""
    out = []
    if destek:
        L = destek
        t = any(l <= L * 1.003 for o, h, l, c in gunler)
        if t:
            out.append(not any(c < L * 0.99 for o, h, l, c in gunler))
    if direnc:
        L = direnc
        t = any(h >= L * 0.997 for o, h, l, c in gunler)
        if t:
            out.append(not any(c > L * 1.01 for o, h, l, c in gunler))
    return out


def en_yakin(d):
    ds, rs = d.get("destek") or [], d.get("direnc") or []
    return (max(ds) if ds else None), (min(rs) if rs else None)


BANT = {"XU100": 0.08, "XAUUSD": 0.10, "USDTRY": 0.06}


def temizle(R, ana_seri, hisse):
    """Gercek fiyata gore dogrulama: rapor tarihindeki kapanisa makul uzaklikta olmayan seviye ve
    hedefleri, borsada karsiligi olmayan kodlari ayiklar. Ham veri degil, dogrulanmis veri yayinlanir."""
    degisen = 0
    for r in R:
        t = r["t"] or ""
        yeni = {}
        for v, d in (r.get("seviyeler") or {}).items():
            p = ana_seri[v].kapanis(t) if v in ana_seri else None
            if not p:
                yeni[v] = d
                continue
            b = BANT[v]
            ds = [x for x in d.get("destek", []) if p * (1 - b) <= x <= p * 1.02]
            rs = [x for x in d.get("direnc", []) if p * 0.98 <= x <= p * (1 + b)]
            if ds or rs:
                yeni[v] = {k: sorted(set(x)) for k, x in (("destek", ds), ("direnc", rs)) if x}
        if yeni != (r.get("seviyeler") or {}):
            degisen += 1
        r["seviyeler"] = yeni
        if hisse:
            hs = {}
            for kod, d in (r.get("hisse_seviye") or {}).items():
                p = hisse[kod].kapanis(t) if kod in hisse else None
                if not p:
                    continue
                ds = [x for x in d.get("destek", []) if p * 0.75 <= x <= p * 1.03]
                rs = [x for x in d.get("direnc", []) if p * 0.97 <= x <= p * 1.35]
                if ds or rs:
                    hs[kod] = {"destek": ds, "direnc": rs, **({"kapanis": d["kapanis"]} if d.get("kapanis") else {})}
            r["hisse_seviye"] = hs
            hed = []
            for h in r.get("hedefler") or []:
                p = hisse[h["hisse"]].kapanis(t) if h["hisse"] in hisse else None
                if p and 0.3 * p <= h["hedef"] <= 4 * p:
                    hed.append(h)
            r["hedefler"] = hed
    return degisen


AD = {"XU100": "BIST 100", "XAUUSD": "Ons altın", "USDTRY": "Dolar/TL", "EURUSD": "EUR/USD", "BRENT": "Brent petrol", "FAIZ": "Faiz ve tahvil"}


def fmt(v):
    if v is None:
        return "—"
    s = f"{v:,.2f}" if v < 1000 else f"{v:,.0f}"
    return s.replace(",", "X").replace(".", ",").replace("X", ".")


def yz(v):
    return ("%+.1f" % v).replace(".", ",").replace("-", "−")


def odak_hesapla(r, ana_seri, hisse):
    """Raporun agirlikli ele aldigi varlik ve fiyata gore beklenen yuzde hareket (kendi cumlelerimizle)."""
    anm = dict(r.get("anmalar") or {})
    puan = dict(anm)
    for v in (r.get("seviyeler") or {}):
        puan[v] = puan.get(v, 0) + 4
    for h in r.get("hedefler") or []:
        puan[h["hisse"]] = puan.get(h["hisse"], 0) + 4
    if not puan:
        return None
    if len(r.get("hisse_seviye") or {}) >= 5 and max(puan.values()) < 6:
        return {"varlik": "HISSELER", "ad": f"{len(r['hisse_seviye'])} hisse", "yon": "yatay", "beklenen": None,
                "aciklama": f"Rapor tek bir varlığa odaklanmıyor; {len(r['hisse_seviye'])} hisse için teknik destek ve direnç seviyeleri veriyor.",
                "dagilim": []}
    v = max(puan, key=puan.get)
    ad = AD.get(v, v)
    t = r["t"] or ""
    seri = ana_seri.get(v) or hisse.get(v)
    p = seri.kapanis(t) if seri else None
    ton = r.get("ton") or 0
    o = {"varlik": v, "ad": ad, "fiyat": p, "yon": "yatay", "beklenen": None, "kaynak": None,
         "dagilim": [[AD.get(k, k), n] for k, n in sorted(anm.items(), key=lambda x: -x[1])[:5]]}
    parca = [f"Raporun ağırlıklı konusu {ad}" + (f" ({anm.get(v, 0)} kez geçiyor)." if anm.get(v) else ".")]
    hed = next((h for h in r.get("hedefler") or [] if h["hisse"] == v), None)
    metin_y = [y["yuzde"] for y in r.get("yuzdeler") or [] if y.get("varlik") == v]
    d = (r.get("seviyeler") or {}).get(v) or (r.get("hisse_seviye") or {}).get(v) or {}
    if p:
        ds = [x for x in d.get("destek", []) if x < p]
        rs = [x for x in d.get("direnc", []) if x > p]
        if ds:
            o["asagi"] = {"seviye": max(ds), "yuzde": round((max(ds) / p - 1) * 100, 2)}
        if rs:
            o["yukari"] = {"seviye": min(rs), "yuzde": round((min(rs) / p - 1) * 100, 2)}
        parca.append(f"Rapor günü kapanış {fmt(p)}.")
    if hed and p:
        o["beklenen"] = round((hed["hedef"] / p - 1) * 100, 1); o["kaynak"] = "hedef"
        tav = {"AL": "al", "TUT": "tut", "SAT": "sat"}.get(hed.get("tavsiye") or "", "")
        parca.append(f"Kurum {fmt(hed['hedef'])} TL hedef fiyat veriyor{(' ve ' + tav + ' tavsiyesi var') if tav else ''}; "
                     f"bu, kapanışa göre %{yz(o['beklenen'])} potansiyel demek.")
    elif metin_y:
        o["beklenen"] = metin_y[0]; o["kaynak"] = "metin"
        parca.append(f"Raporda {ad} için açıkça %{yz(metin_y[0])} hareket beklentisi yazıyor.")
    elif o.get("yukari") or o.get("asagi"):
        y, a = o.get("yukari"), o.get("asagi")
        if ton > 0.15 and y:
            o["beklenen"] = y["yuzde"]
        elif ton < -0.15 and a:
            o["beklenen"] = a["yuzde"]
        o["kaynak"] = "seviye"
        if y:
            parca.append(f"İlk direnç {fmt(y['seviye'])}, kapanışın %{yz(y['yuzde'])} üzerinde.")
        if a:
            parca.append(f"İlk destek {fmt(a['seviye'])}, kapanışın %{yz(a['yuzde'])} altında.")
        if o["beklenen"] is None:
            parca.append("Raporun tonu bir yönü öne çıkarmadığı için bu aralık izlenmeli.")
        else:
            parca.append("Yön, raporun genel tonuna göre seçildi.")
    if o["beklenen"] is not None:
        o["yon"] = "yukari" if o["beklenen"] > 0.2 else "asagi" if o["beklenen"] < -0.2 else "yatay"
    parca.append({True: "Genel tonu olumlu.", False: "Genel tonu temkinli."}.get(ton > 0.15 if abs(ton) > 0.15 else None, "Genel tonu nötr."))
    o["aciklama"] = " ".join(parca)
    return o


def ana():
    R = oku()
    F = json.load(open(os.path.join(KOK, "fiyatlar.json"), encoding="utf-8")) if os.path.exists(os.path.join(KOK, "fiyatlar.json")) else {}
    ana_seri = {k: Seri(F[k]) for k in ("XU100", "XAUUSD", "USDTRY") if F.get(k)}
    hisse = {k: Seri(v) for k, v in (F.get("hisse") or {}).items() if v}
    xu = ana_seri.get("XU100")
    if ana_seri:
        n = temizle(R, ana_seri, hisse)
        sys.path.insert(0, os.path.dirname(__file__))
        from toplayici import arsiv_yaz
        arsiv_yaz(R)
        print(f"[analiz] fiyat doğrulaması: {n} raporda seviye ayıklandı", flush=True)
    ana_seri = {k: Seri(F[k]) for k in AD if F.get(k)}
    for r in R:
        r["odak"] = odak_hesapla(r, ana_seri, hisse)
    if ana_seri:
        arsiv_yaz(R)
    print(f"[analiz] odak: {sum(1 for r in R if r.get('odak'))} rapor, beklenen yüzde: {sum(1 for r in R if (r.get('odak') or {}).get('beklenen') is not None)}", flush=True)

    from karne import gozlemler, karne_hesapla, YONTEM
    # geçmiş arşiv (kurum sitelerinden): yalnızca karne için, uzun fiyat geçmişiyle ve aynı temizlikten geçerek
    GK = os.path.join(KOK, "gecmis")
    RG = []
    if os.path.isdir(GK):
        for kok_, _, dosyalar in os.walk(GK):
            for f in sorted(dosyalar):
                if re.fullmatch(r"\d{4}-\d{2}\.json", f):
                    RG += json.load(open(os.path.join(kok_, f), encoding="utf-8"))
        idler = {r["id"] for r in R}
        RG = [r for r in RG if r["id"] not in idler]
    if RG and os.path.exists(os.path.join(GK, "fiyat.json")):
        FG = json.load(open(os.path.join(GK, "fiyat.json"), encoding="utf-8"))
        uzun = {k: Seri(sorted({x[0]: x for x in FG.get(k, []) + F.get(k, [])}.values())) for k in ("XU100", "XAUUSD", "USDTRY") if FG.get(k) or F.get(k)}
        uh = dict(hisse)
        for k, v in (FG.get("hisse") or {}).items():
            if v:
                uh[k] = Seri(sorted({x[0]: x for x in v + ((F.get("hisse") or {}).get(k) or [])}.values()))
        temizle(RG, uzun, uh)
        for r in RG:
            r["odak"] = odak_hesapla(r, uzun, uh)
        RG.sort(key=lambda r: r["t"] or "")
        print(f"[analiz] geçmiş arşiv: {len(RG)} rapor ({RG[0]['t'][:10]} – {RG[-1]['t'][:10]})", flush=True)
    else:
        uzun, uh = ana_seri, hisse
    rapor_say = {}
    for r in R + RG:
        rapor_say[r["kurum"]] = rapor_say.get(r["kurum"], 0) + 1
    G = gozlemler(sorted(RG + R, key=lambda r: r["t"] or ""), uzun, uh, uzun.get("XU100") or xu)
    karne = karne_hesapla(G)
    for k, n in rapor_say.items():
        karne.setdefault(k, {"skor": None, "guven": None, "kanit": "yetersiz", "toplam": None})["rapor"] = n
    yontem = YONTEM
    print(f"[analiz] karne: {len(G)} gözlem ({', '.join(f'{t} {sum(1 for g in G if g['tur'] == t)}' for t in ('seviye', 'yon', 'hedef'))}), "
          f"{sum(1 for o in karne.values() if o.get('kanit') == 'guclu')} kurumda güçlü kanıt", flush=True)
    json.dump({"guncelleme": simdi, "kurumlar": karne, "yontem": yontem}, open(os.path.join(KOK, "karne.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))

    # ---- sinyaller ----
    bugun = (R[-1]["t"] or simdi)[:10] if R else simdi[:10]
    sinir = lambda g: (dt.date.fromisoformat(bugun) - dt.timedelta(days=g)).isoformat()
    son_h, rev = {}, []
    for r in R:
        for h in r.get("hedefler") or []:
            a = (r["kurum"], h["hisse"])
            if a in son_h and abs(h["hedef"] / son_h[a] - 1) > 0.005:
                rev.append({"hisse": h["hisse"], "kurum": r["kurum"], "eski": son_h[a], "yeni": h["hedef"],
                            "degisim": round((h["hedef"] / son_h[a] - 1) * 100, 1), "t": r["t"], "url": r.get("dosya") or r.get("url")})
            son_h[a] = h["hedef"]
    rev = [x for x in rev if x["t"][:10] >= sinir(60)][::-1][:200]

    gunluk = {}
    for r in R:
        if r.get("okundu") and r.get("ton"):
            gunluk.setdefault(r["t"][:10], []).append(r["ton"])
    ton_seri = [[g, round(st.mean(v), 3), len(v)] for g, v in sorted(gunluk.items()) if g >= sinir(180)]

    ayrisma = []
    if xu and len(ton_seri) >= 1 and len(xu.g) >= 4:
        son3 = ton_seri[-3:]
        ton3 = sum(t * n for g, t, n in son3) / max(1, sum(n for g, t, n in son3))
        c = [xu.s[g][3] for g in xu.g[-4:]]
        get = (c[-1] / c[0] - 1) * 100
        if ton3 > 0.15 and get < -1.5:
            ayrisma.append({"varlik": "XU100", "mesaj": f"Kurumların tonu olumlu ({ton3:+.2f}) ama BIST 100 son 3 günde %{abs(get):.1f} düştü", "t": bugun})
        if ton3 < -0.15 and get > 1.5:
            ayrisma.append({"varlik": "XU100", "mesaj": f"Kurumların tonu temkinli ({ton3:+.2f}) ama BIST 100 son 3 günde %{get:.1f} yükseldi", "t": bugun})

    kons = {}
    for r in R:
        if (r["t"] or "")[:10] >= sinir(90):
            for h in r.get("hedefler") or []:
                kons.setdefault(h["hisse"], {})[r["kurum"]] = h["hedef"]
    konsensus = []
    for kod, m in kons.items():
        ort = st.mean(m.values())
        son = hisse[kod].s[hisse[kod].g[-1]][3] if kod in hisse and hisse[kod].g else None
        konsensus.append({"hisse": kod, "kurum": len(m), "ort": round(ort, 2), "son_fiyat": son,
                          "potansiyel": round((ort / son - 1) * 100, 1) if son else None})
    konsensus.sort(key=lambda x: (-x["kurum"], -(x["potansiyel"] or -999)))

    sk = {}
    son_gunler = sorted({(r["t"] or "")[:10] for r in R if r.get("hisse_seviye")})[-3:]
    for r in reversed(R):
        if (r["t"] or "")[:10] in son_gunler:
            for kod, d in (r.get("hisse_seviye") or {}).items():
                sk.setdefault(kod, {}).setdefault(r["kurum"], en_yakin(d))
    seviye_kons = []
    for kod, m in sk.items():
        ds = [d for d, _ in m.values() if d]; rs = [x for _, x in m.values() if x]
        seviye_kons.append({"hisse": kod, "kurum": len(m), "destek": round(st.median(ds), 2) if ds else None,
                            "direnc": round(st.median(rs), 2) if rs else None})
    seviye_kons.sort(key=lambda x: (-x["kurum"], x["hisse"]))

    json.dump({"guncelleme": simdi, "revizyonlar": rev, "ton_seri": ton_seri, "ayrisma": ayrisma,
               "konsensus": konsensus, "seviye_konsensus": seviye_kons},
              open(os.path.join(KOK, "sinyaller.json"), "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    yakin = (dt.date.today() - dt.timedelta(days=30)).isoformat()
    RB = sorted(R + [r for r in RG if (r["t"] or "") >= yakin], key=lambda r: r["t"] or "")  # kurum sitelerinden gelen yeni raporlar da
    gunluk_yaz(RB, F, ana_seri, hisse, rev, konsensus, ayrisma, karne)
    uyari_yaz(RB, karne, rev, seviye_kons)
    kalite_yaz(R, karne)
    olcum = sum((v.get("toplam") or {}).get("n", 0) for v in karne.values())
    print(f"[analiz] BİTTİ: {len(karne)} kurum, {olcum} ölçülen tahmin, {len(rev)} revizyon, {len(konsensus)} hisse konsensüsü, "
          f"{len(seviye_kons)} hisse seviye konsensüsü, {len(ayrisma)} ayrışma uyarısı", flush=True)


HEDEF_VARLIK = {"XAUUSD": ("Ons altın", "$"), "XU100": ("BIST 100", ""), "USDTRY": ("Dolar/TL", "₺")}


def ek(n):
    """Sayidan sonra iyelik eki: 8'i, 2'si, 3'u..."""
    n = int(n)
    if n == 0:
        return "'ı"
    son = n % 10
    if son:
        return {1: "'i", 2: "'si", 3: "'ü", 4: "'ü", 5: "'i", 6: "'sı", 7: "'si", 8: "'i", 9: "'u"}[son]
    onlar = (n // 10) % 10
    if onlar:
        return {1: "'u", 2: "'si", 3: "'u", 4: "'ı", 5: "'si", 6: "'ı", 7: "'i", 8: "'i", 9: "'ı"}[onlar]
    return "'ü"


def gunun_cumlesi(v, d):
    ad = HEDEF_VARLIK[v][0]
    o = d["oylama"]; n = o["yukari"] + o["yatay"] + o["asagi"]
    if not n and not d.get("medyan_destek"):
        return f"Bugün {ad} hakkında yön bildiren kurum raporu yok."
    parca = []
    if n == 1:
        tek = "yukarı" if o["yukari"] else "aşağı" if o["asagi"] else "yatay"
        parca.append(f"Yön bildiren tek kurum {tek} bekliyor.")
    elif n:
        y, a = o["yukari"], o["asagi"]
        if y and not a:
            parca.append(f"Yön bildiren {n} kurumun " + ("tamamı" if y == n else f"{y}{ek(y)}") + " yukarı bekliyor; aşağı diyen yok.")
        elif a and not y:
            parca.append(f"Yön bildiren {n} kurumun " + ("tamamı" if a == n else f"{a}{ek(a)}") + " aşağı bekliyor; yukarı diyen yok.")
        elif not y and not a:
            parca.append(f"Yön bildiren {n} kurum yatay bir seyir bekliyor.")
        else:
            bas = "yükseliş" if y > a else "düşüş" if a > y else None
            parca.append(f"Yön bildiren {n} kurumun {y}{ek(y)} yukarı, {a}{ek(a)} aşağı bekliyor" +
                         (f"; ağırlık {bas} tarafında." if bas else "; görüşler dengeli."))
    K = d.get("kurum") or 0
    if K > n:
        if parca:
            parca[0] = re.sub(r"^Yön bildiren \d+ kurumun ", "Bunların ", parca[0]).replace("Yön bildiren tek kurum", "O kurum").replace(
                f"Yön bildiren {n} kurum yatay", "Hepsi yatay")
        parca.insert(0, f"{ad} hakkında rapor yazan {K} kurumdan {n}{ek(n)} net bir yön bildirdi." if n else
                     f"{ad} hakkında rapor yazan {K} kurumdan hiçbiri net bir yön bildirmedi.")
    if d.get("medyan_destek") and d.get("medyan_direnc"):
        parca.append(f"Kurumların ortak aralığı {fmt(d['medyan_destek'])} destek ile {fmt(d['medyan_direnc'])} direnç arası.")
    elif d.get("medyan_destek"):
        parca.append(f"Ortak destek {fmt(d['medyan_destek'])}.")
    return " ".join(parca)


def llm_cumle(v, d):
    """Gemini varsa gunun cumlesini sadece hesaplanmis olgulardan, kendi cumlesiyle yazdirir."""
    anahtar = os.environ.get("GEMINI_API_KEY")
    if not anahtar:
        return None
    sys.path.insert(0, os.path.dirname(__file__))
    import httpx
    from cikar import model_sec
    olgular = {"varlik": HEDEF_VARLIK[v][0], "fiyat": d.get("fiyat"), "gunluk_degisim_yuzde": d.get("degisim"),
               "kurum_oylamasi": d["oylama"], "ortak_destek": d.get("medyan_destek"), "ortak_direnc": d.get("medyan_direnc"),
               "one_cikan_konular": [k for k, _ in d.get("konular", [])[:4]],
               "kurum_ozetleri": [g.get("ozet") for g in d.get("gorusler", []) if g.get("ozet")][:6]}
    istem = ("Aşağıdaki olgulardan bir yatırımcının sabah okuyacağı en fazla 2 cümlelik, sade Türkçe bir günlük özet yaz. "
             "Yalnızca verilen sayıları kullan, yeni sayı uydurma, tavsiye verme ('al', 'sat' deme), kurum adı verme. "
             "Olgular: " + json.dumps(olgular, ensure_ascii=False))
    try:
        r = httpx.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model_sec(anahtar)}:generateContent?key={anahtar}",
                       json={"contents": [{"parts": [{"text": istem}]}], "generationConfig": {"temperature": 0.2, "maxOutputTokens": 200}}, timeout=60)
        if r.status_code != 200:
            return None
        t = r.json()["candidates"][0]["content"]["parts"][0]["text"].strip()
        izinli = {round(float(x), 2) for x in re.findall(r"\d+(?:\.\d+)?", json.dumps(olgular))}
        for n in re.findall(r"\d+(?:[.,]\d+)*", t):
            val = float(n.replace(".", "").replace(",", ".")) if re.search(r"\.\d{3}", n) else float(n.replace(",", "."))
            if round(val, 2) not in izinli and not any(abs(val - i) < 0.6 for i in izinli):
                return None
        return t[:400]
    except Exception:
        return None


GRUP_V = {"XAUUSD": "altin", "USDTRY": "doviz", "XU100": "borsa"}


def kurum_guven(karne, k, v):
    """Kurumun o varlık grubundaki güvenilirliği (yeterli gözlem yoksa genel güvenilirlik), gözlem sayısıyla."""
    o = karne.get(k) or {}
    g = (o.get("gruplar") or {}).get(GRUP_V.get(v, "borsa")) or {}
    if (g.get("n") or 0) >= 20:
        return g.get("guven"), g["n"]
    t = o.get("toplam") or {}
    return (o.get("guven"), t.get("n") or 0) if (t.get("n") or 0) >= 20 else (None, t.get("n") or 0)


def uyari_yaz(R, karne, rev, seviye_kons):
    """Önemli değişiklikler: güvenilir kurumun görüş değişikliği, hedef revizyonu, çok kurumun aynı seviyede buluşması."""
    sinir = (dt.date.today() - dt.timedelta(days=30)).isoformat()
    son = {}
    out = []
    for r in sorted([r for r in R if (r["t"] or "") >= sinir], key=lambda r: r["t"] or ""):
        o = r.get("odak") or {}
        v, yon = o.get("varlik"), o.get("yon")
        if not v or yon not in ("yukari", "asagi"):
            continue
        onceki = son.get((r["kurum"], v))
        gv, n = kurum_guven(karne, r["kurum"], v)
        if onceki and onceki[0] != yon and gv is not None and gv >= 60:
            out.append({"t": r["t"], "tur": "gorus", "kurum": r["kurum"], "varlik": v, "onceki": onceki[0], "yeni": yon, "guven": gv, "id": r["id"], "url": r.get("dosya") or r.get("url"),
                        "metin": f"{r['kurum']} ({v}) görüşünü {'yukarıdan aşağıya' if yon == 'asagi' else 'aşağıdan yukarıya'} çevirdi"})
        son[(r["kurum"], v)] = (yon, r["t"])
    for x in (rev or [])[:10]:
        gv, _ = kurum_guven(karne, x.get("kurum", ""), x.get("hisse", ""))
        out.append({"t": x.get("t") or x.get("tarih") or "", "tur": "revizyon", "kurum": x.get("kurum"), "varlik": x.get("hisse"), "guven": gv,
                    "metin": f"{x.get('kurum')} {x.get('hisse')} hedefini {x.get('eski')} → {x.get('yeni')} olarak revize etti"})
    for x in (seviye_kons or [])[:5]:
        if x["kurum"] >= 3:
            out.append({"t": simdi, "tur": "seviye", "varlik": x["hisse"], "metin": f"{x['kurum']} kurum {x['hisse']} için benzer seviye veriyor: "
                        f"destek {x['destek']}, direnç {x['direnc']}"})
    out.sort(key=lambda x: x["t"] or "", reverse=True)
    json.dump({"guncelleme": simdi, "uyarilar": out[:20]}, open(os.path.join(KOK, "uyarilar.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))


def kalite_yaz(R, karne):
    """Veri kalitesi: güncel akışta kurum başına okunan/sayısal veri çıkan rapor oranı; geçmiş arşivde kaynak başına durum."""
    kur = {}
    for r in R:
        k = kur.setdefault(r["kurum"], {"rapor": 0, "okundu": 0, "sayisal": 0})
        k["rapor"] += 1; k["okundu"] += bool(r.get("okundu"))
        k["sayisal"] += bool(r.get("seviyeler") or r.get("hedefler") or r.get("hisse_seviye") or (r.get("odak") or {}).get("yon") in ("yukari", "asagi"))
    arsiv = {}
    G = os.path.join(KOK, "gecmis")
    if os.path.isdir(G):
        for ad in sorted(os.listdir(G)):
            y = os.path.join(G, ad, "durum.json")
            if os.path.exists(y):
                d = json.load(open(y, encoding="utf-8"))
                say = {}
                for v in d.get("bitti", {}).values():
                    say[v] = say.get(v, 0) + 1
                arsiv[ad] = {"toplam": len(d.get("liste") or []), **say}
        if os.path.exists(os.path.join(G, "durum.json")):
            say = {}
            for v in json.load(open(os.path.join(G, "durum.json"), encoding="utf-8")).get("bitti", {}).values():
                say[v] = say.get(v, 0) + 1
            arsiv["isyatirim"] = {"toplam": sum(say.values()), **say}
    json.dump({"guncelleme": simdi, "akis": kur, "arsiv": arsiv}, open(os.path.join(KOK, "kalite.json"), "w", encoding="utf-8"),
              ensure_ascii=False, separators=(",", ":"))


def gunluk_yaz(R, F, ana_seri, hisse, rev, konsensus, ayrisma, karne=None):
    karne = karne or {}
    yol = os.path.join(KOK, "gunluk.json")
    eski = json.load(open(yol, encoding="utf-8")) if os.path.exists(yol) else {}
    out = {"guncelleme": simdi, "varliklar": {}}
    gunler = sorted({(r["t"] or "")[:10] for r in R}, reverse=True)
    for v, (ad, birim) in HEDEF_VARLIK.items():
        satir = F.get(v) or []
        d = {"ad": ad, "birim": birim}
        if satir:
            d["fiyat"] = satir[-1][4]
            d["degisim"] = round((satir[-1][4] / satir[-2][4] - 1) * 100, 2) if len(satir) > 1 else None
            d["seri"] = [[x[0], x[4]] for x in satir[-90:]]
        ilgili = []
        for g in gunler[:3]:
            ilgili += [r for r in R if (r["t"] or "")[:10] == g and ((r.get("odak") or {}).get("varlik") == v or v in (r.get("seviyeler") or {}))]
            if len({r["kurum"] for r in ilgili}) >= 4:
                break
        son = {}
        for r in sorted(ilgili, key=lambda r: r["t"] or "", reverse=True):
            son.setdefault(r["kurum"], r)
        oy = {"yukari": 0, "yatay": 0, "asagi": 0}
        ds, rs, konu, gor = [], [], {}, []
        for k, r in son.items():
            o = r.get("odak") or {}
            if o.get("varlik") == v and o.get("yon") in oy and o.get("beklenen") is not None:
                oy[o["yon"]] += 1
            lv = (r.get("seviyeler") or {}).get(v) or {}
            a, b = en_yakin(lv)
            if a: ds.append(a)
            if b: rs.append(b)
            for e in r.get("etiketler") or []:
                konu[e] = konu.get(e, 0) + 1
            gv, _n = kurum_guven(karne, k, v)
            gor.append({"id": r["id"], "url": r.get("dosya") or r.get("url"), "kurum": k, "t": r["t"], "baslik": r["baslik"], "guven": gv, "yon": o.get("yon") if o.get("varlik") == v else None,
                        "beklenen": o.get("beklenen") if o.get("varlik") == v else None, "aciklama": o.get("aciklama"), "ozet": r.get("ozet")})
        sinir14 = (dt.date.today() - dt.timedelta(days=14)).isoformat()
        gson = {}
        for r in R:  # güvenilir kurumların son 14 gündeki en güncel görüşü
            o = r.get("odak") or {}
            if (r["t"] or "") >= sinir14 and o.get("varlik") == v and o.get("yon") in ("yukari", "asagi"):
                gv_, _ = kurum_guven(karne, r["kurum"], v)
                if gv_ is not None and gv_ >= 60:
                    gson[r["kurum"]] = (r["kurum"], o["yon"], gv_, r["t"][:10], r["id"], r.get("dosya") or r.get("url"))
        gvn = list(gson.values())
        agir = {"yukari": round(sum((x[2] - 50) / 50 for x in gvn if x[1] == "yukari"), 2),
                "asagi": round(sum((x[2] - 50) / 50 for x in gvn if x[1] == "asagi"), 2),
                "kurumlar": [{"kurum": a, "yon": b, "guven": c, "t": t_, "id": i_, "url": u_} for a, b, c, t_, i_, u_ in sorted(gvn, key=lambda x: -x[2])]}
        d.update({"oylama": oy, "guvenilir_oylama": agir, "kurum": len(son), "medyan_destek": round(st.median(ds), 2) if ds else None,
                  "medyan_direnc": round(st.median(rs), 2) if rs else None,
                  "konular": sorted(konu.items(), key=lambda x: -x[1])[:6],
                  "gorusler": sorted(gor, key=lambda g: (g["beklenen"] is not None, bool(g.get("ozet")), g["t"] or ""), reverse=True)[:8],
                  "tarih": (ilgili[0]["t"] or "")[:10] if ilgili else None})
        temel = gunun_cumlesi(v, d)
        onceki = (eski.get("varliklar") or {}).get(v) or {}
        imza = json.dumps([d["oylama"], d["medyan_destek"], d["medyan_direnc"], d["tarih"], d.get("kurum"), "v3"])
        if onceki.get("imza") == imza and onceki.get("cumle"):
            d["cumle"], d["cumle_kaynak"] = onceki["cumle"], onceki.get("cumle_kaynak", "kural")
        else:
            lc = llm_cumle(v, d)
            d["cumle"], d["cumle_kaynak"] = (lc, "yz") if lc else (temel, "kural")
            o_ = d["oylama"]; n_ = o_["yukari"] + o_["yatay"] + o_["asagi"]
            if lc and (d.get("kurum") or 0) > n_:  # yapay zekâ cümlesine de toplam kurum sayısını ekle
                d["cumle"] = temel.split(". ")[0] + ". " + lc
        d["imza"] = imza
        out["varliklar"][v] = d
    if F.get("XAUUSD") and F.get("USDTRY"):
        ons, kur = F["XAUUSD"], {x[0]: x[4] for x in F["USDTRY"]}
        gram = [[x[0], round(x[4] * kur[x[0]] / 31.1035, 2)] for x in ons if x[0] in kur][-90:]
        if len(gram) > 1:
            out["varliklar"]["XAUUSD"]["gram"] = {"fiyat": gram[-1][1], "degisim": round((gram[-1][1] / gram[-2][1] - 1) * 100, 2), "seri": gram}
    tah = {}
    try:
        pk = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "finans-analiz", "data", "baglam.json")))["doviz"]["pka"]["kur"]
        anket = {round(x[k], 2) for x in pk for k in ("simdi", "onceki")}
    except Exception:
        anket = set()
    for r in sorted(R, key=lambda r: r["t"] or "", reverse=True):
        if (r["t"] or "")[:10] < (dt.date.fromisoformat(gunler[0]) - dt.timedelta(days=90)).isoformat() if gunler else True:
            continue
        for x in r.get("dolar_tahmin") or []:
            if round(x["deger"], 2) in anket: continue  # raporda TCMB anketi aktarılmış, kurum tahmini değil
            tah.setdefault((r["kurum"], x["ufuk"]), {"kurum": r["kurum"], "ufuk": x["ufuk"], "deger": x["deger"], "t": r["t"], "id": r["id"]})
    out["dolar_tahminleri"] = sorted(tah.values(), key=lambda x: x["t"], reverse=True)[:20]
    son7 = [x for x in rev if x["t"][:10] >= (dt.date.fromisoformat(gunler[0]) - dt.timedelta(days=7)).isoformat()] if gunler else []
    out["borsa"] = {"yukselen": sorted([x for x in son7 if x["degisim"] > 0], key=lambda x: -x["degisim"])[:8],
                    "dusen": sorted([x for x in son7 if x["degisim"] < 0], key=lambda x: x["degisim"])[:8],
                    "potansiyel": [k for k in konsensus if k.get("potansiyel") is not None][:12], "ayrisma": ayrisma,
                    "hisseler": sorted(hisse.keys())}
    json.dump(out, open(yol, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(f"[analiz] günlük özet: " + ", ".join(f"{k} {v['kurum']} kurum/{v['cumle_kaynak']}" for k, v in out["varliklar"].items()), flush=True)


if __name__ == "__main__":
    ana()
