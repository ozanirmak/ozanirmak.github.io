# Araba Sürüş
Araba Vitrini'ndeki arabaların deniz kenarı, orman ve İtalyan dağ köyünde sürüldüğü sayfa. Three.js + Vite.

- Araba listesi, boya ve malzemeler vitrinden okunur (`../araba-kaynak/src`), modeller `../araba/models/` adresinden iner. Vitrine eklenen araba burada kendiliğinden çıkar.
- Bir arabayı çıkarmak: kimliğini `src/haric.js` içine yaz.
- Teknik değerler: `src/aracBilgi.js`. Listede olmayan araba boyuna göre makul değer alır.
- Sahneler: `src/sahneler.js` (yol, arazi, bitki, güneş), köy evleri `src/koy.js`, orman ayrıntıları `src/orman.js`.
- Deneme: `VITRIN=../araba-kaynak npm test` (bütün arabalar hızlanma, fren, viraj, tur). Sahne adı üçüncü sözcük: `node tools/fizik-test.mjs '*' koy`.
- Derleme: `npm run build`. Yayın: `.github/workflows/araba-surus.yml`.
- `uretim/`: doku ve model hazırlama araçları.

Zemin, duvar ve kaya kaynakları Poly Haven, CC0. Araba atıfları sayfada Ayarlar içinde.
