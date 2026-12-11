"""Cikarim kurallarinin gercek rapor kaliplarindan alinmis ornekleri. Her calismadan once kosar."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from cikar import cikar, sayi_ar

def test():
    t = ("BIST-100 endeksi güne yükselişle başladı. Gün içi ilk direnç noktası 10.930 puan seviyesidir. Sonraki\n"
         "direnç noktası ise 11.000 puan seviyesidir. 10.640 ilk destek, 10.600 orta vadeli kritik destek. "
         "Ons tarafında 3.627,70 dolar ilk destek, 3.678 dolar ilk direnç. Dolar/TL'de 50,50 seviyesi destek. "
         "Viop'ta 13.600 ilk destek. ASELS için hedef fiyatımızı 595,00 TL'ye yükseltiyoruz, AL tavsiyemizi koruyoruz.")
    tab = [[["BIST-100 Destek ve", "", "", "", "", ""], ["Hisse Kapanış", "Pivot", "Destek 1", "Destek 2", "Direnç 1", "Direnç 2"],
            ["AEFES 15.53", "15.29", "14.89", "14.24", "15.94", "16.34"]],
           [["", "Kapanış", "Günlük"], ["BIST-100", "10,839", "%0.3"], ["Dirençler", "10,930", "11,000"], ["Destekler", "10,640", "10,600"]],
           [["Hisse", "Hedef Fiyat", "Tavsiye", "Kapanış"], ["THYAO", "395,00", "Endeks Üstü", "310,50"]]]
    v = cikar(t, tab)
    assert v["seviyeler"]["XU100"] == {"destek": [10600.0, 10640.0], "direnc": [10930.0, 11000.0]}, v["seviyeler"]
    assert v["seviyeler"]["XAUUSD"] == {"destek": [3627.7], "direnc": [3678.0]}
    assert v["seviyeler"]["USDTRY"] == {"destek": [50.5]}
    assert v["hisse_seviye"]["AEFES"] == {"destek": [14.89, 14.24], "direnc": [15.94, 16.34], "kapanis": 15.53}
    h = {x["hisse"]: x for x in v["hedefler"]}
    assert h["ASELS"]["hedef"] == 595.0 and h["ASELS"]["tavsiye"] == "AL"
    assert h["THYAO"]["hedef"] == 395.0 and h["THYAO"]["tavsiye"] == "AL"
    assert sayi_ar("10,930", 5000, 60000) == 10930 and sayi_ar("15.53", 1, 100) == 15.53
    print("TEST: çıkarım kuralları 7/7 geçti")

if __name__ == "__main__":
    test()
