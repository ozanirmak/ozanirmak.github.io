# Fatura Sınırı

Doğalgaz kademe sınırını (81 il) ve elektrikteki yıllık sınırı aşmadan önce gösteren site ve Android uygulaması. Tek kod tabanı: TypeScript + Vite + Capacitor.

- Site: https://ozanirmak.github.io/fatura-siniri/
- Resmî uygulama değildir, kesin sonuç faturadadır.

## Komutlar
```
npm ci
npm test            # hesap motoru testleri
npm run tip         # tip denetimi
npm run build       # site: dist/ (81 il sayfası, sitemap, sw)
npm run build:android && npx cap sync android
```

## Yeni BOTAŞ tablosu çıkınca
1. `data/ham/` altına yeni tabloyu ekle (`İl|Ocak|...|Aralık`), `araclar/limitler-uret.ts` içindeki `TABLOLAR` ve `kaynaklar` listesine bir satır ekle, `npm run limitler` çalıştır. Eski yılın kayıtları kalır.
2. Aynı dosyadaki `KONTROL` tarihini ilerlet; kurulu uygulamalar yeni veriyi bu tarihe bakarak alır.
3. Hesap yöntemi değişirse `data/kurallar.json` içine yeni `baslangic` tarihiyle yeni kural ekle. Yöntem adı kodda yoksa uygulama yanlış sonuç vermek yerine hesabı durdurur.

`main` dalına gönderim siteyi (`fatura-siniri.yml`) ve APK'yı (`fatura-siniri-apk.yml`) kendiliğinden derler.
