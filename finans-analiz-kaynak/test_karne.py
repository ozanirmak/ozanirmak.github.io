"""Karne yöntemi için doğrulama testleri (sentetik piyasa, bilinen doğru cevaplar)."""
import random, datetime as dt, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from analiz import Seri
from karne import gozlemler, karne_hesapla, ref, seviye_tut

random.seed(7)
gunler, d, p, satir = [], dt.date(2025, 1, 2), 100.0, []
while len(satir) < 520:
    if d.weekday() < 5:
        o = p; p = p * (1 + random.gauss(0.0003, 0.012)); h = max(o, p) * (1 + abs(random.gauss(0, .004))); l = min(o, p) * (1 - abs(random.gauss(0, .004)))
        satir.append([d.isoformat(), o, h, l, p])
    d += dt.timedelta(days=1)
S = Seri(satir); G_ = S.g
kap = {g: S.s[g][3] for g in G_}
sonuc, gecti = [], 0
def dogrula(ad, kosul):
    global gecti
    sonuc.append(("GEÇTİ" if kosul else "KALDI") + " · " + ad); gecti += bool(kosul)

# 1) sızıntı: sabah raporu önceki kapanışı, akşam raporu o günün kapanışını referans alır
g5 = G_[300]
dogrula("sabah raporu önceki günün kapanışını kullanır", ref(S, g5 + "T08:30") == kap[G_[299]])
dogrula("akşam raporu o günün kapanışını kullanır", ref(S, g5 + "T18:30") == kap[g5])
dogrula("akşam raporunun ilk test günü ertesi gün", S.sonraki(g5 + "T18:30", 1)[0] == S.s[G_[301]])

def rapor(kurum, i, yon=None, destek=None, saat="18:30"):
    r = {"id": f"{kurum}{i}", "kurum": kurum, "t": f"{G_[i]}T{saat}"}
    if yon: r["odak"] = {"varlik": "XU100", "yon": yon}
    if destek: r["seviyeler"] = {"XU100": {"destek": [destek]}}
    return r

R = []
for i in range(30, 480, 2):
    ileri = kap[G_[i + 1]] > kap[G_[i]]
    R.append(rapor("Kahin", i, "yukari" if ileri else "asagi"))                       # ertesi günü bilen
    R.append(rapor("Yazitura", i, random.choice(["yukari", "asagi"])))                # rastgele
    R.append(rapor("Ters", i, "asagi" if ileri else "yukari"))                        # hep yanlış
    dip = min(S.s[g][2] for g in G_[i + 1:i + 6])
    R.append(rapor("Seviyeci", i, destek=dip * 1.002))                                 # gelecekteki dibi bilen
    R.append(rapor("Rastsev", i, destek=kap[G_[i]] * (1 - random.uniform(.003, .02))))  # rastgele seviye
K = karne_hesapla(gozlemler(sorted(R, key=lambda r: r["t"]), {"XU100": S}, {}, S))
for k in K: sonuc.append(f"  {k:9} skor {K[k]['skor']:3}  kanıt {K[k]['kanit']:8} n={K[k]['toplam']['n']} fark={K[k]['toplam']['fark']:+.3f} q={K[k]['toplam']['q']}")
dogrula("ertesi günü bilen kurum yüksek skor ve güçlü kanıt", K["Kahin"]["skor"] >= 80 and K["Kahin"]["kanit"] == "guclu")
dogrula("rastgele yön veren kurum şanstan ayırt edilemez", 40 <= K["Yazitura"]["skor"] <= 60 and K["Yazitura"]["kanit"] in ("belirsiz", "zayif"))
dogrula("hep yanlış bilen kurum düşük skor", K["Ters"]["skor"] <= 20)
dogrula("gelecekteki dibi bilen seviye kurumu şansın üstünde", K["Seviyeci"]["toplam"]["fark"] > 0.05 and K["Seviyeci"]["kanit"] == "guclu")
dogrula("rastgele seviye veren kurum şansa yakın", abs(K["Rastsev"]["toplam"]["fark"]) < 0.10)
dogrula("güvenilirlik: bilen %95+, yazı-tura %20–80, ters %5-", K["Kahin"]["guven"] >= 95 and 20 <= K["Yazitura"]["guven"] <= 80 and K["Ters"]["guven"] <= 5)
dogrula("seviye testi: değmeyen seviye test sayılmaz", seviye_tut([[1, 1.1, 1.0, 1.05]], 0.9, "destek") == (False, False))
print("\n".join(sonuc)); print(f"TEST: karne yöntemi {gecti}/{len([s for s in sonuc if not s.startswith('  ')])} geçti")
sys.exit(0 if gecti == len([s for s in sonuc if not s.startswith("  ")]) else 1)
