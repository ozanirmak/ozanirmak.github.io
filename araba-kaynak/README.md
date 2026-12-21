# Araba Vitrini

Tarayıcıda dönen 3D arabalar: 5 klasik, 9 gündelik, 4 ekstra. Three.js, özgün boya ve alan derinliği kodu.

Sayfa: https://ozanirmak.github.io/araba/

- `npm ci && npm run dev`: bilgisayarda aç
- `npm run build`: yayın dosyaları `dist/` klasörüne
- `.github/workflows/araba.yml`: bu klasör değişince kendisi derler, sonucu `araba/` klasörüne koyar

## Yeni araba eklemek
1. `.glb` dosyasını `kaynak/` içine koy (bu klasör depoya girmez).
2. `src/cars.js` içine bir kayıt ekle: ad, uzunluk (metre), yön, malzeme adı → rol eşlemesi, kaynak ve lisans.
3. `node tools/bake.mjs <id>`: ölçü, gölge ve sıkıştırma. Çıktı `public/models/` içine yazılır.

## Modeller
Kaynak ve lisans listesi `src/cars.js` içinde ve sayfadaki "Modeller" penceresinde. Modeller Sketchfab'de CC BY 4.0 olarak yayınlanmış, atıf zorunlu. Yön, ölçü, malzeme ve sıkıştırma için düzenlendiler.
