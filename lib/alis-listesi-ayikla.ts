// -----------------------------------------------------------------------------
// TEDARİKÇİ ALIŞ LİSTESİ PDF'İNDEN ÜRÜN KODU → (LİSTE FİYATI, ALIŞ FİYATI, GRUP, ÖLÇÜLER)
// Ör. Niva "Bayi Alış" listesi: grup başlıkları ("Linda Genel Tip Isıtıcısız - 220V"), her satırda
// model kodu, takılabilir genişlik / yükseklik, "Liste Satış Fiyatı" ve "Bayi Alış" sütunları.
// Satırdaki son tutar alış, ondan önceki tutar liste fiyatıdır (tek tutar varsa yalnız alış alınır).
// alisListesiPlani: PDF ile fiyat listesini karşılaştırır → eşleşen (fiyat / ölçü güncellenecek),
// yeni (PDF'te var, listede yok → eklenecek), çıkacak (listede var, PDF'te yok → üretimden kalkmış).
// Saf fonksiyonlar: veritabanına ve dosyaya dokunmaz; tarayıcı (önizleme) ve sunucu (kayıt) aynısını kullanır.
// -----------------------------------------------------------------------------

import { kodSadele } from "@/lib/fiyat-alis";

export type AlisPdfParca = { s: string; x: number; y: number };
export type AlisPdfSayfa = { items: AlisPdfParca[] };
export type AlisSatiri = {
  kod: string;
  liste: number | null;
  alis: number;
  grup?: string; // PDF'teki grup başlığı (voltaj bilgisi atılmış): "Linda Genel Tip Isıtıcısız"
  genislik?: string; // "85 cm"
  yukseklik?: string; // "300 cm" / "12 metre"
};

// Ürün kodu: büyük harf önek + tire + harf/rakam (KLC-L85, KLC-EDSH6010, KEH-35 ...)
const KOD = /\b([A-ZÇĞİÖŞÜ]{2,6}-[A-Z0-9]{2,}(?:-[A-Z0-9]+)*)\b/;
// Türkçe tutar: 19.820,00 · 125.060,00 · 820,50
const TUTAR = /(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(?!\d)/g;
// Ölçü: "85 cm", "12 metre", "1,5 m"
const OLCU = /(\d+(?:[.,]\d+)?)\s*(cm|mm|metre|m)(?![a-zçğıöşü])/gi;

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
    for (const g of gruplar) satirlar.push(g.sort((a, b) => a.x - b.x).map((i) => i.s.trim()).join(" ").replace(/\s+/g, " "));
  }
  return satirlar;
}

// Grup başlığı mı? (kod ve tutar yok; en az iki kelime; tablo başlığı / not değil)
function grupBasligi(satir: string): string | null {
  if (KOD.test(satir) || tutarlar(satir).length) return null;
  if (/fiyat|kdv|model kodu|takılabilir|genişlik|yükseklik|görsel/i.test(satir)) return null;
  const temiz = satir.replace(/\s*[-–]\s*\d+\s*V\b.*$/i, "").trim();
  if (temiz.split(/\s+/).filter((k) => /[A-Za-zÇĞİÖŞÜçğıöşü]{3,}/.test(k)).length < 2) return null;
  return temiz.slice(0, 120);
}

export function alisListesiAyikla(sayfalar: AlisPdfSayfa[]): AlisSatiri[] {
  const bulunan = new Map<string, AlisSatiri>();
  let grup = "";
  let grupSatirlari: AlisSatiri[] = [];
  // Birleştirilmiş hücre: grubun ortak yüksekliği yalnız bir satırda yazar → gruptaki diğer satırlara da verilir
  const grubuKapat = () => {
    const yukseklikler = Array.from(new Set(grupSatirlari.map((s) => s.yukseklik).filter(Boolean)));
    if (yukseklikler.length === 1) for (const s of grupSatirlari) if (!s.yukseklik) s.yukseklik = yukseklikler[0];
    grupSatirlari = [];
  };
  for (const satir of alisSatirMetinleri(sayfalar)) {
    const k = satir.match(KOD);
    if (!k) {
      const b = grupBasligi(satir);
      if (b) {
        grubuKapat();
        grup = b;
      }
      continue;
    }
    // Koddan sonraki kısımdaki tutarlar (ölçüler "85 cm" gibi virgülsüz olduğundan karışmaz)
    const sonrasi = satir.slice((k.index ?? 0) + k[0].length);
    const t = tutarlar(sonrasi);
    if (!t.length) continue;
    const alis = t[t.length - 1];
    const liste = t.length >= 2 ? t[t.length - 2] : null;
    // Alış liste fiyatından büyük olamaz: sütunlar ters okunduysa satırı alma
    if (liste !== null && alis > liste) continue;
    const kod = kodSadele(k[1]);
    if (bulunan.has(kod)) continue;
    // Ölçüler: koddan sonra, ilk tutardan önce
    const ilkTutar = sonrasi.search(/₺|\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}/);
    const olculer = Array.from((ilkTutar >= 0 ? sonrasi.slice(0, ilkTutar) : sonrasi).matchAll(OLCU)).map((m) => `${m[1]} ${m[2].toLowerCase()}`);
    const s: AlisSatiri = { kod, liste, alis };
    if (grup) s.grup = grup;
    if (olculer[0]) s.genislik = olculer[0];
    if (olculer[1]) s.yukseklik = olculer[1];
    bulunan.set(kod, s);
    grupSatirlari.push(s);
  }
  grubuKapat();
  return Array.from(bulunan.values());
}

