import type { Kurallar, LimitVerisi } from '../motor/turler.ts';
import { tarihYaz } from '../motor/tarih.ts';
import { esc } from './bicim.ts';

const dis = (adres: string, yazi: string) => `<a href="${esc(adres)}" target="_blank" rel="noopener">${esc(yazi)}</a>`;
export const NOT = 'Resmî uygulama değildir, kesin sonuç faturadadır.';

export function hesapAnlatimi(v: LimitVerisi, k: Kurallar): string {
  const g = k.gaz.at(-1)!;
  return `
<p><strong>${NOT}</strong> Fatura Sınırı’nın BOTAŞ, EPDK veya dağıtım şirketleriyle ilgisi yoktur.</p>
<h2>Doğalgaz</h2>
<ol>
<li><strong>Günlük limit:</strong> ilin aylık limiti, o ayın gün sayısına bölünür ve virgülden sonra 2 haneye yuvarlanır.</li>
<li><strong>Tüketim:</strong> son endeksten ilk endeks çıkarılır, faturadaki düzeltme katsayısıyla çarpılır. Birim Sm³ olur.</li>
<li><strong>Günlük ortalama:</strong> tüketim, dönemin gün sayısına bölünür. İlk okuma günü sayılır, son okuma günü sayılmaz.</li>
<li><strong>İki aya yayılan dönem:</strong> her ay ayrı değerlendirilir. Ortalama, o aya düşen gün sayısıyla çarpılıp o ayın limitiyle karşılaştırılır.</li>
<li><strong>Sonuç:</strong> ay limiti aşılmadıysa o ayın tamamı Kademe 1, aşıldıysa o ayın <strong>tamamı</strong> Kademe 2 fiyatından faturalanır. Yalnız aşan kısım değil.</li>
<li><strong>Merkezi sistem:</strong> binanın toplam tüketimi hane sayısına bölünür.</li>
</ol>
<p><strong>Kademe uygulanmayanlar:</strong> ibadethane, cemevi ve Kur’an kursu; ayrı sayacı olan şehit ailesi ile muharip veya malul gazi konutu.</p>
<p class="kucuk soluk">BOTAŞ metni ilk ve son okuma gününün nasıl sayılacağını açıkça yazmıyor. Buradaki sayım, yayımlanmış gerçek bir faturadaki gün dağılımına uyuyor.</p>
<p>Kaynak: ${dis(g.kaynak, g.ad)}. ${tarihYaz(g.baslangic)} tarihinden beri geçerli kural.</p>
<h2>İl limitleri</h2>
<ul>${Object.values(v.kaynaklar).map(s => `<li>${dis(s.adres, s.ad)}, yayım ${tarihYaz(s.yayim)}. ${esc(s.not)}</li>`).join('')}</ul>
<p>Son kontrol: ${tarihYaz(v.guncelleme)}. Bir ayın yeni yıla ait tablosu yayımlanmadıysa son listedeki aynı ayın değeri kullanılır ve ekranda belirtilir.</p>
<h2>Elektrik</h2>
<ul>
<li>Konutta sınır aylık değil <strong>yıllıktır</strong>: 2027 için 3.000 kWh.</li>
<li>Sınıra ulaşan abonede pahalı tarife (son kaynak tedarik tarifesi), ulaşılan ayı izleyen üçüncü takvim ayının ilk günü başlar. Haziranda ulaşan 1 Eylül’de geçer.</li>
<li>Bir önceki yılın toplamı da sayılır. 2026 toplamı 3.000 kWh’e ulaşan abone 2027’nin ilk aylarında geçer: sınıra Ekim 2026 veya öncesinde ulaşan 1 Ocak’ta, Aralık 2026’da ulaşan 1 Mart’ta.</li>
<li>2026 toplamı 3.000 kWh’in altında kalan abone 2027’ye düşük tarifeyle başlar.</li>
<li>Bu gruba daha önce girip çıkan abone sınıra yeniden ulaşırsa pahalı tarife beklemeden başlar.</li>
</ul>
<p><strong>Kapsam dışı sayılanlar:</strong> şehit aileleri, muharip ve malul gaziler, evinde elektrikle çalışan yaşam destek cihazına bağlı kişi olanlar, konut grubundaki ibadethane, cemevi ve dernekler. Tedarikçiyle ikili anlaşması olan abonede bu tarife uygulanmaz.</p>
<p>Kaynak: ${k.elektrik.map(e => dis(e.kaynak, `${e.yil}: ${e.ad}`)).join('; ')}; ${dis('https://www.lexpera.com.tr/resmi-gazete/metin/son-kaynak-tedarik-tarifesinin-duzenlenmesi-hakkinda-teblig-30307', 'Son Kaynak Tedarik Tarifesi Tebliği, madde 8')}.</p>
<p class="kucuk soluk">EPDK’nın kendi sayfası kontrol sırasında açılmadı. Kapsam dışı listesi ve ay örnekleri EPDK açıklamasını aktaran yayınlardan alındı; kendi durumunu tedarik şirketine sor.</p>`;
}

