"""Rapor metninden kurala dayali (token harcamadan) sayisal sinyal cikarimi.
Her sayi metinde gectigi icin uydurma riski yoktur."""
import re

TAVSIYE = [("endeks üstü", "AL"), ("endeks ustu", "AL"), ("endekse paralel", "TUT"), ("endeks altı", "SAT"),
           ("endeks alti", "SAT"), ("güçlü al", "AL"), ("al", "AL"), ("tut", "TUT"), ("nötr", "TUT"),
           ("sat", "SAT"), ("ağırlık artır", "AL"), ("ağırlık azalt", "SAT")]
YASAK = set("BIST TCMB ABD TÜFE TUFE ÜFE VIOP VİOP USD EUR TRY GBP FED ECB IMF OECD PPK KAP SPK BDDK EFT HFT ETF "
            "XU100 XU030 XBANK XUSIN GSYH GSYİH PMI CDS YBB YOY QOQ FAVÖK FAVOK NET TL MN MLR MİLYON MİLYAR DAX "
            "NASDAQ BRENT WTI ONS OPEC FAİZ FAIZ CAD JPY CHF RUB CNY IPO TEFAS HEDEF FİYAT TAVSİYE".split())
VARLIK = {
    "XU100": (r"bist|xu100|borsa istanbul|endeks", 5000, 60000),
    "XAUUSD": (r"ons\s*altın|ons altin|xau|ons", 1500, 9000),
    "USDTRY": (r"usd/?try|dolar/?tl|usd/?tl|dolar/türk lirası", 20, 90),
}
TON_POZ = r"olumlu|pozitif|yükseliş|toparlan|güçlü|iyileş|alım iştah|rekor|artış|destekleyici"
TON_NEG = r"olumsuz|negatif|düşüş|zayıf|baskı|gerile|kayıp|endişe|belirsizlik"
NUM = r"\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?"


def sayi(s):
    s = s.strip()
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


def cumleler(metin):
    metin = re.sub(r"[ \t]+", " ", metin)
    return [c.strip() for c in re.split(r"(?<=[.!?])\s+|\n+", metin) if len(c.strip()) > 15]


def seviyeler(cl):
    out = {}
    for c in cl:
        lc = c.lower()
        if "destek" not in lc and "diren" not in lc:
            continue
        for kod, (pat, lo, hi) in VARLIK.items():
            if not re.search(pat, lc):
                continue
            if kod == "XU100" and re.search(r"dax|dow|nasdaq|s&p|nikkei|ftse|cac|hang seng|stoxx|dolar endeks|dxy", lc):
                continue
            kels = [(m.start(), m.end(), "destek" if m.group().startswith("destek") else "direnc")
                    for m in re.finditer(r"destek|diren[çc]", lc)]
            nums = [(m.start(), sayi(m.group())) for m in re.finditer(NUM, c)]
            used = set()
            for i, (s, e, tip) in enumerate(kels):
                onceki = kels[i - 1][1] if i else 0
                sonraki = kels[i + 1][0] if i + 1 < len(kels) else len(c)
                sec = [(p, v) for p, v in nums if onceki <= p < s and p not in used and v and lo <= v <= hi]
                if not sec:
                    sec = [(p, v) for p, v in nums if e <= p < sonraki and p not in used and v and lo <= v <= hi]
                for p, v in sec:
                    used.add(p)
                    out.setdefault(kod, {"destek": set(), "direnc": set()})[tip].add(v)
            break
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


def hedefler(cl):
    res = {}
    for c in cl:
        lc = c.lower()
        if "hedef" not in lc:
            continue
        kodlar = [k for k in re.findall(r"\b[A-ZÇĞİÖŞÜ]{4,6}\b", c) if k not in YASAK]
        if not kodlar:
            continue
        m = re.search(r"hedef(?:\s+fiyat\w*)?[^0-9]{0,40}?(" + NUM + r")\s*(?:TL|₺)", c, re.I)
        if not m:
            continue
        v = sayi(m.group(1))
        if not v or v <= 0 or v > 100000:
            continue
        tav = None
        for kel, t in TAVSIYE:
            if re.search(r"(?<![a-zçğıöşü])" + kel + r"(?![a-zçğıöşü])", lc):
                tav = t
                break
        res.setdefault(kodlar[0], {"hisse": kodlar[0], "hedef": v, "tavsiye": tav})
    return list(res.values())


def ton(metin):
    lc = metin.lower()
    p, n = len(re.findall(TON_POZ, lc)), len(re.findall(TON_NEG, lc))
    return round((p - n) / (p + n), 2) if p + n >= 3 else 0.0


