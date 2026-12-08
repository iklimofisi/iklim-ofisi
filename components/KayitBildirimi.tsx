"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { BILDIRIM_OLAYI } from "@/lib/bildirim";

// Panelde kaydet/sil sonrası sağ üstte görünen kısa bildirim.
// Sunucu işlemi "?mesaj=..." ile yönlendirir; bildirim birkaç saniye görünür,
// sonra adres çubuğundaki mesaj temizlenir (sayfa yenilenince tekrar çıkmaz).
const MESAJLAR: Record<string, string> = {
  "sablon-eklendi": "Teklif notu eklendi.",
  "sablon-guncellendi": "Teklif notu kaydedildi.",
  "sablon-silindi": "Teklif notu silindi.",
  "sirket-kaydedildi": "Şirket bilgileri kaydedildi.",
  "alis-listesi-yuklendi": "Alış listesi okundu; alış fiyatları güncellendi. Sonuç, listenin üstündeki alış kutusunda yazıyor.",
  "kurumsal-kaydedildi": "Kurumsal site ayarları kaydedildi; sitede hemen görünür.",
  kaydedildi: "Kaydedildi.",
  "eposta-gonderildi": "E-posta gönderildi.",
  "teklif-olusturuldu": "Teklif kaydedildi.",
  "teklif-guncellendi": "Teklif güncellendi.",
  "sozlesme-olusturuldu": "Sözleşme taslağı oluşturuldu.",
  "sozlesme-kaydedildi": "Sözleşme kaydedildi.",
  "sozlesme-kalemler": "Kalemler tekliften yeniden alındı.",
  "sozlesme-silindi": "Sözleşme taslağı silindi.",
  "paylasim-olusturuldu": "Teklif linki oluşturuldu. Şimdi WhatsApp ile gönderebilirsiniz.",
  "fiyat-listesi-kaydedildi": "Fiyat listesi kaydedildi.",
  "fiyat-listesi-kopyalandi": "Fiyat listesi kopyalandı. Şu an kopyayı düzenliyorsunuz.",
  "kaya-guncellendi": "Kaya'nın yeni listesi okundu; fiyatlar %5 eklenerek güncellendi. Değişen ürünler tabloda işaretli ve e-postayla bildirildi.",
  "kaya-degisiklik-yok": "Kaya'nın listesi kontrol edildi: fiyatlarda değişiklik yok.",
  "toptan-kar-kaydedildi": "Kâr oranları kaydedildi; satış fiyatları yeniden hesaplandı.",
  "tcl-teklif-okundu": "Tedarikçi teklifi (TCL / Viessmann) okundu ve satınalma teklifi olarak kaydedildi. Kâr oranını yazıp teklif formunu açabilirsiniz.",
  "satinalma-iskonto-kaydedildi": "Alış iskontosu kaydedildi; net alış fiyatları güncellendi.",
  "not-kaydedildi": "Not kaydedildi.",
  "hazir-liste-eklendi": "Liste fotoğraflarıyla birlikte eklendi. PDF almak için yukarıdaki düğmeleri kullanın.",
  "hazir-liste-zaten-var": "Bu liste zaten ekli; mevcut liste açıldı.",
  "hazir-liste-fiyat-geri": "Fiyatlar ilk hâline döndü (Liste Fiyatı ve Satış Fiyatı). Diğer bilgilere dokunulmadı.",
  "hazir-liste-tamamlandi": "Eksik bilgiler tamamlandı: grup, ürün adı, marka, ürün kodu ve takılabilir genişlik / yükseklik. Fiyatlara ve sizin yazdıklarınıza dokunulmadı.",
  "not-kaydedildi-gonderildi": "Not kaydedildi; hatırlatma günü geldiği için mail hemen gönderildi.",
  "isi-hesap-kopyalandi": "Hesap kopyalandı. Şu an kopyayı düzenliyorsunuz.",
  "isi-hesap-teklif": "Isı pompası hesabından teklif taslağı oluşturuldu. Fiyatları girip kaydedin.",
  "klima-hesap-kopyalandi": "Hesap kopyalandı. Şu an kopyayı düzenliyorsunuz.",
  "klima-hesap-teklif": "Klima / VRF hesabından teklif taslağı oluşturuldu. Fiyatları girip kaydedin.",
  "havalandirma-hesap-kopyalandi": "Hesap kopyalandı. Şu an kopyayı düzenliyorsunuz.",
  "havalandirma-hesap-teklif": "Havalandırma hesabından teklif taslağı oluşturuldu. Fiyatları girip kaydedin.",
  "teklif-musteriye-baglandi": "Teklif müşteriye bağlandı. Artık siparişe dönüştürülebilir ve sözleşme hazırlanabilir.",
  "paylasim-iptal": "Teklif linki iptal edildi; eski link artık açılmaz.",
  "fiyat-link-olusturuldu": "Müşteri linki oluşturuldu. Kopyalayıp ya da WhatsApp ile gönderebilirsiniz; fiyatları değiştirdiğinizde link kendiliğinden güncellenir.",
  "fiyat-link-iptal": "Link iptal edildi; bu kişi listeyi artık açamaz.",
  "fiyat-link-urunler": "Linkteki ürünler güncellendi; link adresi aynı kaldı.",
  "fiyat-link-iskonto": "Linkin iskontosu güncellendi; yalnız bu link etkilendi, adres aynı kaldı.",
  "eposta-test-ok": "Deneme e-postası gönderildi. Gelen kutunuzu (ve Spam klasörünü) kontrol edin.",
};

