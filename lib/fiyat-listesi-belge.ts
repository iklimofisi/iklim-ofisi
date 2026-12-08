// -----------------------------------------------------------------------------
// FİYAT LİSTESİ PDF'İ (sunucu): panel PDF adresi ve müşteri linki (/f/...) AYNI PDF'i üretir.
// "use server" DEĞİLDİR: dışarıdan çağrılamaz. Yetki kontrolü çağıran adreste yapılır.
// PDF yalnız müşteriye giden bilgileri içerir (alış fiyatı, kâr yok).
// -----------------------------------------------------------------------------
import { prisma } from "@/lib/prisma";
import { getSirketAyarlari } from "@/lib/sirket";
import { fiyatListesiPdfOlustur, type PdfGorsel } from "@/lib/fiyat-listesi-pdf";
import { notEtiketsiz, secimAciklamasi, secimAnahtari } from "@/lib/fiyat-listesi";

export const dosyaAdi = (t: string) =>
  (t
    .replace(/[ğĞ]/g, "g")
    .replace(/[üÜ]/g, "u")
    .replace(/[şŞ]/g, "s")
    .replace(/[ıİ]/g, "i")
    .replace(/[öÖ]/g, "o")
    .replace(/[çÇ]/g, "c")
    .replace(/[^A-Za-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "Fiyat-Listesi") + ".pdf";

// haric: çıkarılacak kalem kimlikleri (panelde seçerek PDF); haricAnahtarlar: çıkarılacak ürünlerin
// seçim anahtarları (müşteri linkinde gizlenen ürünler); iskontoYuzde: müşteri linkinin kendi iskontosu
// (verilirse listenin iskontosu yerine bu uygulanır; null/undefined = listenin iskontosu)
export async function fiyatListesiPdfHazirla(
  id: string,
  haric: Set<string> = new Set(),
  haricAnahtarlar: Set<string> = new Set(),
  iskontoYuzde?: number | null
): Promise<{ pdf: Buffer; baslik: string } | null> {
  const liste = await prisma.fiyatListesi.findUnique({
    where: { id },
    include: { kalemler: { orderBy: { sira: "asc" }, include: { urun: { select: { gorselId: true } } } } },
  });
  if (!liste) return null;

  const kalemler = liste.kalemler
    .filter((k) => !haric.has(k.id) && !(haricAnahtarlar.size > 0 && haricAnahtarlar.has(secimAnahtari(k))))
    .map((k) => ({
      bolum: k.bolum,
      ad: k.ad,
      kod: k.kod,
      marka: k.marka,
      aciklama: k.aciklama,
      birim: k.birim,
      fiyat: k.fiyat,
      fiyat2: k.fiyat2,
      fiyat3: k.fiyat3,
      gorselId: k.gorselId || k.urun?.gorselId || null,
    }));
  const idler = Array.from(new Set(kalemler.map((k) => k.gorselId).filter(Boolean))) as string[];
  // Tablo görünümünde de bölüm fotoğrafı gösterilir (satırlarda fotoğraf yoksa hiç okunmaz)
  const kayitlar = idler.length
    ? await prisma.gorsel.findMany({ where: { id: { in: idler } }, select: { id: true, veri: true, genislik: true, yukseklik: true } })
    : [];
  const gorseller = new Map<string, PdfGorsel>(
    kayitlar.map((g) => [g.id, { veri: new Uint8Array(g.veri), genislik: g.genislik, yukseklik: g.yukseklik }])
  );

  // Hazır listeden eklenmiş ve notları değiştirilmemiş listede (notlar ürüne bağlı etiketler
  // gelmeden önce eklendiyse) hazır listenin etiketli notları kullanılır: PDF'te yalnız
  // seçilen ürünlerle ilgili notlar çıkar. Notlar elle değiştirildiyse kayıtlı notlar kullanılır.
  let notlar = liste.notlar;
  if (notlar) {
    const { HAZIR_LISTELER } = await import("@/lib/hazir-listeler");
    const kayitli = notlar.replace(/\r\n/g, "\n").trim();
    const h = HAZIR_LISTELER.find((x) => x.baslik === liste.baslik && x.notlar && notEtiketsiz(x.notlar).trim() === kayitli && x.notlar.trim() !== kayitli);
    if (h) notlar = h.notlar;
  }
  // Toptan listede PDF'lerden alınan notlar her ürün grubunun kendi ürünlerinin altında çıkar
  // (yalnız seçilen ürünlerle ilgili olanlar); kendi notlarımız en sonda kalır
  let grupNotlari: { grup: string; notlar: string; bolum?: boolean }[] | null = null;
  if (liste.kaynak === "TOPTAN" || liste.kaynak === "BARAN" || liste.kaynak === "VIESSMANN") {
    const { toptanGrupNotlari, toptanDurumOku } = await import("@/lib/toptan-fiyat");
    grupNotlari = toptanGrupNotlari(toptanDurumOku(liste.kaynakDurum, liste.kaynak));
  }

  // Ürün seçerek alınan PDF'te başlık altındaki açıklama yalnız seçilen ürünlerin bölümlerini sayar
  // (listenin tamamı basılıyorsa kayıtlı açıklama olduğu gibi kalır)
  const aciklama = liste.aciklama && kalemler.length > 0 && kalemler.length < liste.kalemler.length ? secimAciklamasi(kalemler) || liste.aciklama : liste.aciklama;

  const sirket = await getSirketAyarlari();
  const iskonto = iskontoYuzde !== null && iskontoYuzde !== undefined ? Math.min(100, Math.max(0, iskontoYuzde)) : liste.iskontoYuzde;
  const pdf = fiyatListesiPdfOlustur({ ...liste, iskontoYuzde: iskonto, aciklama, notlar, grupNotlari }, kalemler, gorseller, sirket);

  return { pdf, baslik: liste.baslik };
}
