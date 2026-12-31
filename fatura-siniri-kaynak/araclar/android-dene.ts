// Öykünücüde deneme APK'sını kurar; WebView hata ayıklama ucundan ekranları, bildirimleri ve fotoğraftan okumayı dener.
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { endeksAdaylari } from '../src/motor/sayac-oku.ts';

const [apk, cikti, surumApk] = process.argv.slice(2), PAKET = 'io.github.ozanirmak.faturasiniri';
mkdirSync(cikti, { recursive: true });
const adb = (...a: string[]) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const bekle = (ms: number) => new Promise(r => setTimeout(r, ms));
const resim = (ad: string) => writeFileSync(`${cikti}/${ad}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));
const sonuclar: string[] = [];
const gecti = (s: string) => { sonuclar.push('GEÇTİ ' + s); console.log('GEÇTİ', s); };

adb('install', '-r', '-g', apk); // -g: bildirim izni verilmiş sayılır
adb('shell', 'am', 'start', '-W', '-n', `${PAKET}/.MainActivity`);
let ws!: WebSocket, no = 0;
const bekleyen = new Map<number, (v: any) => void>();
async function baglan() {
  for (let i = 0; i < 40; i++) {
    try {
      const pid = adb('shell', 'pidof', PAKET).trim();
      adb('forward', 'tcp:9333', `localabstract:webview_devtools_remote_${pid}`);
      const s = (await (await fetch('http://127.0.0.1:9333/json')).json()).find((x: any) => x.type === 'page');
      ws = new WebSocket(s.webSocketDebuggerUrl);
      await new Promise((ok, hata) => { ws.onopen = ok; ws.onerror = hata; });
      ws.onmessage = m => { const j = JSON.parse(String(m.data)); bekleyen.get(j.id)?.(j); bekleyen.delete(j.id); };
      return;
    } catch { await bekle(1000); }
  }
  throw new Error('WebView’a bağlanılamadı');
}
async function js<T = any>(kod: string): Promise<T> {
  const id = ++no, y = await new Promise<any>(ok => { bekleyen.set(id, ok); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: `(async()=>{${kod}})()`, awaitPromise: true, returnByValue: true, userGesture: true } })); });
  if (y.result.exceptionDetails) throw new Error(y.result.exceptionDetails.exception?.description ?? JSON.stringify(y.result.exceptionDetails));
  return y.result.result.value;
}
const oluncaya = async (kosul: string, ne: string, sn = 15) => { for (let i = 0; i < sn * 4; i++) { if (await js(`return !!(${kosul})`)) return; await bekle(250); } throw new Error('Olmadı: ' + ne); };
const metin = () => js<string>(`return document.querySelector('#ekran').innerText`);
await baglan();

// 1. Açılış ve kurulum
await oluncaya(`document.querySelector('#f')`, 'kurulum ekranı');
assert.equal(await js('return Capacitor.getPlatform()'), 'android');
const gun = (n: number) => { const d = new Date(Date.now() + n * 864e5); return d.toISOString().slice(0, 10); };
await bekle(1500); resim('1-kurulum');
await js(`const y=(s,v)=>{const e=document.querySelector(s);e.value=v;e.dispatchEvent(new Event('change',{bubbles:true}))};y('#il','eskisehir');y('#tarih','${gun(-16)}');y('#endeks','12345');y('#sonraki','${gun(15)}');document.querySelector('#f').requestSubmit()`);
await oluncaya(`document.querySelector('.tambur')`, 'ana ekran');
gecti('kurulum ve ana ekran');

// 2. Okuma eklenince eşik bildirimi
await js(`location.hash='#okuma'`); await oluncaya(`document.querySelector('#cek')`, 'fotoğraf düğmesi');
await js(`document.querySelector('#endeks').value='12535';document.querySelector('#f').requestSubmit()`);
await oluncaya(`document.querySelector('.durum.s-asiyor')`, 'sınır aşılıyor durumu');
await bekle(2500); resim('2-ana-ekran');
assert.match(adb('shell', 'dumpsys', 'activity', 'activities').match(/ResumedActivity.*/)?.[0] ?? '', new RegExp(PAKET.replaceAll('.', '\\.'))); gecti('okuma sonrası uygulamada kalındı (sistem ayarına atılmadı)');
let bildirimler = '';
for (let i = 0; i < 10 && !/bu hızla sınır aşılacak/.test(bildirimler); i++) { bildirimler = adb('shell', 'dumpsys', 'notification', '--noredact'); await bekle(1000); }
assert.match(bildirimler, /bu hızla sınır aşılacak/); gecti('%100 eşiği yerel bildirimi gönderildi');
const etkin = adb('shell', 'cmd', 'notification', 'list'); assert.match(etkin, new RegExp(`${PAKET}\\|101`)); gecti('bildirim telefonda duruyor');
adb('shell', 'cmd', 'statusbar', 'expand-notifications'); await bekle(5000); resim('3-bildirim'); adb('shell', 'cmd', 'statusbar', 'collapse'); await bekle(800);

// 3. Haftalık hatırlatma: iki dakika sonrasına kur, gerçekten gelmesini bekle
const t = new Date(await js<number>('return Date.now()') + 2 * 60e3), yerel = await js<{ g: number; s: string }>(`const d=new Date(${t.getTime()});return{g:d.getDay()||7,s:String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}`);
await js(`location.hash='#ayar'`); await oluncaya(`document.querySelector('#hat')`, 'hatırlatma düğmesi');
await js(`document.querySelector('#gun').value='${yerel.g}';document.querySelector('#saat').value='${yerel.s}';document.querySelector('#hat').click()`);
await oluncaya(`document.querySelector('#hatKapat')`, 'hatırlatma açıldı');
const kurulu = await js<any>(`return (await Capacitor.Plugins.LocalNotifications.getPending()).notifications`);
assert.equal(kurulu.length, 1); assert.equal(kurulu[0].schedule.on.weekday, (yerel.g % 7) + 1); gecti('haftalık hatırlatma kuruldu: ' + JSON.stringify(kurulu[0].schedule));

// 4. Fotoğraftan okuma (çizilmiş sayaç görüntüsü, arayüzden)
await js(`location.hash='#okuma'`); await oluncaya(`document.querySelector('#sec')`, 'galeri düğmesi');
await js(`const c=document.createElement('canvas');c.width=1500;c.height=1100;const x=c.getContext('2d');x.fillStyle='#b9bdc2';x.fillRect(0,0,1500,1100);x.fillStyle='#e9eaec';x.fillRect(180,160,1140,780);
x.fillStyle='#222';x.font='600 44px sans-serif';x.fillText('G4  Qmax 6 m3/h  Pmax 0,5 bar',300,260);x.fillText('No 20413377',300,860);x.fillText('m³',1210,560);
[...'12541'].forEach((r,i)=>{x.fillStyle='#0a0a0a';x.fillRect(260+i*112,440,104,170);x.fillStyle='#f4f4f4';x.font='700 130px monospace';x.fillText(r,272+i*112,572)});
[...'386'].forEach((r,i)=>{x.fillStyle='#b3141c';x.fillRect(840+i*112,440,104,170);x.fillStyle='#fff';x.font='700 130px monospace';x.fillText(r,852+i*112,572)});
const b=await new Promise(r=>c.toBlob(r,'image/jpeg',.9));const d=new DataTransfer();d.items.add(new File([b],'sayac.jpg',{type:'image/jpeg'}));const e=document.querySelector('#sec');e.files=d.files;e.dispatchEvent(new Event('change'))`);
await oluncaya(`document.querySelector('.onizleme')`, 'fotoğraf sonucu', 30);
await bekle(800); resim('4-fotograf');
const okunan = await js<string>(`return document.querySelector('#endeks').value`), ekran = await metin();
console.log('okunan:', okunan, '|', ekran.replace(/\s+/g, ' ').slice(0, 300));
const once = await js<number>(`return JSON.parse(localStorage['fatura-siniri/v1']).evler[0].okumalar.length`);
assert.equal(once, 2); gecti('fotoğraf sonucu onaysız kaydedilmedi');
assert.equal(okunan, '12541'); gecti('çizilmiş sayaç görüntüsü doğru okundu');

// 5. Gerçek sayaç fotoğrafları (Wikimedia Commons), yalnız bilgi: tutmazsa deneme düşmez
try {
  const u = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=' + encodeURIComponent('Gaszähler OR "gas meter" filetype:bitmap') + '&prop=imageinfo&iiprop=url&iiurlwidth=1400';
  const b = { headers: { 'user-agent': 'fatura-siniri-ocr-test/1.0' } }, s: any[] = Object.values((await (await fetch(u, b)).json()).query.pages);
  for (const p of s) {
    const r = await fetch(p.imageinfo[0].thumburl, b); if (!r.ok) { console.log('indirilemedi', r.status, p.title); continue; }
    const y = await js<any>(`return await Capacitor.Plugins.SayacOku.oku({resim:'${Buffer.from(await r.arrayBuffer()).toString('base64')}'})`);
    console.log('FOTO', p.title, '| satırlar:', y.satirlar.map((x: any) => x.metin).join(' / ').slice(0, 220), '| adaylar:', endeksAdaylari(y.satirlar, null).map(a => a.endeks).join(', '));
    await bekle(1200);
  }
} catch (e) { console.log('Commons denemesi yapılamadı:', String(e)); }

// 6. Haftalık bildirim geldi mi, veri uygulama kapanınca duruyor mu
let geldi = false;
for (let i = 0; i < 36 && !geldi; i++) { geldi = /Sayacı okuma zamanı/.test(adb('shell', 'dumpsys', 'notification', '--noredact')); if (!geldi) await bekle(10e3); }
assert.ok(geldi, 'haftalık bildirim 6 dakikada gelmedi'); gecti('haftalık hatırlatma zamanında geldi, gecikme ' + Math.round((Date.now() - t.getTime()) / 1000) + ' sn içinde görüldü');
ws.close(); adb('shell', 'am', 'force-stop', PAKET); adb('shell', 'am', 'start', '-W', '-n', `${PAKET}/.MainActivity`); await bekle(3000); await baglan();
await oluncaya(`document.querySelector('.tambur')`, 'yeniden açılış'); gecti('uygulama kapanıp açılınca kayıtlar duruyor');
await js(`location.hash='#elektrik'`); await bekle(700); resim('5-elektrik'); await js(`location.hash='#gecmis'`); await bekle(700); resim('6-gecmis');
adb('shell', 'input', 'keyevent', 'KEYCODE_BACK'); await bekle(700); assert.match(await js<string>('return location.hash'), /gaz/); gecti('geri tuşu ana ekrana döner');
await js(`document.querySelector('#tema, [aria-label*="tema"]').click()`); await bekle(700); resim('7-acik-tema');
if (surumApk) { // Yayın derlemesi (hata ayıklamasız) da açılıyor mu
  adb('uninstall', PAKET); adb('install', surumApk); adb('shell', 'am', 'start', '-W', '-n', `${PAKET}/.MainActivity`); await bekle(6000);
  assert.match(adb('shell', 'pidof', PAKET), /\d/); resim('8-yayin-surumu'); gecti('yayın derlemesi kurulup açıldı');
}
writeFileSync(`${cikti}/sonuc.txt`, sonuclar.join('\n') + '\n'); ws.close();
