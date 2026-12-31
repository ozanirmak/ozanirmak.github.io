import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { OcrSatiri } from '../motor/sayac-oku.ts';
import type { Durum } from './depo.ts';

export const android = Capacitor.isNativePlatform();
const SayacOku = registerPlugin<{ oku(o: { resim: string }): Promise<{ satirlar: OcrSatiri[] }>; zemin(o: { renk: string }): Promise<void> }>('SayacOku');
/** Durum çubuğunun simgeleri ve arkasındaki renk uygulamanın temasına uysun (telefonunkine değil). */
export const cubuklar = (acik: boolean) => {
  if (!android) return;
  void SystemBars.setStyle({ style: acik ? SystemBarsStyle.Light : SystemBarsStyle.Dark });
  void SayacOku.zemin({ renk: getComputedStyle(document.documentElement).getPropertyValue('--zemin').trim() });
};
// Tam saatli alarm istenmez: eklentinin varsayılanı bildirimi göndermeden kullanıcıyı sistem ayarına atıyor.
const HAFTALIK = 1, KANAL = 'sinir', ORTAK = { channelId: KANAL, isExactNotification: false };

export async function bildirimIzni(): Promise<boolean> {
  if (!android) return false;
  let i = await LocalNotifications.checkPermissions();
  if (i.display !== 'granted') i = await LocalNotifications.requestPermissions();
  if (i.display !== 'granted') return false;
  await LocalNotifications.createChannel({ id: KANAL, name: 'Sınır ve okuma uyarıları', importance: 4, visibility: 1 });
  return true;
}
export async function haftalikKur(h: Durum['hatirlatma']): Promise<boolean> {
  if (!android) return false;
  await LocalNotifications.cancel({ notifications: [{ id: HAFTALIK }] });
  if (!h.acik) return true;
  if (!await bildirimIzni()) return false;
  const [hour, minute] = h.saat.split(':').map(Number);
  await LocalNotifications.schedule({ notifications: [{
    id: HAFTALIK, ...ORTAK, title: 'Sayacı okuma zamanı', body: 'Doğalgaz endeksini gir, sınıra ne kadar kaldığını gör.',
    schedule: { on: { weekday: (h.gun % 7) + 1, hour, minute }, allowWhileIdle: true }, extra: { git: 'okuma' },
  }] });
  return true;
}
export async function esikBildir(evAdi: string, esik: number, sira: number): Promise<void> {
  if (!android || (await LocalNotifications.checkPermissions()).display !== 'granted') return;
  await bildirimIzni();
  await LocalNotifications.schedule({ notifications: [{
    id: 100 + sira * 10 + (esik === 100 ? 1 : 0), ...ORTAK,
    title: esik === 100 ? `${evAdi}: bu hızla sınır aşılacak` : `${evAdi}: sınırın %80’i geçiliyor`,
    body: esik === 100 ? 'Dönem sonu tahmini kademe sınırının üstünde. Günde en fazla ne kadar yakabileceğine bak.' : 'Dönem sonu tahmini sınıra yaklaştı. Günlük hakkına bak.',
    extra: { git: 'gaz' },
  }] });
}
export const bildirimeDokununca = (f: (ekran: string) => void) => {
  if (android) LocalNotifications.addListener('localNotificationActionPerformed', a => f(String(a.notification.extra?.git ?? 'gaz')));
};

export async function dosyaVer(ad: string, icerik: string, tur: string): Promise<void> {
  if (android) {
    const { uri } = await Filesystem.writeFile({ path: ad, data: icerik, directory: Directory.Cache, encoding: Encoding.UTF8 });
    await Share.share({ title: ad, files: [uri] });
    return;
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([icerik], { type: tur }));
  a.download = ad; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
}

/** Fotoğrafı küçültüp cihaz içi okuyucuya verir. Fotoğraf saklanmaz, gönderilmez. */
export async function fotografOku(dosya: Blob): Promise<{ satirlar: OcrSatiri[]; onizleme: string }> {
  const b = await createImageBitmap(dosya, { imageOrientation: 'from-image' }), o = Math.min(1, 1600 / Math.max(b.width, b.height));
  const c = document.createElement('canvas');
  c.width = Math.round(b.width * o); c.height = Math.round(b.height * o);
  c.getContext('2d')!.drawImage(b, 0, 0, c.width, c.height);
  const onizleme = c.toDataURL('image/jpeg', 0.9);
  const { satirlar } = await SayacOku.oku({ resim: onizleme.slice(onizleme.indexOf(',') + 1) });
  return { satirlar, onizleme };
}