// ----------------------------------------------------------------------------- PLAN
export type ListeKalemi = {
  id?: string;
  kod: string | null;
  ad: string;
  bolum: string;
  aciklama: string | null;
  marka?: string | null;
  birim?: string;
  gorselId?: string | null;
};
export type EslesenSatir = { satir: AlisSatiri; kalem: ListeKalemi; yeniAd?: string; yeniAciklama?: string };
export type YeniSatir = { satir: AlisSatiri; bolum: string; ad: string; aciklama: string | null; kardes: ListeKalemi | null };
export type AlisPlani = {
  eslesen: EslesenSatir[];
  yeni: YeniSatir[];
  cikacak: ListeKalemi[];
  // PDF listenin çoğuyla eşleşmiyorsa (yanlış PDF olabilir) hiçbir ürün çıkarılmaz
  cikarmaEngellendi: boolean;
};

const GEN = /(Takılabilir Genişlik\s+)([^\n]+)/;
const YUK = /(Takılabilir Yükseklik\s+)([^\n]+)/;
const sade = (m: string) => m.toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();

function olcuOku(aciklama: string | null | undefined): { g?: string; y?: string } {
  const a = aciklama ?? "";
  return { g: a.match(GEN)?.[2]?.trim(), y: a.match(YUK)?.[2]?.trim() };
}

function adOlcusunuDegistir(ad: string, eski: string | undefined, yeni: string | undefined): string | null {
  if (!eski || !yeni || sade(eski) === sade(yeni)) return null;
  return ad.endsWith(` ${eski}`) ? `${ad.slice(0, ad.length - eski.length)}${yeni}` : null;
}

export function alisListesiPlani(kalemler: ListeKalemi[], satirlar: AlisSatiri[]): AlisPlani {
  const pdfKod = new Map(satirlar.map((s) => [kodSadele(s.kod), s]));
  const listeKod = new Map<string, ListeKalemi>();
  for (const k of kalemler) {
    const kod = kodSadele(k.kod);
    if (kod && !listeKod.has(kod)) listeKod.set(kod, k);
  }

  const eslesen: EslesenSatir[] = [];
  for (const [kod, kalem] of Array.from(listeKod.entries())) {
    const satir = pdfKod.get(kod);
    if (!satir) continue;
    const e: EslesenSatir = { satir, kalem };
    // Ölçü bilgisi (açıklamadaki "Takılabilir Genişlik / Yükseklik") PDF'ten farklıysa düzeltilir
    const { g, y } = olcuOku(kalem.aciklama);
    if (kalem.aciklama && (g || y)) {
      let ac = kalem.aciklama;
      if (g && satir.genislik && sade(g) !== sade(satir.genislik)) ac = ac.replace(GEN, `$1${satir.genislik}`);
      if (y && satir.yukseklik && sade(y) !== sade(satir.yukseklik)) ac = ac.replace(YUK, `$1${satir.yukseklik}`);
      if (ac !== kalem.aciklama) {
        e.yeniAciklama = ac;
        const ad = adOlcusunuDegistir(kalem.ad, g, satir.genislik) ?? adOlcusunuDegistir(kalem.ad, y, satir.yukseklik);
        if (ad) e.yeniAd = ad;
      }
    }
    eslesen.push(e);
  }

  // Yeni ürünler: grubu listedeki bir bölümle eşleşirse o bölüme, son ürününün fotoğraf / marka / ad kalıbıyla
  const yeni: YeniSatir[] = [];
  for (const satir of satirlar) {
    if (listeKod.has(kodSadele(satir.kod))) continue;
    const grup = satir.grup ? sade(satir.grup) : "";
    const ayniBolum = grup
      ? kalemler.filter((k) => sade(k.bolum) === grup).concat(kalemler.filter((k) => sade(k.bolum) !== grup && k.bolum && (sade(k.bolum).startsWith(grup) || grup.startsWith(sade(k.bolum)))))
      : [];
    const kardes = ayniBolum.length ? ayniBolum[ayniBolum.length - 1] : null;
    const bolum = kardes?.bolum ?? satir.grup ?? "Yeni ürünler";
    let ad = `${bolum} ${satir.kod}`;
    let aciklama: string | null = null;
    if (kardes) {
      const { g, y } = olcuOku(kardes.aciklama);
      const a = adOlcusunuDegistir(kardes.ad, g, satir.genislik) ?? adOlcusunuDegistir(kardes.ad, y, satir.yukseklik);
      if (a) ad = a;
      if (kardes.aciklama && (g || y)) {
        aciklama = kardes.aciklama;
        if (g && satir.genislik) aciklama = aciklama.replace(GEN, `$1${satir.genislik}`);
        if (y && satir.yukseklik) aciklama = aciklama.replace(YUK, `$1${satir.yukseklik}`);
      }
    }
    if (!aciklama && (satir.genislik || satir.yukseklik))
      aciklama = [satir.genislik && `Takılabilir Genişlik ${satir.genislik}`, satir.yukseklik && `Takılabilir Yükseklik ${satir.yukseklik}`]
        .filter(Boolean)
        .join("\n");
    yeni.push({ satir, bolum, ad: ad.slice(0, 300), aciklama, kardes });
  }

  // Listede olup PDF'te olmayan (kodlu) ürünler
  const cikacakAday = Array.from(listeKod.entries())
    .filter(([kod]) => !pdfKod.has(kod))
    .map(([, k]) => k);
  const cikarmaEngellendi = cikacakAday.length > 0 && eslesen.length < Math.ceil(listeKod.size / 2);
  return { eslesen, yeni, cikacak: cikarmaEngellendi ? [] : cikacakAday, cikarmaEngellendi };
}