// Hata bildirimleri kırmızı görünür ve daha uzun kalır
const HATALAR: Record<string, string> = {
  "alis-listesi-okunamadi": "Alış listesi OKUNAMADI: PDF'te ürün kodu ve fiyat satırı bulunamadı. Hiçbir fiyat değişmedi.",
  "alis-listesi-dosya-yok": "Önce alış listesi PDF dosyasını seçin.",
  "alis-listesi-buyuk": "Dosya çok büyük (10 MB üstü). Hiçbir fiyat değişmedi.",
  "alis-listesi-yetki": "Alış listesini yalnız maliyet görme yetkisi olanlar yükleyebilir.",
  "fiyat-link-iskonto-hatali": "İskonto 0 ile 100 arasında bir sayı olmalı (ör. 10 ya da 12,5). Link değişmedi.",
  "kurumsal-sql-eksik": "Kaydedilemedi: önce Neon'da prisma/manuel/2026-12-06_kurumsal_site_ayarlari.sql dosyası çalıştırılmalı.",
  "eposta-hatasi": "E-posta GÖNDERİLEMEDİ. Tekrar deneyin; sürerse nedeni Ayarlar → E-posta Durumu bölümünde görünür.",
  "eposta-kur-hatasi": "E-posta GÖNDERİLMEDİ: TL karşılığı için kur yazılmadı ya da anlaşılamadı (örn. 50,75). Kuru düzeltip yeniden gönderin.",
  "eposta-test-hata": "Deneme e-postası GÖNDERİLEMEDİ. Nedeni aşağıdaki listede yazıyor.",
  "fiyat-listesi-eksik": "Fiyat listesi KAYDEDİLMEDİ: liste adı boş olamaz.",
  "not-bos": "Not KAYDEDİLMEDİ: başlık ya da not metni yazın.",
  "not-tarih-yok": "Not KAYDEDİLMEDİ: hatırlatma için geçerli bir gün seçin.",
  "not-yetki": "Bu notu yalnız yazan kişi değiştirebilir.",
  "not-mail-gitmedi": "Not kaydedildi ama hatırlatma maili gönderilemedi (e-posta ayarlarını kontrol edin). Yarın sabah yeniden denenecek.",
  "kaya-guncelleme-hatasi": "Kaya fiyat listesi GÜNCELLENEMEDİ. Nedeni listenin üstündeki kırmızı kutuda yazıyor; mevcut liste korundu.",
  "fiyat-listesi-otomatik": "Bu liste otomatik güncellenir, ürünleri elle değiştirilemez. Değiştirmek için \"İşaretlilerden düzenlenebilir kopya\" kullanın.",
  "toptan-kar-eksik": "Fiyatlar HESAPLANMADI: her marka için 0 ile 500 arası bir kâr yüzdesi yazın.",
  "tcl-teklif-eksik": "Teklif KAYDEDİLMEDİ: proje / satınalma konusu ve tedarikçi seçilmeli.",
  "tcl-teklif-okunamadi": "Teklif KAYDEDİLMEDİ: PDF okunamadı ya da içinde ürün satırı bulunamadı. Dosyanın TCL ya da Viessmann teklif formatında olduğunu kontrol edin.",
  "isi-hesap-eksik": "Hesap OLUŞTURULMADI: hesap adı boş olamaz.",
  "isi-hesap-teklif-eksik": "Teklif OLUŞTURULMADI: müşteri ve teklif başlığı seçilmeli, hesapta en az bir oda olmalı.",
  "klima-hesap-eksik": "Hesap OLUŞTURULMADI: hesap adı boş olamaz.",
  "klima-hesap-teklif-eksik": "Teklif OLUŞTURULMADI: müşteri ve teklif başlığı seçilmeli, hesapta klimalanan en az bir oda olmalı.",
  "havalandirma-hesap-eksik": "Hesap OLUŞTURULMADI: hesap adı boş olamaz.",
  "musterisiz-siparis": "Müşterisiz teklif siparişe dönüştürülemez: önce sayfanın üstündeki kutudan teklifi müşteriye bağlayın.",
  "musterisiz-sozlesme": "Müşterisiz teklif için sözleşme hazırlanamaz: önce sayfanın üstündeki kutudan teklifi müşteriye bağlayın.",
  "musteri-secilmedi": "Teklif müşteriye bağlanmadı: listeden bir müşteri seçin.",
  "havalandirma-hesap-teklif-eksik": "Teklif OLUŞTURULMADI: müşteri ve teklif başlığı seçilmeli, hesapta en az bir santral ve mahal olmalı.",
  "isi-modeli-eksik": "Model KAYDEDİLMEDİ: marka, model ve üç kapasite değeri (A7/W35, A-7/W35, A-7/W55) zorunludur.",
  "fiyat-link-urun-yok": "Link KAYDEDİLMEDİ: en az bir ürün seçili olmalı.",
  "teklif-eksik": "Teklif KAYDEDİLMEDİ: müşteri, başlık veya en az bir açıklamalı kalem eksik.",
  "teklif-kayit-hatasi": "Teklif KAYDEDİLEMEDİ. Nedeni İşlem Geçmişi'nde \"Teklif kaydı BAŞARISIZ\" satırında yazıyor.",
};

