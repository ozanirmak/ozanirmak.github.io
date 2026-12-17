"""Rapor metni ve tablolarindan kurala dayali (token harcamadan) sayisal sinyal cikarimi.
Her sayi metinde/tabloda gectigi icin uydurma riski yoktur."""
import re

TAVSIYE = [("endeks üstü", "AL"), ("endeks ustu", "AL"), ("endekse paralel", "TUT"), ("endeks altı", "SAT"),
           ("endeks alti", "SAT"), ("güçlü al", "AL"), ("al", "AL"), ("tut", "TUT"), ("nötr", "TUT"),
           ("sat", "SAT"), ("ağırlık artır", "AL"), ("ağırlık azalt", "SAT"), ("eü", "AL"), ("ep", "TUT"), ("ea", "SAT")]
YASAK = set("BIST TCMB ABD TÜFE TUFE ÜFE VIOP VİOP USD EUR TRY GBP FED ECB IMF OECD PPK KAP SPK BDDK EFT HFT ETF "
            "XU100 XU030 XBANK XUSIN GSYH GSYİH PMI CDS YBB YOY QOQ FAVÖK FAVOK NET TL MN MLR MİLYON MİLYAR DAX "
            "NASDAQ BRENT WTI ONS OPEC FAİZ FAIZ CAD JPY CHF RUB CNY IPO TEFAS HEDEF FİYAT TAVSİYE HİSSE HISSE "
            "PİVOT PIVOT DESTEK DİRENÇ KAPANIŞ ENDEKS TOPLAM ORTALAMA".split())
# varlik: (cumle/baglam deseni, haric deseni, alt, ust, sart deseni)
VARLIK = {
    "XU100": (r"bist|xu100|borsa istanbul|endeks", r"viop|xu030|bist[ -]?30\b|vadeli|dax|dow|nasdaq|s&p|nikkei|ftse|stoxx|dolar endeks|dxy|euro|eur/", 5000, 60000, None),
    "XAUUSD": (r"\bons\b|xau|altın", r"gram|gr\.|tl/gr|çeyrek|gümüş", 1500, 9000, r"dolar|\$|usd|\bons\b|xau"),
    "USDTRY": (r"usd/?try|dolar/?tl|usd/?tl|dolar|kur", r"euro|eur/|eur |parite|dxy|endeks", 20, 90, r"tl|try|türk lirası|kur"),
}
TON_POZ = r"olumlu|pozitif|yükseliş|toparlan|güçlü|iyileş|alım iştah|rekor|artış|destekleyici"
TON_NEG = r"olumsuz|negatif|düşüş|zayıf|baskı|gerile|kayıp|endişe|belirsizlik"
NUM = r"\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?"
KOD = r"[A-ZÇĞİÖŞÜ]{4,6}"


def sayi(s):
    s = (s or "").strip().replace("₺", "").replace("TL", "").strip()
    if re.fullmatch(r"\d{1,3}(\.\d{3})+(,\d+)?", s):
        s = s.replace(".", "").replace(",", ".")
    elif re.fullmatch(r"\d+,\d+", s):
        s = s.replace(",", ".")
    elif re.fullmatch(r"\d{1,3}(,\d{3})+(\.\d+)?", s):
        s = s.replace(",", "")
    try:
        return float(s)
    except ValueError:
        return None


def sayi_ar(s, lo, hi):
    """Aralikta anlamli olan yorumu secer (10,930 -> 10930 veya 10.93)."""
    v = sayi(s)
    if v is not None and lo <= v <= hi:
        return v
    for alt in (s.replace(",", ""), s.replace(".", "").replace(",", ".")):
        w = sayi(alt)
        if w is not None and lo <= w <= hi:
            return w
    return None


def yasal_kes(metin):
    """Yasal uyari, cerez politikasi vb. bolumleri atar."""
    m = re.search(r"yasal uyar|uyarı notu|sorumluluk reddi|disclaimer|yatırım danışmanlığı kapsamında|çerez politika|kişisel verilerin korunması",
                  metin, re.I)
    return metin[:m.start()] if m and m.start() > len(metin) * 0.25 else metin


def cumleler(metin):
    metin = re.sub(r"-\n(?=[a-zçğıöşü])", "", metin)
    metin = re.sub(r"\s*\n\s*", " ", metin)
    metin = re.sub(r"[ \t]+", " ", metin)
    return [c.strip() for c in re.split(r"(?<=[.!?;])\s+(?=[A-ZÇĞİÖŞÜ0-9•▪\-])", metin) if len(c.strip()) > 12]


