"""Kurum karnesi: her tahmin, gerçekleşen fiyatla ve aynı koşullarda kıyas oranıyla (bilgisiz tahminin beklenen isabeti) karşılaştırılır.

Üç tür gözlem (hepsi başarı/başarısızlık + o gözlem için kıyas olasılığı p0):
  seviye : destek/direnç N işlem günü içinde test edildiyse tuttu mu? p0 = aynı uzaklıktaki rastgele (placebo) seviyelerin
           aynı varlığın geçmişindeki tutma oranı.
  yon    : raporun yön görüşü (yukarı/aşağı) ertesi iş günü kapanışında doğru mu? p0 = o varlığın geçmişte o yönde kapanma oranı.
  hedef  : hedef/tavsiye yönü 20 iş gününde BIST 100'ü yendi mi? p0 = 0,5; ayrıca ortalama alfa için t-testi.
Kurum için: başarı sayısı k, beklenen E = Σp0, varyans V = Σp0(1-p0) -> z = (k-E)/√V, iki yönlü p,
çoklu karşılaştırma için Benjamini-Hochberg q. Skor = 100·(0,5 + (k-E)/(n+20)) (az gözlemde 50'ye çekilir)."""
import math, statistics as st, datetime as dt

SEVIYE_GUN, YON_GUN, HEDEF_GUN = 5, 1, 20
PLACEBO = 60
ONSEL = 20


def norm_sf(z):
    return 0.5 * math.erfc(z / math.sqrt(2))


def seviye_tut(gunler, L, tip):
    """(test edildi, tuttu) — destek: dibe değdi ve kapanış %1 altına inmedi; direnç simetrik."""
    if tip == "destek":
        if not any(l <= L * 1.003 for o, h, l, c in gunler):
            return False, False
        return True, not any(c < L * 0.99 for o, h, l, c in gunler)
    if not any(h >= L * 0.997 for o, h, l, c in gunler):
        return False, False
    return True, not any(c > L * 1.01 for o, h, l, c in gunler)


def ref(s, t):
    """Tahmin anında bilinen son kapanış (sabah 10'dan önceki raporda o günün kapanışı henüz bilinmez -> sızıntı yok)."""
    g, sabah = t[:10], t[11:13] < "10"
    once = [x for x in s.g if (x < g if sabah else x <= g)]
    return s.s[once[-1]][3] if once else None