export default function KayitBildirimi() {
  const params = useSearchParams();
  const router = useRouter();
  const yol = usePathname();
  const kod = params.get("mesaj");
  const [metin, setMetin] = useState<string | null>(null);
  const [hata, setHata] = useState(false);

  useEffect(() => {
    if (!kod) return;
    const hataMi = Object.prototype.hasOwnProperty.call(HATALAR, kod);
    setHata(hataMi);
    setMetin(hataMi ? HATALAR[kod] : Object.prototype.hasOwnProperty.call(MESAJLAR, kod) ? MESAJLAR[kod] : MESAJLAR.kaydedildi);
    // Adres çubuğundan mesajı kaldır (diğer parametreler kalır)
    const kalan = new URLSearchParams(params.toString());
    kalan.delete("mesaj");
    const q = kalan.toString();
    router.replace(`${yol}${q ? `?${q}` : ""}${typeof window !== "undefined" ? window.location.hash : ""}`, { scroll: false });
  }, [kod, params, router, yol]);

  // Formlar ve butonlar da bildirim gönderebilir (bildirimGoster)
  useEffect(() => {
    const dinle = (e: Event) => {
      const d = (e as CustomEvent<string | { metin: string; hata?: boolean }>).detail;
      const m = typeof d === "string" ? d : d?.metin;
      if (m) {
        setHata(typeof d === "object" && !!d?.hata);
        setMetin(m);
      }
    };
    window.addEventListener(BILDIRIM_OLAYI, dinle);
    return () => window.removeEventListener(BILDIRIM_OLAYI, dinle);
  }, []);

  // Bildirim 3,5 saniye sonra kendiliğinden kapanır
  useEffect(() => {
    if (!metin) return;
    const t = setTimeout(() => setMetin(null), hata ? 9000 : 3500);
    return () => clearTimeout(t);
  }, [metin, hata]);

  if (!metin) return null;
  return (
    <div
      role={hata ? "alert" : "status"}
      aria-live={hata ? "assertive" : "polite"}
      className={`fixed top-4 right-4 z-50 flex items-center gap-2 max-w-md text-white text-sm font-medium px-4 py-3 rounded-lg shadow-lg print:hidden ${
        hata ? "bg-red-700" : "bg-soguk"
      }`}
    >
      <span aria-hidden>{hata ? "✕" : "✓"}</span>
      {metin}
      <button type="button" onClick={() => setMetin(null)} className="ml-2 text-white/70 hover:text-white" aria-label="Kapat">
        ×
      </button>
    </div>
  );
}
