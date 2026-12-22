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

## Hasar ve kaza testi

- `src/parca.js` yüklenen gövdeyi kaput, bagaj, tampon, kapı, çamurluk, ayna ve camlara böler. Modelde ayrı duran parça olduğu gibi kullanılır, tek parça gövde düz kesimlerle ayrılır.
- `src/alan.js` arabayı saran düğüm ağıdır: engele giren düğüm kalıcı kayar, direnç kuvveti arabayı yavaşlatır, komşular sürüklenir. Ekran kartı bu ağı 3B doku olarak okuyup gövdeyi büker.
- `src/hasar.js` camı çatlatır ya da dağıtır, parçaları menteşesinden açar ve koparır, tekerleği eğer ya da söker.
- `src/kaza.js`, `src/kaza-sahne.js`, `src/kaza-yapi.js` kaza testi sahasıdır.
- Deneme: `node tools/kaza-test.mjs passat` ezilme derinliği ve ivmeyi, `node tools/parca-test.mjs` parça bölmeyi yazar.
- Ezilme yönteminin çıkış noktası MIT lisanslı [open-road](https://github.com/daranjacquet/open-road) projesidir; kod buraya ayrıca yazıldı.

## Araç seçme ekranı

Sayfa beyaz seçme ekranıyla açılır (`src/secim.js`, `src/studyo.js`). Ortadaki araba vitrinin malzeme ve ışığıyla çizilir, alttaki şeritte yandan görüntüler yana kayar, ortadaki seçilidir. Seçilen sahne ve araba arkada kurulur, Sür deyince beklemeden geçilir. Yandan görüntüler `public/yan/<id>.webp`; yeni araba eklenince `tools/yan.html` ile üretilir. `?test` seçme ekranını atlar, `?test&sec` açar.