def _ata(c, lo, hi, out_d):
    lc = c.lower()
    kels = [(m.start(), m.end(), "destek" if m.group().startswith("destek") else "direnc")
            for m in re.finditer(r"destek|diren[çc]", lc)]
    nums = [(m.start(), sayi_ar(m.group(), lo, hi)) for m in re.finditer(NUM, c)]
    used = set()
    for i, (s, e, tip) in enumerate(kels):
        onceki = kels[i - 1][1] if i else 0
        sonraki = kels[i + 1][0] if i + 1 < len(kels) else len(c)
        sec = [(p, v) for p, v in nums if onceki <= p < s and p not in used and v and lo <= v <= hi and s - p < 120]
        if not sec:
            sec = [(p, v) for p, v in nums if e <= p < sonraki and p not in used and v and lo <= v <= hi and p - e < 120]
        for p, v in sec:
            used.add(p)
            out_d[tip].add(v)


def seviyeler(cl):
    out = {}
    for i, c in enumerate(cl):
        lc = c.lower()
        if "destek" not in lc and "diren" not in lc:
            continue
        baglam = " ".join(cl[max(0, i - 4): i + 1]).lower()
        for kod, (pat, haric, lo, hi, sart) in VARLIK.items():
            kaynak = lc if re.search(pat, lc) else (baglam if re.search(pat, baglam) else None)
            if not kaynak or re.search(haric, lc):
                continue
            if sart and not re.search(sart, baglam):
                continue
            d = out.setdefault(kod, {"destek": set(), "direnc": set()})
            _ata(c, lo, hi, d)
    res = {}
    for k, d in out.items():
        tum = sorted(d["destek"] | d["direnc"])
        if not tum:
            continue
        med = tum[len(tum) // 2]
        temiz = {t: sorted(x for x in v if abs(x - med) <= med * 0.15) for t, v in d.items()}
        temiz = {t: v for t, v in temiz.items() if v}
        if temiz:
            res[k] = temiz
    return res


def tavsiye_bul(s):
    s = (s or "").lower().strip()
    for kel, t in TAVSIYE:
        if re.search(r"(?<![a-zçğıöşü])" + kel + r"(?![a-zçğıöşü])", s):
            return t
    return None


def hedefler(cl):
    res = {}
    for c in cl:
        lc = c.lower()
        if "hedef" not in lc:
            continue
        kodlar = [k for k in re.findall(r"\b" + KOD + r"\b", c) if k not in YASAK]
        if not kodlar:
            continue
        m = re.search(r"hedef(?:\s+fiyat\w*)?[^0-9]{0,40}?(" + NUM + r")\s*(?:TL|₺)", c, re.I)
        if not m:
            continue
        v = sayi(m.group(1))
        if not v or v <= 0 or v > 100000:
            continue
        res.setdefault(kodlar[0], {"hisse": kodlar[0], "hedef": v, "tavsiye": tavsiye_bul(lc)})
    return list(res.values())


def _hucre(v):
    return re.sub(r"\s+", " ", str(v or "")).strip()


def tablolar_coz(tablolar):
    """Tablolardan hisse bazli destek/direnc, hedef fiyat/tavsiye ve BIST 100 seviyeleri."""
    hs, hed, xu = {}, {}, {"destek": set(), "direnc": set()}
    for t in tablolar:
        rows = [[_hucre(v) for v in r] for r in t if r]
        if len(rows) < 2:
            continue
        duz = " ".join(" ".join(r) for r in rows[:3]).lower()
        # 1) baslik satiri bul
        bas_i, bas, en = None, None, 1
        for i, r in enumerate(rows[:5]):
            lr = [x.lower() for x in r]
            puan = sum(bool(re.search(r"destek|diren|hedef|tavsiye|kapan", x)) for x in lr)
            if puan > en or (puan >= 1 and any(re.search(r"hedef", x) for x in lr) and en <= 1 and bas is None):
                bas_i, bas, en = i, lr, puan
        if bas is not None:
            d_col = [j for j, x in enumerate(bas) if "destek" in x]
            r_col = [j for j, x in enumerate(bas) if "diren" in x]
            h_col = [j for j, x in enumerate(bas) if "hedef" in x]
            t_col = [j for j, x in enumerate(bas) if "tavsiye" in x or "öneri" in x or "görüş" in x]
            k_col = [j for j, x in enumerate(bas) if "kapan" in x or x == "son" or "fiyat" == x]
            for r in rows[bas_i + 1:]:
                if not r:
                    continue
                ilk = r[0]
                km = re.match(r"(" + KOD + r")\b\s*(" + NUM + r")?", ilk)
                if not km or km.group(1) in YASAK:
                    continue
                kod = km.group(1)
                kap = sayi(km.group(2)) if km.group(2) else None
                if kap is None and k_col and k_col[0] < len(r):
                    kap = sayi(r[k_col[0]])
                al = lambda cols: [v for v in (sayi(r[j].split(" ")[0]) for j in cols if j < len(r)) if v and v > 0]
                ds, rs = al(d_col), al(r_col)
                if kap:
                    ds = [v for v in ds if 0.5 * kap <= v <= kap * 1.02]
                    rs = [v for v in rs if kap * 0.98 <= v <= kap * 2]
                if ds or rs:
                    hs[kod] = {"destek": sorted(set(ds), reverse=True), "direnc": sorted(set(rs)), **({"kapanis": kap} if kap else {})}
                if h_col and h_col[0] < len(r):
                    v = sayi(r[h_col[0]].split(" ")[0])
                    if v and 0 < v < 100000 and (not kap or 0.3 * kap <= v <= 4 * kap):
                        hed[kod] = {"hisse": kod, "hedef": v,
                                    "tavsiye": tavsiye_bul(r[t_col[0]]) if t_col and t_col[0] < len(r) else None}
        # 2) BIST 100 'Dirençler/Destekler' satirlari
        if "bist" in duz and ("100" in duz or "xu100" in duz):
            for r in rows:
                etk = r[0].lower() if r else ""
                tip = "destek" if etk.startswith("destek") else "direnc" if etk.startswith("diren") else None
                if tip:
                    for x in r[1:]:
                        v = sayi_ar(x, 5000, 60000)
                        if v:
                            xu[tip].add(v)
    xu = {t: sorted(v) for t, v in xu.items() if v}
    return hs, list(hed.values()), xu


def ton(metin):
    lc = metin.lower()
    p, n = len(re.findall(TON_POZ, lc)), len(re.findall(TON_NEG, lc))
    return round((p - n) / (p + n), 2) if p + n >= 3 else 0.0


def etiketler(metin):
    lc = metin.lower()
    t = []
    for ad, pat in [("BIST", r"bist|borsa istanbul"), ("Altın", r"\baltın\b|altın fiyat|xau|\bons\b"), ("Dolar/TL", r"usd/?try|dolar"),
                    ("Faiz", r"faiz|ppk"), ("Enflasyon", r"enflasyon|tüfe"), ("Petrol", r"brent|petrol"),
                    ("Fed", r"\bfed\b|fomc"), ("Tahvil", r"tahvil|eurobond")]:
        if len(re.findall(pat, lc)) >= 2:
            t.append(ad)
    return t


ANMA = {"XU100": r"bist|xu100|borsa istanbul|hisse piyasa", "XAUUSD": r"\baltın\b|altın fiyat|altın piyasa|\bons\b|xau|değerli maden",
        "USDTRY": r"dolar/tl|usd/?try|dolar/türk|dolar kuru|\bkur\b", "EURUSD": r"eur/?usd|parite|euro/dolar",
        "BRENT": r"brent|petrol", "FAIZ": r"faiz|tahvil|ppk|getiri eğrisi"}
YUZDE_KEL = r"bekl|potansiyel|öngör|tahmin|hedefl|olası|ebil|abil|ecek|acak|iskonto"


def anmalar(metin, cl):
    lc = metin.lower()
    a = {k: len(re.findall(p, lc)) for k, p in ANMA.items()}
    kodlar = {}
    for k in re.findall(r"\b" + KOD + r"\b", metin):
        if k not in YASAK:
            kodlar[k] = kodlar.get(k, 0) + 1
    for k, n in sorted(kodlar.items(), key=lambda x: -x[1])[:5]:
        if n >= 2:
            a[k] = n
    return {k: v for k, v in a.items() if v}


def yuzde_beklenti(cl):
    """'%12 yukselis potansiyeli', 'yuzde 3 gerileme' gibi acik yuzde beklentileri (varlik baglamiyla)."""
    out = []
    for c in cl:
        lc = c.lower()
        if not re.search(YUZDE_KEL, lc):
            continue
        for m in re.finditer(r"(?:%\s?|yüzde\s)(\d{1,2}(?:[.,]\d{1,2})?)|(\d{1,2}(?:[.,]\d{1,2})?)\s?%", lc):
            v = sayi(m.group(1) or m.group(2))
            if v is None or v == 0 or v > 60:
                continue
            pencere = lc[max(0, m.start() - 60): m.end() + 60]
            if not re.search(YUZDE_KEL, pencere):
                continue
            if re.search(r"(etti|ettik|oldu|gösterdi|kapattı|tamamladı|geriledi|yükseldi|düştü|kazandı|kaybetti)\b", pencere):
                continue  # gecmis hareket, beklenti degil
            neg = re.search(r"düş|geril|kayb|iskonto|aşağı", pencere) and not re.search(r"yüksel|artış|kazan|potansiyel", pencere)
            varlik = next((k for k, p in ANMA.items() if re.search(p, lc)), None)
            kodm = [k for k in re.findall(r"\b" + KOD + r"\b", c) if k not in YASAK]
            out.append({"varlik": kodm[0] if kodm else varlik, "yuzde": -v if neg else v})
    return out[:12]


def dolar_tahmin(cl):
    """'2027 yil sonu dolar/TL tahminimiz 52,40' gibi ileriye donuk kur tahminleri."""
    out = []
    for c in cl:
        lc = c.lower()
        if not re.search(r"dolar|usd|kur", lc) or not re.search(r"tahmin|beklenti|öngör|bekliyoruz|projeksiyon", lc):
            continue
        uf = re.search(r"(20\d\d)\s*(?:yıl\s*sonu|yılsonu|sonu|sonunda)|(\d{1,2})\s*ay\s*sonra|yıl\s*sonu", lc)
        if not uf or re.search(r"euro|eur/|sepet|parite", lc):
            continue
        ufuk = f"{uf.group(1)} sonu" if uf.group(1) else f"{uf.group(2)} ay sonra" if uf.group(2) else "yıl sonu"
        for m in re.finditer(NUM, c):
            v = sayi(m.group())
            if v and 30 <= v <= 150 and not re.match(r"20\d\d$", m.group()):
                out.append({"ufuk": ufuk, "deger": v})
                break
    return out[:4]


def cikar(metin, tablolar=None):
    metin = yasal_kes(metin)
    cl = cumleler(metin)
    sev = seviyeler(cl)
    hed = {h["hisse"]: h for h in hedefler(cl)}
    hs, thed, xu = tablolar_coz(tablolar or [])
    for h in thed:
        hed.setdefault(h["hisse"], h)
    if xu:
        d = sev.setdefault("XU100", {})
        for t, v in xu.items():
            d[t] = sorted(set(d.get(t, [])) | set(v))
    return {"seviyeler": sev, "hedefler": list(hed.values()), "hisse_seviye": hs, "ton": ton(metin), "etiketler": etiketler(metin),
            "anmalar": anmalar(metin, cl), "yuzdeler": yuzde_beklenti(cl), "dolar_tahmin": dolar_tahmin(cl)}


# ---- Istege bagli yapay zeka katmani (GEMINI_API_KEY varsa calisir) ----
_MODEL = None
_ADAYLAR = []
_BITEN = set()


class KotaBitti(RuntimeError):
    pass


def model_sec(anahtar):
    """Hesapta acik olan en yeni 'flash' modelini secer (model adlari zamanla degisiyor)."""
    global _MODEL
    import os, httpx
    if _MODEL:
        return _MODEL
    if os.environ.get("GEMINI_MODEL"):
        _MODEL = os.environ["GEMINI_MODEL"]
        return _MODEL
    j = httpx.get(f"https://generativelanguage.googleapis.com/v1beta/models?key={anahtar}&pageSize=200", timeout=30).json()
    adaylar = [m["name"].split("/")[-1] for m in j.get("models", [])
               if "generateContent" in m.get("supportedGenerationMethods", []) and "flash" in m["name"]
               and not re.search(r"image|tts|audio|live|thinking|exp", m["name"])]
    def anahtar_f(n):
        v = re.findall(r"(\d+(?:\.\d+)?)", n)
        return ("lite" not in n, float(v[0]) if v else 0, "preview" not in n, "latest" in n)
    adaylar.sort(key=anahtar_f, reverse=True)
    # en yeni model ucretsiz kotada cok kisitli; ikinci en yeni flash daha genis kota ve daha az 503 verir
    tam = [a for a in adaylar if "lite" not in a]
    lite = [a for a in adaylar if "lite" in a]
    _ADAYLAR[:] = (tam[1:] + tam[:1] if len(tam) > 1 else tam) + lite  # kota bitince sırayla diğer modellere geçilir
    _MODEL = _ADAYLAR[0] if _ADAYLAR else "gemini-flash-latest"
    print(f"  Gemini modeli: {_MODEL} (adaylar: {', '.join(adaylar[:4])})", flush=True)
    return _MODEL


def llm_cikar(metin, anahtar, model=None):
    """Yalnizca anahtar kelime gecen cumleleri gonderir (token tasarrufu).
    Donen her sayi metinde aynen geciyorsa kabul edilir (uydurma korumasi)."""
    import json, httpx
    metin = yasal_kes(metin)
    secili = [c for c in cumleler(metin) if re.search(r"hedef|destek|diren|tavsiye|beklenti|öneri", c, re.I)]
    parca = "\n".join(secili)[:6000]
    if len(parca) < 1500:  # bülten/strateji raporu: anahtar cümle az, özet için metnin başını da ekle
        parca = (parca + "\n" + " ".join(cumleler(metin))[:6000 - len(parca)]).strip()
    if len(parca) < 200:
        return {}
    sema = {"type": "OBJECT", "properties": {
        "ozet": {"type": "STRING"},
        "hedefler": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
            "hisse": {"type": "STRING"}, "hedef": {"type": "NUMBER"}, "tavsiye": {"type": "STRING", "enum": ["AL", "TUT", "SAT", "YOK"]}},
            "required": ["hisse", "hedef"]}},
        "seviyeler": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
            "varlik": {"type": "STRING", "enum": list(VARLIK)}, "tip": {"type": "STRING", "enum": ["destek", "direnc"]},
            "deger": {"type": "NUMBER"}}, "required": ["varlik", "tip", "deger"]}}}, "required": ["ozet"]}
    istem = ("Aşağıdaki Türkçe aracı kurum raporu parçasından yalnızca açıkça yazılmış verileri çıkar. "
             "hedefler: BIST hisse kodu, TL hedef fiyat ve tavsiye (Al/Endeks Üstü=AL, Tut/Nötr/Endekse Paralel=TUT, Sat/Endeks Altı=SAT, belirtilmemişse YOK). "
             "seviyeler: XU100 (BIST 100), XAUUSD (ons altın, dolar), USDTRY için destek/direnç. Metinde olmayan sayı yazma. "
             "ozet: raporun ana görüşünü kendi cümlenle en fazla 25 kelimeyle yaz, metinden cümle kopyalama.\n\n" + parca)
    import time
    global _MODEL
    model = model or model_sec(anahtar)
    for deneme in range(3 + len(_ADAYLAR)):
        if model in _BITEN:
            kalan = [a for a in _ADAYLAR if a not in _BITEN]
            if not kalan:
                raise KotaBitti("tüm Gemini modellerinin günlük kotası doldu")
            model = _MODEL = kalan[0]
        r = httpx.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={anahtar}",
                       json={"contents": [{"parts": [{"text": istem}]}],
                             "generationConfig": {"responseMimeType": "application/json", "responseSchema": sema, "temperature": 0}},
                       timeout=90)
        if r.status_code == 200:
            break
        if r.status_code == 404:  # listede görünüp kullanıma kapatılmış model
            _BITEN.add(model)
            continue
        if r.status_code == 429 and re.search(r"exceeded your current quota|PerDay", r.text):
            _BITEN.add(model)
            print(f"  {model} günlük kotası doldu, sonraki modele geçiliyor", flush=True)
            continue
        if r.status_code == 429:
            m = re.search(r'"retryDelay":\s*"(\d+)', r.text)
            time.sleep(min(int(m.group(1)) + 1 if m else 15, 20))
        elif r.status_code in (500, 503) and len(_ADAYLAR) > 1:
            i = _ADAYLAR.index(model) if model in _ADAYLAR else -1
            model = _MODEL = _ADAYLAR[(i + 1) % len(_ADAYLAR)]
            time.sleep(3)
        else:
            break
    if r.status_code != 200:
        raise RuntimeError(f"Gemini {r.status_code}: {r.text[:200]}")
    veri = json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"])
    sayilar = {sayi(n) for n in re.findall(NUM, metin)} - {None}
    var = lambda v: any(abs(v - s) < 0.006 for s in sayilar)
    hed = [{"hisse": h["hisse"].upper(), "hedef": h["hedef"], "tavsiye": h.get("tavsiye") if h.get("tavsiye") in ("AL", "TUT", "SAT") else None}
           for h in veri.get("hedefler", []) if re.fullmatch(KOD, h["hisse"].upper()) and var(h["hedef"])]
    sev = {}
    for s in veri.get("seviyeler", []):
        lo, hi = VARLIK[s["varlik"]][2:4]
        if lo <= s["deger"] <= hi and var(s["deger"]):
            sev.setdefault(s["varlik"], {}).setdefault(s["tip"], []).append(s["deger"])
    return {"ozet": (veri.get("ozet") or "").strip()[:220], "hedefler": hed,
            "seviyeler": {k: {t: sorted(set(v)) for t, v in d.items()} for k, d in sev.items()}}
