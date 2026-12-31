export interface LimitKaynagi { ad: string; adres: string; yayim: string; not?: string }
export interface LimitKaydi { il: string; yil: number; ay: number; deger: number; kaynak: string }
export interface LimitVerisi {
  surum: number; guncelleme: string;
  iller: Record<string, string>;
  kaynaklar: Record<string, LimitKaynagi>;
  kayitlar: LimitKaydi[];
}
export interface Limit { deger: number; gunluk: number; yil: number; vekil: boolean; kaynak: string }
export interface GazKurali { id: string; baslangic: string; yontem: string; ad: string; kaynak: string }
export interface ElektrikKurali { yil: number; limit: number; ad: string; kaynak: string }
export interface Kurallar { surum: number; guncelleme: string; gaz: GazKurali[]; elektrik: ElektrikKurali[] }
export interface Okuma { id: string; tarih: string; endeks: number; fatura?: boolean }
export interface Donem { bas: string; bit: string }
