"""Diğer projeler (altın motoru, emlak takip, finans takip...) için tek, küçük, kararlı veri dosyası: data/ortak.json
Adres: https://ozanirmak.github.io/finans-analiz/data/ortak.json  (şema sürümü 'surum' alanında; alan silinmez, sadece eklenir)"""
import json, os, datetime as dt
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "finans-analiz", "data")
oku = lambda f: json.load(open(os.path.join(D, f), encoding="utf-8")) if os.path.exists(os.path.join(D, f)) else {}
print("[1/3] veriler okunuyor", flush=True)
G, B, F = oku("gunluk.json"), oku("baglam.json"), oku("fonlar.json")
V, A, X = G.get("varliklar", {}), B.get("altin", {}), B.get("doviz", {})
son = lambda s: (s or [None])[-1]

def gorus(k):
    v = V.get(k) or {}
    return {"fiyat": v.get("fiyat"), "gunluk_degisim_yuzde": v.get("degisim"), "kurum_oylama": v.get("oylama"),
            "medyan_destek": v.get("medyan_destek"), "medyan_direnc": v.get("medyan_direnc"), "ozet": v.get("cumle")}

print("[2/3] ortak veri derleniyor", flush=True)
pka, mk, kars = X.get("pka") or {}, X.get("makro") or {}, {x["ad"]: x for x in A.get("karsilastirma") or []}
pf, enf = son(mk.get("politika_faizi")), son(mk.get("enflasyon"))
e12 = next((x["simdi"] for x in pka.get("enflasyon") or [] if "12 ay" in x["ufuk"]), None)
out = {
    "surum": 1, "guncelleme": dt.datetime.now(dt.timezone(dt.timedelta(hours=3))).isoformat(timespec="minutes"),
    "kaynak_not": "Rasat derlemesi; yatırım danışmanlığı değildir.",
    "altin": {**gorus("XAUUSD"), "gram_tl": ((V.get("XAUUSD") or {}).get("gram") or {}).get("fiyat"),
              "gram_tl_gunluk_degisim_yuzde": ((V.get("XAUUSD") or {}).get("gram") or {}).get("degisim"),
              "merkez_bankasi_12ay_net_ton": (A.get("merkez_bankalari") or {}).get("toplam_12a"),
              "altin_gumus_orani": (A.get("altin_gumus") or {}).get("deger") if isinstance(A.get("altin_gumus"), dict) else None,
              "abd_reel_faiz_10y": son((A.get("reel_faiz") or {}).get("seri")) if isinstance(A.get("reel_faiz"), dict) else None,
              "dolar_endeksi": (A.get("dolar_endeksi") or {}).get("deger") if isinstance(A.get("dolar_endeksi"), dict) else None},
    "borsa": gorus("XU100"),
    "dolar": {**gorus("USDTRY"), "kur": ((X.get("kurlar") or {}).get("USDTRY") or {}).get("deger"),
              "euro": ((X.get("kurlar") or {}).get("EURTRY") or {}).get("deger"),
              "tcmb_anket_tahmin": {x["ufuk"]: x["simdi"] for x in pka.get("kur") or []},
              "kurum_tahminleri": G.get("dolar_tahminleri") or []},
    "faiz": {"politika_faizi": pf[1] if pf else None, "politika_faizi_donem": pf[0] if pf else None,
             "yillik_enflasyon": enf[1] if enf else None, "enflasyon_donem": enf[0] if enf else None,
             "reel_faiz_puan": round(pf[1] - enf[1], 2) if pf and enf else None,
             "enflasyon_beklentisi": {x["ufuk"]: x["simdi"] for x in pka.get("enflasyon") or []},
             "ileri_reel_faiz_puan": round(pf[1] - e12, 2) if pf and e12 else None,
             "faiz_patikasi_anket": pka.get("faiz_patikasi"),
             "buyume_beklentisi": {x["ufuk"]: x["simdi"] for x in pka.get("buyume") or []},
             "anket_donem": pka.get("donem"),
             "tl_faiz_yb_getiri_yuzde": (kars.get("TL faiz (brüt)") or {}).get("yb"),
             "para_piyasasi_ilk5": F.get("ilk5"), "para_piyasasi_guncelleme": F.get("guncel")},
    "yilbasindan_getiri_yuzde": {k: v.get("yb") for k, v in kars.items()},
}
json.dump(out, open(os.path.join(D, "ortak.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("[3/3] ortak.json yazıldı — tamamlandı", flush=True)
