// -----------------------------------------------------------------------------
// FİYAT LİSTESİ ALIŞ FİYATLARI (yalnız panelde; PDF'e ve müşteri linkine girmez)
// Alış iki yerden gelir, ürün koduna göre:
//   1) Panelden yüklenen tedarikçi alış listesi PDF'i (FiyatListesi.alisListesi; ör. Niva bayi alış listesi)
//   2) Hazır listedeki bayi / taşeron alışı (lib/hazir-listeler.ts)
// Yüklenen liste varsa o geçerlidir. "Satış = alış + kâr %" (satisKarYuzde) doluysa
// iki fiyatlı listede satış fiyatı her ürün için alıştan hesaplanır.
// Saf fonksiyonlar: hem sunucu (kaydetme) hem tarayıcı (düzenleyici) aynı hesabı kullanır.
// -----------------------------------------------------------------------------

export const kodSadele = (k: string | null | undefined) => String(k ?? "").toUpperCase().replace(/\s+/g, "").trim();

export type AlisListesiKalemi = { kod: string; liste: number | null; alis: number };
export type AlisListesiKaydi = {
  dosya: string;
  tarih: string; // ISO
  kalemler: AlisListesiKalemi[];
  eslesen: number; // listede kodu bulunan ürün sayısı
  listedeYok: string[]; // PDF'te olup listede olmayan kodlar
  pdfteYok: string[]; // listede olup PDF'te olmayan kodlar
  listeGuncellendi: boolean;
  eklenen?: string[]; // bu yüklemede listeye eklenen yeni ürün kodları
  cikarilan?: string[]; // bu yüklemede listeden çıkarılan (üretimden kalkmış) ürün kodları
  cikarmaEngellendi?: boolean; // PDF listenin çoğuyla eşleşmediği için ürün çıkarılmadı
};

export function alisListesiOku(json: string | null | undefined): AlisListesiKaydi | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json) as Partial<AlisListesiKaydi>;
    if (!v || !Array.isArray(v.kalemler)) return null;
    const kalemler = v.kalemler
      .filter((k) => k && typeof k.kod === "string" && typeof k.alis === "number" && k.alis > 0)
      .map((k) => ({ kod: kodSadele(k.kod), liste: typeof k.liste === "number" ? k.liste : null, alis: k.alis }));
    return {
      dosya: String(v.dosya ?? ""),
      tarih: String(v.tarih ?? ""),
      kalemler,
      eslesen: Number(v.eslesen ?? 0) || 0,
      listedeYok: Array.isArray(v.listedeYok) ? v.listedeYok.map(String) : [],
      pdfteYok: Array.isArray(v.pdfteYok) ? v.pdfteYok.map(String) : [],
      listeGuncellendi: !!v.listeGuncellendi,
      eklenen: Array.isArray(v.eklenen) ? v.eklenen.map(String) : [],
      cikarilan: Array.isArray(v.cikarilan) ? v.cikarilan.map(String) : [],
      cikarmaEngellendi: !!v.cikarmaEngellendi,
    };
  } catch {
    return null;
  }
}

// Ürün kodu → temel alış (zam uygulanmamış). Yüklenen liste hazır listenin önüne geçer.
export function alisHaritasi(
  yuklenen: AlisListesiKaydi | null,
  hazir: Record<string, number> | null
): Record<string, number> | null {
  const sonuc: Record<string, number> = {};
  if (hazir) for (const [kod, a] of Object.entries(hazir)) if (a > 0) sonuc[kodSadele(kod)] = a;
  if (yuklenen) for (const k of yuklenen.kalemler) sonuc[kodSadele(k.kod)] = k.alis;
  return Object.keys(sonuc).length ? sonuc : null;
}

export function haritadanAlis(harita: Record<string, number> | null | undefined, kod: string | null | undefined): number | undefined {
  if (!harita || !kod) return undefined;
  const a = harita[kodSadele(kod)];
  return a && a > 0 ? a : undefined;
}

// Alışa zam / indirim % (ör. +30, −5); null = yok
export function zamliAlis(alis: number, zamYuzde: number | null | undefined): number {
  if (zamYuzde === null || zamYuzde === undefined || zamYuzde === 0) return alis;
  return Math.round(alis * (1 + zamYuzde / 100) * 100) / 100;
}

// Satış = alış × (1 + kâr %). TL'de tam liraya, dövizde kuruşa yuvarlanır.
export function kardanSatis(alis: number, karYuzde: number, paraBirimi: string): number {
  const n = alis * (1 + Math.max(0, karYuzde) / 100);
  return paraBirimi === "TRY" ? Math.round(n) : Math.round(n * 100) / 100;
}
