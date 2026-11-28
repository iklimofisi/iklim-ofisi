// -----------------------------------------------------------------------------
// MÜŞTERİYE BİLDİRİLEN TL KARŞILIĞI (dövizli teklif)
// Teklif müşteriye e-posta / WhatsApp ile gönderilirken seçilen kur teklife yazılır
// (musteriKur, musteriKurKaynagi, musteriKurTarihi). Müşteri linki, PDF, e-posta ve
// WhatsApp mesajı aynı hesabı gösterir: genel toplam × kur = TL karşılığı.
// Bu dosya hem sunucuda hem tarayıcıda kullanılır (veritabanına erişmez).
// -----------------------------------------------------------------------------
import { musteriToplami } from "@/lib/teklif-hesap";

const KAYNAK_ETIKET: Record<string, string> = {
  TCMB_DOVIZ: "TCMB döviz satış",
  TCMB_EFEKTIF: "TCMB efektif satış",
};

export const dovizSembolu = (pb: string) => (pb === "EUR" ? "€" : pb === "USD" ? "$" : pb === "GBP" ? "£" : pb === "TRY" ? "TL" : pb);
const ikiHane = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const kurYazisi = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 4, maximumFractionDigits: 4 });
const gun = (d: Date) =>
  new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" }).format(d);

export type TlKarsiligi = {
  tl: number; // TL karşılığı (genel toplamla aynı esasta: KDV hariç ya da dahil)
  kur: number;
  ek: string; // "+ KDV" ya da "(KDV dahil)"
  tutarMetni: string; // "280.300,00 TL + KDV"
  kurMetni: string; // "1 € = 56,0600 TL · TCMB döviz satış · 28.11.2026"
};

// Kurla TL karşılığı (kur yoksa ya da teklif TL ise null)
export function tlHesapla(dovizTutar: number, ek: string, pb: string, kur: number | null | undefined, kaynak?: string | null, tarih?: Date | string | null): TlKarsiligi | null {
  if (pb === "TRY" || !kur || !(kur > 0) || !Number.isFinite(dovizTutar)) return null;
  const tl = Math.round(dovizTutar * kur * 100) / 100;
  const parcalar = [`1 ${dovizSembolu(pb)} = ${kurYazisi(kur)} TL`];
  if (kaynak && KAYNAK_ETIKET[kaynak]) parcalar.push(KAYNAK_ETIKET[kaynak]);
  if (tarih) parcalar.push(gun(new Date(tarih)));
  return { tl, kur, ek, tutarMetni: `${ikiHane(tl)} TL ${ek}`, kurMetni: parcalar.join(" · ") };
}

// Teklifin kayıtlı müşteri kuruyla TL karşılığı
export function teklifTlKarsiligi(teklif: {
  paraBirimi: string;
  kdvDahil: boolean;
  kdvOrani: number;
  kalemler: { adet: number; birimFiyat: number; iskontoYuzde: number | null }[];
  musteriKur?: number | null;
  musteriKurKaynagi?: string | null;
  musteriKurTarihi?: Date | string | null;
}): TlKarsiligi | null {
  if (teklif.paraBirimi === "TRY" || !teklif.musteriKur) return null;
  const t = musteriToplami(teklif);
  return tlHesapla(t.tutar, t.ek, teklif.paraBirimi, teklif.musteriKur, teklif.musteriKurKaynagi, teklif.musteriKurTarihi);
}

// Müşteriye giden kısa not (link sayfası, PDF, e-posta)
export const TL_NOTU = "TL karşılığı bilgi amaçlıdır; faturada fatura günündeki kur esas alınır.";
