// -----------------------------------------------------------------------------
// TEKLİF DOSYA / SAYFA ADI
// Teklif PDF'i indirilirken, e-postaya eklenirken ya da sayfa "PDF olarak kaydet" ile
// yazdırılırken dosya adı teklifin adıyla gelir:
//   "İklim Ofisi - İŞGYO TUZLA PROJESİ SAMSUNG VRF SİSTEMİ - IKL-2026-00042"
// (Tarayıcı "PDF olarak kaydet"te sayfa başlığını (title) dosya adı yapar.)
// Saf fonksiyonlar; veritabanına dokunmaz.
// -----------------------------------------------------------------------------

// Belgede yazan teklif kodu (PDF ve teklif sayfasıyla aynı): IKL-<ilk hazırlanma yılı>-<5 hane sıra>
export function teklifBelgeKodu(teklifNo: number, ilkTarih: Date): string {
  return `IKL-${new Date(ilkTarih).getFullYear()}-${String(teklifNo).padStart(5, "0")}`;
}

// Windows / tarayıcıların dosya adında kabul etmediği karakterler atılır
function temizle(s: string): string {
  return s
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.\s]+$/, "");
}

// "İklim Ofisi - <başlık> - <kod>[ - <ek>]" (uzantısız)
export function teklifDosyaAdi(baslik: string | null | undefined, kod: string, ek?: string): string {
  const b = temizle(baslik ?? "").slice(0, 110);
  return [`İklim Ofisi`, b, kod, ek ? temizle(ek) : ""].filter(Boolean).join(" - ");
}

// Content-Disposition: Türkçe harfli ad (filename*) + eski tarayıcılar için ASCII karşılığı
export function pdfDosyaBasligi(ad: string, indir: boolean): string {
  const tam = ad.toLowerCase().endsWith(".pdf") ? ad : `${ad}.pdf`;
  const ascii = tam
    .replace(/[İI]/g, "I")
    .replace(/ı/g, "i")
    .replace(/[Şş]/g, (h) => (h === "Ş" ? "S" : "s"))
    .replace(/[Ğğ]/g, (h) => (h === "Ğ" ? "G" : "g"))
    .replace(/[Üü]/g, (h) => (h === "Ü" ? "U" : "u"))
    .replace(/[Öö]/g, (h) => (h === "Ö" ? "O" : "o"))
    .replace(/[Çç]/g, (h) => (h === "Ç" ? "C" : "c"))
    .normalize("NFKD")
    .replace(/[^\x20-\x7e]/g, "")
    .replace(/["\\]/g, "");
  return `${indir ? "attachment" : "inline"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(tam)}`;
}