const YENI_YIL = 2027;
export const yeniTabloVar = (v: LimitVerisi) => v.kayitlar.some(k => k.yil === YENI_YIL);
export const sss = (v: LimitVerisi): [string, string][] => [
  ['Sınırı 1 m³ aşarsam ne olur?', 'O ayın tüketiminin tamamı Kademe 2 fiyatından faturalanır. Yalnız aşan kısım değil. Bu yüzden sınıra yakınken 1 m³ bile faturayı belirgin artırır.'],
  ['Faturam iki aya yayılıyorsa hangi ayın sınırı geçerli?', 'İkisi de. Toplam tüketim gün sayısına bölünür, çıkan ortalama her ayın kendi günlük limitiyle karşılaştırılır. Bir ay Kademe 1, diğeri Kademe 2 olabilir.'],
  ['m³ ile Sm³ arasındaki fark ne?', 'Sayaç m³ gösterir, sınır Sm³ cinsindendir. Faturadaki düzeltme katsayısı ikisini birbirine çevirir. Katsayıyı girmezsen 1 alırız ve sonucu tahminî sayarız.'],
  ['Merkezi sistemde sınır nasıl uygulanır?', 'Binanın toplam tüketimi hane sayısına bölünür ve hane başına çıkan miktar ilin sınırıyla karşılaştırılır.'],
  ['2027 sınırları belli mi?', yeniTabloVar(v)
    ? 'Evet. BOTAŞ’ın 2027 için yayımladığı değerler kullanılıyor. Yeni tabloda olmayan aylar için son listedeki aynı ayın değeri kullanılır ve ekranda belirtilir.'
    : `BOTAŞ 2027 tablosunu ${tarihYaz(v.guncelleme)} kontrolünde yayımlamamıştı. Yeni tablo çıkana kadar son listedeki aynı ayın değerini kullanıyoruz ve bunu ekranda belirtiyoruz.`],
  ['Kimlere kademe uygulanmaz?', 'İbadethane, cemevi ve Kur’an kurslarına; ayrı sayacı olan şehit ailesi ile muharip veya malul gazi konutlarına uygulanmaz.'],
  ['Elektrikte sınır aylık mı?', 'Hayır, yıllık. 2027 için konutta 3.000 kWh. Sınıra ulaşılan ayı izleyen üçüncü takvim ayının başında pahalı tarife başlar.'],
  ['Verilerim nereye gidiyor?', 'Hiçbir yere. Sayaç okumaların yalnız kendi cihazında durur. Üyelik ve sunucu yok; istersen JSON yedeği alırsın.'],
];
export const sssHtml = (l: [string, string][]) => l.map(([s, c]) => `<details><summary>${s}</summary><p>${c}</p></details>`).join('');
export const sssSema = (l: [string, string][]) => ({ '@type': 'FAQPage', mainEntity: l.map(([s, c]) => ({ '@type': 'Question', name: s, acceptedAnswer: { '@type': 'Answer', text: c } })) });