class Taban:
    """Bir fiyat serisinden kıyas oranlarını hesaplar (önbellekli)."""

    def __init__(self, seri):
        self.seri = seri
        self.g = seri.g
        self.kap = [seri.s[x][3] for x in self.g]
        self._yon = {}

    def yon_p0(self, yon, ufuk=YON_GUN):
        if (yon, ufuk) not in self._yon:
            r = [self.kap[i + ufuk] / self.kap[i] - 1 for i in range(len(self.kap) - ufuk) if self.kap[i]]
            self._yon[(yon, ufuk)] = (sum(1 for x in r if x * yon > 0) / len(r)) if len(r) >= 30 else None
        return self._yon[(yon, ufuk)]

    def seviye_p0(self, uzaklik, tip, haric, gun=SEVIYE_GUN):
        """uzaklik: seviye/fiyat - 1. haric: tahmin tarihi (o pencere kullanılmaz). Deterministik örnekleme."""
        n = len(self.g) - gun - 1
        if n < 40:
            return None
        adim = max(1, n // PLACEBO)
        test = tut = 0
        for i in range(0, n, adim):
            if abs((i - self._idx(haric))) <= gun * 2:
                continue
            L = self.kap[i] * (1 + uzaklik)
            g = [self.seri.s[x] for x in self.g[i + 1:i + 1 + gun]]
            t, ok = seviye_tut(g, L, tip)
            test += t; tut += ok
        return (tut / test) if test >= 8 else None

    def _idx(self, tarih):
        return next((k for k, x in enumerate(self.g) if x >= tarih[:10]), len(self.g))


def gozlemler(R, ana_seri, hisse, xu):
    """Her rapordan (kurum, tür, tarih, başarı, p0, ek) gözlemleri çıkarır. Aynı kurum-varlık-gün tekrarları tek sayılır."""
    tabanlar = {}
    taban = lambda k, s: tabanlar.setdefault(k, Taban(s))
    G, gorulen, son_hedef = [], set(), {}

    def seri_bul(v):
        return (v, ana_seri[v]) if v in ana_seri else (v, hisse[v]) if v in hisse else (None, None)

    for r in R:
        t, kurum = r.get("t") or "", r["kurum"]
        gun = t[:10]
        # 1) seviyeler (endeks/altın/kur + hisse)
        kaynak = list((r.get("seviyeler") or {}).items()) + list((r.get("hisse_seviye") or {}).items())
        for v, d in kaynak:
            v, s = seri_bul(v)
            if not s or (kurum, "seviye", v, gun) in gorulen:
                continue
            gorulen.add((kurum, "seviye", v, gun))
            p_ref, gunler = ref(s, t), s.sonraki(t, SEVIYE_GUN)
            if not p_ref or len(gunler) < SEVIYE_GUN:
                continue
            ds, rs = d.get("destek") or [], d.get("direnc") or []
            ds, rs = [x for x in ds if x < p_ref], [x for x in rs if x > p_ref]  # yalnızca fiyatın doğru tarafındaki seviyeler
            for tip, L in (("destek", max(ds) if ds else None), ("direnc", min(rs) if rs else None)):
                if not L:
                    continue
                test, ok = seviye_tut(gunler, L, tip)
                if not test:
                    continue
                p0 = taban(v, s).seviye_p0(L / p_ref - 1, tip, gun)
                if p0 is not None:
                    uc = min(x[2] for x in gunler) if tip == "destek" else max(x[1] for x in gunler)
                    G.append({"kurum": kurum, "tur": "seviye", "t": t, "ok": ok, "p0": p0, "v": v, "sapma": abs(uc / L - 1) * 100})
        # 2) yön görüşü
        o = r.get("odak") or {}
        yon = {"yukari": 1, "asagi": -1}.get(o.get("yon"))
        v, s = seri_bul(o.get("varlik"))
        if yon and s and (kurum, "yon", v, gun) not in gorulen:
            gorulen.add((kurum, "yon", v, gun))
            p_ref, gunler = ref(s, t), s.sonraki(t, YON_GUN)
            if p_ref and len(gunler) >= YON_GUN:
                ret = gunler[-1][3] / p_ref - 1
                p0 = taban(v, s).yon_p0(yon)
                if p0 is not None and ret != 0:
                    G.append({"kurum": kurum, "tur": "yon", "t": t, "ok": ret * yon > 0, "p0": p0, "v": v, "getiri": ret * yon * 100, "ham": ret * 100})
        # 3) hedef fiyat yönü (BIST 100'e göre)
        for h in r.get("hedefler") or []:
            kod = h["hisse"]
            if kod not in hisse or not xu:
                continue
            anahtar = (kurum, kod)
            if anahtar in son_hedef and gun <= son_hedef[anahtar]:
                continue
            p0f, b0 = ref(hisse[kod], t), ref(xu, t)
            if not p0f or not b0:
                continue
            yon = {"AL": 1, "SAT": -1}.get(h.get("tavsiye") or "")
            if yon is None and not h.get("tavsiye"):
                pot = h["hedef"] / p0f - 1
                yon = 1 if pot > 0.10 else -1 if pot < -0.05 else None
            if yon is None:
                continue
            gh, gb = hisse[kod].sonraki(t, HEDEF_GUN), xu.sonraki(t, HEDEF_GUN)
            n = min(len(gh), len(gb))
            if n < HEDEF_GUN:
                continue
            alfa = ((gh[n - 1][3] / p0f - 1) - (gb[n - 1][3] / b0 - 1)) * 100 * yon
            G.append({"kurum": kurum, "tur": "hedef", "t": t, "ok": alfa > 0, "p0": 0.5, "v": kod, "alfa": alfa})
            son_hedef[anahtar] = (dt.date.fromisoformat(gun) + dt.timedelta(days=30)).isoformat()
    return G


def ozet(gl):
    n = len(gl)
    if not n:
        return None
    k = sum(g["ok"] for g in gl)
    E = sum(g["p0"] for g in gl)
    V = sum(g["p0"] * (1 - g["p0"]) for g in gl) or 1e-9
    z = (k - E) / math.sqrt(V)
    return {"n": n, "isabet": k, "beklenen": round(E, 1), "oran": round(k / n, 3), "sans": round(E / n, 3),
            "fark": round((k - E) / n, 3), "fark_alt": round((k - E - 1.96 * math.sqrt(V)) / n, 3),
            "fark_ust": round((k - E + 1.96 * math.sqrt(V)) / n, 3), "z": round(z, 2), "p": round(2 * norm_sf(abs(z)), 4)}


def bh(pler):
    """Benjamini-Hochberg q değerleri (aynı sırada)."""
    m = len(pler)
    sira = sorted(range(m), key=lambda i: pler[i])
    q, enk = [0.0] * m, 1.0
    for r, i in reversed(list(enumerate(sira, 1))):
        enk = min(enk, pler[i] * m / r)
        q[i] = round(min(1.0, enk), 4)
    return q


GRUP = {"XAUUSD": "altin", "USDTRY": "doviz"}


def grup(v):
    return GRUP.get(v, "borsa")


def guven_hesapla(ozetler):
    """{ad: ozet} -> {ad: (guven, kanit, q)}; BH düzeltmesi aynı kümedeki kurumlar arasında."""
    isim = [k for k in ozetler if ozetler[k]]
    out = {}
    for k, q in zip(isim, bh([ozetler[k]["p"] for k in isim])):
        o, n = ozetler[k], ozetler[k]["n"]
        yon = 1 if o["fark"] > 0 else -1 if o["fark"] < 0 else 0
        out[k] = (round(50 + yon * 50 * (1 - q) * n / (n + ONSEL)),
                  "yetersiz" if n < 20 else "guclu" if q < 0.05 else "zayif" if o["p"] < 0.10 else "belirsiz", q)
    return out


def karne_hesapla(G):
    kurumlar = {}
    for g in G:
        kurumlar.setdefault(g["kurum"], []).append(g)
    out = {}
    for k, gl in kurumlar.items():
        gl.sort(key=lambda g: g["t"])
        top = ozet(gl)
        ka = {tur: ozet([g for g in gl if g["tur"] == tur]) for tur in ("seviye", "yon", "hedef")}
        alfa = [g["alfa"] for g in gl if g["tur"] == "hedef"]
        if ka["hedef"] and len(alfa) >= 2:
            sd = st.stdev(alfa) or 1e-9
            ka["hedef"]["ort_alfa"] = round(st.mean(alfa), 2)
            ka["hedef"]["t"] = round(st.mean(alfa) / (sd / math.sqrt(len(alfa))), 2)
        elif ka["hedef"]:
            ka["hedef"]["ort_alfa"] = round(alfa[0], 2)
        yg = [g["getiri"] for g in gl if g["tur"] == "yon"]
        if ka["yon"] and yg:
            ka["yon"]["ort_getiri"] = round(st.mean(yg), 3)  # görüşe uyan yatırımcının ortalama 1 günlük getirisi (%)
        yarim = len(gl) // 2
        a, b = ozet(gl[:yarim]), ozet(gl[yarim:])
        tutarli = None if len(gl) < 20 else (a["fark"] > 0) == (b["fark"] > 0)
        skor = round(100 * (0.5 + (top["isabet"] - top["beklenen"]) / (top["n"] + ONSEL)))
        yillar = {}
        for g in gl:
            yillar.setdefault(g["t"][:4], []).append(g)
        donem = {y: {x: v for x, v in ozet(l).items() if x in ("n", "oran", "sans", "fark", "p")} for y, l in sorted(yillar.items())}
        sap = sorted(g["sapma"] for g in gl if g.get("sapma") is not None)
        yakin = {"n": len(sap), "medyan": round(sap[len(sap) // 2], 2)} if len(sap) >= 5 else None
        yg_ = [g for g in gl if g["tur"] == "yon"]
        takip = {"n": len(yg_), "kurum": round(sum(g["getiri"] for g in yg_), 2), "tut": round(sum(g["ham"] for g in yg_), 2),
                 "isabetli_gun": sum(1 for g in yg_ if g["ok"])} if len(yg_) >= 5 else None
        gruplar = {}
        for g in gl:
            gruplar.setdefault(grup(g["v"]), []).append(g)
        out[k] = {**ka, "toplam": top, "yillar": donem, "yakinlik": yakin, "takip": takip,
                  "gruplar": {x: ozet(l) for x, l in gruplar.items()}, "skor": max(0, min(100, skor)), "tutarli": tutarli,
                  "ilk": gl[0]["t"][:10], "son": gl[-1]["t"][:10]}
    # Güvenilirlik: kıyası aşma yönündeki kanıtın gücü (çoklu karşılaştırma ve örneklem büyüklüğüyle düzeltilmiş), %50 = belirsiz
    for k, (gv, kn, q) in guven_hesapla({k: o["toplam"] for k, o in out.items()}).items():
        out[k].update(guven=gv, kanit=kn); out[k]["toplam"]["q"] = q
    for gr in ("altin", "borsa", "doviz"):
        for k, (gv, kn, q) in guven_hesapla({k: o["gruplar"].get(gr) for k, o in out.items()}).items():
            out[k]["gruplar"][gr].update(guven=gv, kanit=kn, q=q)
    return out


YONTEM = ("Her tahmin, gerçekleşen fiyatla ve aynı koşuldaki kıyas oranıyla karşılaştırılır. Kıyas oranı, varlık hakkında bilgisi "
          "olmayan bir tahminin beklenen isabetidir; kurumun katma değeri isabetinin bu oranı ne kadar aştığıdır. "
          f"Seviye: verilen en yakın destek/direnç sonraki {SEVIYE_GUN} işlem gününde test edildiyse ve kapanış %1'den fazla delmediyse "
          "'tuttu' sayılır; kıyas oranı, aynı uzaklıktaki rastgele seviyelerin o varlığın geçmişinde tutma sıklığıdır. "
          "Yön: raporun yukarı/aşağı görüşü ertesi iş günü kapanışıyla karşılaştırılır; kıyas oranı varlığın geçmişte o yönde kapanma oranıdır. "
          f"Hedef: tavsiye ya da hedef yönü {HEDEF_GUN} iş günü sonra BIST 100'ü geçti mi; kıyas oranı %50. "
          "Aynı kurumun aynı gün aynı varlık için tekrarları tek sayılır. Skor 50 kıyas düzeyidir; az gözlemde 50'ye çekilir. "
          "Anlamlılık: 20'den az gözlem 'örneklem yetersiz'. Çok sayıda kurum birlikte test edildiği için Benjamini-Hochberg düzeltmesi "
          "uygulanır: q<0,05 'anlamlı üstünlük' ya da 'anlamlı zayıflık', p<0,10 'zayıf sinyal', diğerleri 'kıyastan ayrışmıyor'. "
          "Tutarlılık: gözlemlerin ilk ve ikinci yarısında farkın yönü aynı mı. "
          "Seviyeler fiyatın doğru tarafında olmalı (destek altında, direnç üstünde); karşı taraftaki seviyeler ölçülmez. "
          "Yakınlık: test edilen seviyelerde, fiyatın döndüğü en uç noktanın seviyeye medyan uzaklığı (%); küçük olan daha isabetli. "
          "Takip simülasyonu: kurumun ertesi gün yön görüşlerine göre işlem yapan birinin toplam getirisi ile aynı günlerde varlığı "
          "yalnızca elinde tutan birinin getirisi (işlem maliyeti hariç, basit toplam). "
          "Güvenilirlik (%): kurumun kıyas oranını aştığına dair kanıtın gücü; çoklu karşılaştırma düzeltmesi (q) ve gözlem sayısıyla "
          "ağırlıklandırılır: 50 + 50 × (1 − q) × n/(n+20), kıyasın altındaysa 50'nin altına iner. %50 = belirsiz; %80 ve üstü kıyası "
          "tutarlı biçimde aşıyor; %20 ve altı kıyasın tutarlı biçimde altında. Az gözlemde %50'ye yakın kalır.")
