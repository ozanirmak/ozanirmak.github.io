"""TEFAS: en yüksek getirili 5 para piyasası fonu -> data/fonlar.json (kullanıcı onayıyla, günde bir istek)."""
import json, os, sys, datetime as dt, httpx
CIKTI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "finans-analiz", "data", "fonlar.json")
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
     "Accept": "application/json, text/javascript, */*; q=0.01", "X-Requested-With": "XMLHttpRequest",
     "Origin": "https://www.tefas.gov.tr", "Referer": "https://www.tefas.gov.tr/FonKarsilastirma.aspx"}

def cek():
    with httpx.Client(headers=H, timeout=40, follow_redirects=True) as c:
        c.get("https://www.tefas.gov.tr/FonKarsilastirma.aspx")
        veri = {"calismatipi": "2", "fontip": "YAT", "sfontur": "", "kurucukod": "", "fongrup": "", "bastarih": "Başlangıç",
                "bittarih": "Bitiş", "fonturkod": "", "fonunvantip": "", "strperiod": "1,1,1,1,1,1,1", "islemdurum": "1"}
        r = c.post("https://www.tefas.gov.tr/api/DB/BindComparisonFundReturns", data=veri)
        print("[tefas] durum", r.status_code, r.headers.get("content-type"), len(r.text))
        r.raise_for_status()
        return r.json().get("data") or []

def main():
    d = cek()
    if d: print("[tefas] alanlar:", list(d[0].keys()))
    pp = [x for x in d if "PARA PİYASASI" in (x.get("FONUNVAN") or "").upper().replace("I", "I")]
    print(f"[tefas] {len(d)} fon, {len(pp)} para piyasası fonu")
    def g(x, k):
        v = x.get(k)
        try: return float(v)
        except (TypeError, ValueError): return None
    satir = [{"kod": x.get("FONKODU"), "ad": x.get("FONUNVAN"), "a1": g(x, "GETIRI1A"), "a3": g(x, "GETIRI3A"),
              "a6": g(x, "GETIRI6A"), "y1": g(x, "GETIRI1Y"), "yb": g(x, "GETIRIYB")} for x in pp]
    satir = [s for s in satir if s["a1"] is not None]
    satir.sort(key=lambda s: s["a1"], reverse=True)
    if not satir: sys.exit("[tefas] veri yok, eski dosya korunuyor")
    json.dump({"guncel": dt.datetime.utcnow().isoformat(timespec="minutes"), "kaynak": "TEFAS", "sayi": len(satir),
               "ilk5": satir[:5], "medyan_a1": sorted(s["a1"] for s in satir)[len(satir) // 2]},
              open(CIKTI, "w"), ensure_ascii=False, indent=1)
    for s in satir[:5]: print("  ", s["kod"], s["a1"], s["ad"][:60])
    print("[tefas] tamamlandı")
main()
