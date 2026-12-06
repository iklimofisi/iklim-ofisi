// -----------------------------------------------------------------------------
// TEDARİKÇİ ALIŞ LİSTESİ PDF'İNDEN ÜRÜN KODU → (LİSTE FİYATI, ALIŞ FİYATI)
// Ör. Niva "Bayi Alış" listesi: her satırda model kodu, takılabilir ölçüler,
// "Liste Satış Fiyatı" ve "Bayi Alış" sütunları. Satırdaki son tutar alış,
// ondan önceki tutar liste fiyatıdır (tek tutar varsa yalnız alış alınır).
// Saf fonksiyon: veritabanına ve dosyaya dokunmaz (test edilebilir).
// -----------------------------------------------------------------------------

import { kodSadele } from "@/lib/fiyat-alis";

export type AlisPdfParca = { s: string; x: number; y: number };
export type AlisPdfSayfa = { items: AlisPdfParca[] };
export type AlisSatiri = { kod: string; liste: number | null; alis: number };

// Ürün kodu: büyük harf önek + tire + harf/rakam (KLC-L85, KLC-EDSH6010, KEH-35 ...)
const KOD = /\b([A-ZÇĞİÖŞÜ]{2,6}-[A-Z0-9]{2,}(?:-[A-Z0-9]+)*)\b/;
// Türkçe tutar: 19.820,00 · 125.060,00 · 820,50
const TUTAR = /(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(?!\d)/g;


function tutarlar(metin: string): number[] {
  const sonuc: number[] = [];
  for (const m of metin.matchAll(TUTAR)) {
    const n = Number(m[1].replace(/\./g, "") + "." + m[2]);
    if (Number.isFinite(n) && n > 0) sonuc.push(n);
  }
  return sonuc;
}

// Aynı yükseklikteki parçaları soldan sağa birleştirerek satırlar
export function alisSatirMetinleri(sayfalar: AlisPdfSayfa[]): string[] {
  const satirlar: string[] = [];
  for (const s of sayfalar) {
    const og = s.items.filter((i) => i.s && i.s.trim()).sort((a, b) => a.y - b.y || a.x - b.x);
    const gruplar: AlisPdfParca[][] = [];
    for (const i of og) {
      const g = gruplar[gruplar.length - 1];
      if (g && Math.abs(i.y - g[0].y) <= 3) g.push(i);
      else gruplar.push([i]);
    }
    for (const g of gruplar) satirlar.push(g.sort((a, b) => a.x - b.x).map((i) => i.s.trim()).join(" "));
  }
  return satirlar;
}

export function alisListesiAyikla(sayfalar: AlisPdfSayfa[]): AlisSatiri[] {
  const bulunan = new Map<string, AlisSatiri>();
  for (const satir of alisSatirMetinleri(sayfalar)) {
    const k = satir.match(KOD);
    if (!k) continue;
    // Koddan sonraki kısımdaki tutarlar (ölçüler "85 cm" gibi virgülsüz olduğundan karışmaz)
    const t = tutarlar(satir.slice((k.index ?? 0) + k[0].length));
    if (!t.length) continue;
    const alis = t[t.length - 1];
    const liste = t.length >= 2 ? t[t.length - 2] : null;
    // Alış liste fiyatından büyük olamaz: sütunlar ters okunduysa satırı alma
    if (liste !== null && alis > liste) continue;
    const kod = kodSadele(k[1]);
    if (!bulunan.has(kod)) bulunan.set(kod, { kod, liste, alis });
  }
  return Array.from(bulunan.values());
}