def etiketler(metin):
    lc = metin.lower()
    t = []
    for ad, pat in [("BIST", r"bist|borsa istanbul"), ("Altın", r"altın|xau|\bons\b"), ("Dolar/TL", r"usd/?try|dolar"),
                    ("Faiz", r"faiz|ppk"), ("Enflasyon", r"enflasyon|tüfe"), ("Petrol", r"brent|petrol"),
                    ("Fed", r"\bfed\b|fomc"), ("Tahvil", r"tahvil|eurobond")]:
        if len(re.findall(pat, lc)) >= 2:
            t.append(ad)
    return t


def yasal_kes(metin):
    """Yasal uyari / sorumluluk reddi bolumunu atar (ton ve etiketleri bozmasin)."""
    m = re.search(r"yasal uyar|uyarı notu|sorumluluk reddi|disclaimer|yatırım danışmanlığı kapsamında", metin, re.I)
    return metin[:m.start()] if m and m.start() > len(metin) * 0.3 else metin


def cikar(metin):
    metin = yasal_kes(metin)
    cl = cumleler(metin)
    return {"seviyeler": seviyeler(cl), "hedefler": hedefler(cl), "ton": ton(metin), "etiketler": etiketler(metin)}


# ---- Istege bagli yapay zeka katmani (GEMINI_API_KEY varsa calisir) ----
def llm_cikar(metin, anahtar, model="gemini-2.5-flash"):
    """Yalnizca anahtar kelime gecen cumleleri gonderir (token tasarrufu).
    Donen her sayi metinde aynen geciyorsa kabul edilir (uydurma korumasi)."""
    import json, httpx
    metin = yasal_kes(metin)
    secili = [c for c in cumleler(metin) if re.search(r"hedef|destek|diren|tavsiye|beklenti|öneri", c, re.I)]
    parca = "\n".join(secili)[:6000]
    if len(parca) < 200:
        return {}
    sema = {"type": "OBJECT", "properties": {
        "ozet": {"type": "STRING"},
        "hedefler": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
            "hisse": {"type": "STRING"}, "hedef": {"type": "NUMBER"}, "tavsiye": {"type": "STRING", "enum": ["AL", "TUT", "SAT", ""]}},
            "required": ["hisse", "hedef"]}},
        "seviyeler": {"type": "ARRAY", "items": {"type": "OBJECT", "properties": {
            "varlik": {"type": "STRING", "enum": list(VARLIK)}, "tip": {"type": "STRING", "enum": ["destek", "direnc"]},
            "deger": {"type": "NUMBER"}}, "required": ["varlik", "tip", "deger"]}}}, "required": ["ozet"]}
    istem = ("Aşağıdaki Türkçe aracı kurum raporu parçasından yalnızca açıkça yazılmış verileri çıkar. "
             "hedefler: BIST hisse kodu, TL hedef fiyat ve tavsiye (Al/Endeks Üstü=AL, Tut/Nötr/Endekse Paralel=TUT, Sat/Endeks Altı=SAT). "
             "seviyeler: XU100 (BIST 100), XAUUSD (ons altın), USDTRY için destek/direnç. Metinde olmayan sayı yazma. "
             "ozet: raporun ana görüşünü kendi cümlenle en fazla 25 kelimeyle yaz, metinden cümle kopyalama.\n\n" + parca)
    r = httpx.post(f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={anahtar}",
                   json={"contents": [{"parts": [{"text": istem}]}],
                         "generationConfig": {"responseMimeType": "application/json", "responseSchema": sema, "temperature": 0}},
                   timeout=60)
    r.raise_for_status()
    veri = json.loads(r.json()["candidates"][0]["content"]["parts"][0]["text"])
    sayilar = {sayi(n) for n in re.findall(NUM, metin)} - {None}
    var = lambda v: any(abs(v - s) < 0.006 for s in sayilar)
    hed = [{"hisse": h["hisse"].upper(), "hedef": h["hedef"], "tavsiye": h.get("tavsiye") or None}
           for h in veri.get("hedefler", []) if re.fullmatch(r"[A-ZÇĞİÖŞÜ]{4,6}", h["hisse"].upper()) and var(h["hedef"])]
    sev = {}
    for s in veri.get("seviyeler", []):
        lo, hi = VARLIK[s["varlik"]][1:]
        if lo <= s["deger"] <= hi and var(s["deger"]):
            sev.setdefault(s["varlik"], {}).setdefault(s["tip"], []).append(s["deger"])
    return {"ozet": (veri.get("ozet") or "").strip()[:220], "hedefler": hed,
            "seviyeler": {k: {t: sorted(set(v)) for t, v in d.items()} for k, d in sev.items()}}
