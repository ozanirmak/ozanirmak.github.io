# Araba Vitrini

Tarayıcıda dönen 111 adet 3D araba: klasik, gündelik, SUV, spor ve ekstra grupları, arama ve marka filtresi. Three.js, özgün boya ve alan derinliği kodu. Araba yalnız seçilince iner.

Sayfa: https://ozanirmak.github.io/araba/

- `npm ci && npm run dev`: bilgisayarda aç
- `npm run build`: yayın dosyaları `dist/` klasörüne
- `.github/workflows/araba.yml`: bu klasör değişince kendisi derler, sonucu `araba/` klasörüne koyar

## Yeni araba eklemek
1. `.glb` dosyasını `kaynak/` içine koy (bu klasör depoya girmez).
2. `src/cars.js` içine bir kayıt ekle: ad, uzunluk (metre), yön, malzeme adı → rol eşlemesi, kaynak ve lisans.
   İlk eşlemeyi `node tools/oto.mjs kaynak/x.glb` önerir. `yaw: 'oto'` yönü farlardan bulur, ters çıkarsa `flip: 1`. Sahnede başka nesne varsa `tek: 1` yalnız arabayı bırakır.
3. `node tools/bake.mjs <id>`: ölçü, gölge, tekerlek ayırma ve sıkıştırma. Kırık duran ön tekerleği düzeltir, içe bakan paneli çevirir, çok yoğun modeli seyreltir. Çıktı `public/models/` içine yazılır.

## Modeller
Kaynak ve lisans listesi `src/cars.js` ile `src/cars2.js` içinde ve sayfadaki "Modeller" penceresinde. Modeller Sketchfab'de CC BY 4.0 olarak yayınlanmış, atıf zorunlu. Yön, ölçü, malzeme ve sıkıştırma için düzenlendiler.

## Sürüş için tekerlek bilgisi
`public/models/<id>.glb` içinde araba +Z yönüne bakar, zemin y=0, birim metre, merkez aracın ortası. Sol taraf +X.

- Gövde: sahne kökündeki düğümler (adı malzeme rolü: `paint`, `glass`, `rubber`...).
- Tekerlekler: kökte dört boş düğüm, `teker_on_sol`, `teker_on_sag`, `teker_arka_sol`, `teker_arka_sag`. Düğümün konumu tekerlek merkezi, geometri buna göre yerel. Yuvarlanma: `rotation.x`, direksiyon: `rotation.y`, sıra `YXZ`. Kaliper gövdede kalır, dönmez.
- Köşe gölgesi: `_ao` (vitrin, duran araba). Tekerlek parçalarında ayrıca `_aod` var: dönerken leke gezmesin diye sürüşte `_ao` yerine bunu kullan (`geometry.setAttribute('_ao', geometry.attributes._aod)`).
- Malzemeler: `src/materials.js` içindeki `make[rol](car)` ve `paintMaterial(rol === 'atlas')`. Yükleme örneği `src/main.js` içindeki `load()`. Dosyalar meshopt sıkıştırmalı ve webp dokulu, `MeshoptDecoder` gerekir.

`public/models/<id>.json`:
```json
{ "size": [en, boy, uzunluk], "pad": 0.9,
  "teker": { "on_sol": { "m": [x, y, z], "r": yarıçap, "g": genişlik }, "on_sag": {}, "arka_sol": {}, "arka_sag": {} },
  "onAks": z, "arkaAks": z }
```
`teker` yoksa o modelde tekerlek ayrılamamıştır, sürüş listesine alma. Araba listesi, adlar, renkler ve `keep` ayarları: `src/cars.js` (`cars2.js` buradan eklenir, tek liste `cars`).
