// -----------------------------------------------------------------------------
// VIESSMANN (KAYA KLİMA) PDF'İNİ TARAYICIDA OKUMA
// Kaya Klima'nın fiyat PDF'leri afiş tasarımıdır; yazıların çoğu resimdir. Her sayfa
// tarayıcıda resme çevrilir (pdf.js), renkli kutulardaki beyaz yazılar okunabilsin diye
// koyu zeminler ters çevrilir ve sayfa iki kez okunur (Tesseract): Türkçe genel okuma
// (BTU, tip ve model adları) ve yalnız rakam okuması (fiyatlar). Fiyat ve kapasiteler ayrıca
// yakın planda (2 kat büyütülerek) bir kez daha okunur; okumalar uyuşmazsa satır işaretlenir.
// PDF'in yazı katmanında olan fiyatlar doğrudan alınır. Dosya hiçbir yere gönderilmez;
// sunucuya yalnız kullanıcının onayladığı ürün ve fiyatlar gider. Yalnız istemciden çağrılır.
// -----------------------------------------------------------------------------
import { ocrKutuphaneleri } from "@/lib/tarayici-ocr";
import { kirpilacaklar, viessmannAyikla, type OcrKutu, type ViessmannSayfa, type ViessmannOkuma } from "@/lib/viessmann-liste-ayikla";

const OLCEK = 4; // 72 dpi × 4 ≈ 288 dpi
const EN_FAZLA_SAYFA = 8;
const GORSEL_EN = 1100; // önizlemede gösterilen sayfa görüntüsünün genişliği (piksel)

type Gorunum = { width: number; height: number; transform: number[] };
type YaziParcasi = { str: string; transform: number[]; width: number };
type Sayfa = {
  cleanup?: () => void;
  getViewport: (o: { scale: number }) => Gorunum;
  render: (o: { canvasContext: CanvasRenderingContext2D; viewport: unknown }) => { promise: Promise<void> };
  getTextContent: () => Promise<{ items: YaziParcasi[] }>;
};
type Belge = { numPages: number; getPage: (n: number) => Promise<Sayfa>; destroy: () => Promise<void> };
type PdfJs = { getDocument: (o: { data: Uint8Array }) => { promise: Promise<Belge> } };
type Kelime = { text: string; bbox: { x0: number; y0: number; x1: number; y1: number } };
type Isci = {
  setParameters: (p: Record<string, string>) => Promise<unknown>;
  recognize: (g: Blob) => Promise<{ data: { text: string; words?: Kelime[]; tsv?: string } }>;
  terminate: () => Promise<unknown>;
};
type TesseractJs = { createWorker: (dil: string, oem?: number, s?: { logger?: (m: { status: string; progress: number }) => void }) => Promise<Isci> };

export type ViessmannDosyaOkuma = ViessmannOkuma & { dosya: string; gorseller: string[] };

// Renkli / koyu kutulardaki açık renk yazıları koyu yazıya çevirir:
// her piksel için R,G,B'nin en küçüğü alınır (kırmızı ve siyah zemin koyu, beyaz yazı açık kalır),
// çevresi (≈61 piksel) çoğunlukla koyu olan bölgeler ters çevrilir.
function onIsle(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const veri = ctx.getImageData(0, 0, w, h);
  const p = veri.data;
  // Koyu piksel sayısı 4×4 bloklar hâlinde tutulur (tam çözünürlükte toplam tablosu ~32 MB bellek ister)
  const B = 4;
  const bw = Math.ceil(w / B);
  const bh = Math.ceil(h / B);
  const W = bw + 1;
  const koyu = new Uint32Array(W * (bh + 1));
  const adet = new Uint32Array(W * (bh + 1));
  for (let by = 0; by < bh; by++) {
    let sk = 0;
    let sa = 0;
    for (let bx = 0; bx < bw; bx++) {
      for (let y = by * B; y < Math.min(h, by * B + B); y++)
        for (let x = bx * B; x < Math.min(w, bx * B + B); x++) {
          const i = (y * w + x) * 4;
          sk += Math.min(p[i], p[i + 1], p[i + 2]) < 128 ? 1 : 0;
          sa += 1;
        }
      koyu[(by + 1) * W + bx + 1] = koyu[by * W + bx + 1] + sk;
      adet[(by + 1) * W + bx + 1] = adet[by * W + bx + 1] + sa;
    }
  }
  const r = Math.max(1, Math.round((61 * OLCEK) / 4 / 2 / B));
  for (let y = 0; y < h; y++) {
    const by = (y / B) | 0;
    const y0 = Math.max(0, by - r);
    const y1 = Math.min(bh, by + r + 1);
    for (let x = 0; x < w; x++) {
      const bx = (x / B) | 0;
      const x0 = Math.max(0, bx - r);
      const x1 = Math.min(bw, bx + r + 1);
      const k = koyu[y1 * W + x1] - koyu[y0 * W + x1] - koyu[y1 * W + x0] + koyu[y0 * W + x0];
      const n = adet[y1 * W + x1] - adet[y0 * W + x1] - adet[y1 * W + x0] + adet[y0 * W + x0];
      const i = (y * w + x) * 4;
      const g = Math.min(p[i], p[i + 1], p[i + 2]);
      const d = k * 2 > n ? 255 - g : g;
      p[i] = p[i + 1] = p[i + 2] = d;
      p[i + 3] = 255;
    }
  }
  ctx.putImageData(veri, 0, 0);
}

// Tuval → PNG dosyası. Tesseract'a tuval doğrudan verilirse kendisi dönüştürüyor; bellek yetmeyince
// dönüşüm boş kalıyor ve okuma hiç bitmeden asılı kalıyordu. Burada kontrol edilip açık hata verilir.
const BELLEK = "Tarayıcının belleği yetmedi. Diğer sekmeleri kapatıp sayfayı yenileyin ve PDF'leri tek tek yükleyin.";
async function pngYap(t: HTMLCanvasElement): Promise<Blob> {
  const b = await new Promise<Blob | null>((tamam) => {
    try {
      t.toBlob(tamam, "image/png");
    } catch {
      tamam(null);
    }
  });
  if (!b || !b.size) throw new Error(BELLEK);
  return b;
}

// Okuma süresiz asılı kalmasın: bir okuma bu sürede bitmezse açık hata verilir
function sureli<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((tamam, hata) => {
    const t = setTimeout(() => hata(new Error("Okuma çok uzun sürdü (tarayıcı yavaş ya da belleği az). Sayfayı yenileyip PDF'leri tek tek yükleyin.")), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        tamam(v);
      },
      (e) => {
        clearTimeout(t);
        hata(e);
      }
    );
  });
}

// Tesseract sonucu → kelime kutuları (words yoksa TSV'den)
function kelimeler(d: { words?: Kelime[]; tsv?: string }): OcrKutu[] {
  if (Array.isArray(d.words) && d.words.length)
    return d.words.filter((k) => k.text?.trim()).map((k) => ({ s: k.text.trim(), x0: k.bbox.x0, y0: k.bbox.y0, x1: k.bbox.x1, y1: k.bbox.y1 }));
  const sonuc: OcrKutu[] = [];
  for (const satir of (d.tsv ?? "").split("\n")) {
    const a = satir.split("\t");
    if (a.length < 12 || a[0] !== "5" || !a[11].trim()) continue;
    const [x, y, w, h] = a.slice(6, 10).map(Number);
    sonuc.push({ s: a[11].trim(), x0: x, y0: y, x1: x + w, y1: y + h });
  }
  return sonuc;
}

// PDF yazı katmanı → sayfa pikselinde kutular
function yaziKatmani(parcalar: YaziParcasi[], vp: Gorunum): OcrKutu[] {
  const [a1, b1, c1, d1, e1, f1] = vp.transform;
  return parcalar
    .filter((p) => p.str && p.str.trim())
    .map((p) => {
      const [a2, b2, c2, d2, e2, f2] = p.transform;
      const m = [a1 * a2 + c1 * b2, b1 * a2 + d1 * b2, a1 * c2 + c1 * d2, b1 * c2 + d1 * d2, a1 * e2 + c1 * f2 + e1, b1 * e2 + d1 * f2 + f1];
      const yukseklik = Math.hypot(m[2], m[3]);
      return { s: p.str.trim(), x0: m[4], y0: m[5] - yukseklik, x1: m[4] + p.width * OLCEK, y1: m[5] };
    });
}

export async function viessmannPdfOku(dosya: File, ilerleme?: (mesaj: string) => void): Promise<ViessmannDosyaOkuma> {
  ilerleme?.("OCR hazırlanıyor (ilk seferde birkaç saniye sürebilir)…");
  const k = await ocrKutuphaneleri();
  const pdfjs = k.pdfjs as PdfJs;
  const tesseract = k.tesseract as TesseractJs;
  const belge = await pdfjs.getDocument({ data: new Uint8Array(await dosya.arrayBuffer()) }).promise;
  const sayfaSayisi = Math.min(belge.numPages, EN_FAZLA_SAYFA);
  let tr: Isci | null = null;
  let rakam: Isci | null = null;
  const sayfalar: ViessmannSayfa[] = [];
  const gorseller: string[] = [];
  try {
    const logger = (m: { status: string; progress: number }) => {
      if (m.status === "loading language traineddata") ilerleme?.(`Dil dosyası yükleniyor… %${Math.round((m.progress || 0) * 100)}`);
    };
    tr = await tesseract.createWorker("tur", 1, { logger });
    rakam = await tesseract.createWorker("eng", 1, { logger });
    await rakam.setParameters({ tessedit_char_whitelist: "0123456789." });
    for (let n = 1; n <= sayfaSayisi; n++) {
      ilerleme?.(`${dosya.name}: sayfa ${n} / ${sayfaSayisi} okunuyor…`);
      const sayfa = await belge.getPage(n);
      const vp = sayfa.getViewport({ scale: OLCEK });
      const tuval = document.createElement("canvas");
      tuval.width = Math.ceil(vp.width);
      tuval.height = Math.ceil(vp.height);
      const ctx = tuval.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("Tarayıcı sayfayı çizemedi.");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, tuval.width, tuval.height);
      await sayfa.render({ canvasContext: ctx, viewport: vp }).promise;

      // Önizleme görüntüsü (kullanıcı fiyatları buna bakarak kontrol eder)
      const kucuk = document.createElement("canvas");
      kucuk.width = GORSEL_EN;
      kucuk.height = Math.round((tuval.height * GORSEL_EN) / tuval.width);
      kucuk.getContext("2d")?.drawImage(tuval, 0, 0, kucuk.width, kucuk.height);
      gorseller.push(kucuk.toDataURL("image/jpeg", 0.8));
      kucuk.width = kucuk.height = 0;

      const metin = yaziKatmani((await sayfa.getTextContent()).items, vp);
      onIsle(ctx, tuval.width, tuval.height);
      await tr.setParameters({ tessedit_pageseg_mode: "11" });
      await rakam.setParameters({ tessedit_pageseg_mode: "11" });
      const sayfaPng = await pngYap(tuval);
      const etiket = kelimeler((await sureli(tr.recognize(sayfaPng), 180_000)).data);
      const sayi = kelimeler((await sureli(rakam.recognize(sayfaPng), 180_000)).data);

      // Yakın plan okumaları
      const kirpim: Record<string, string> = {};
      const liste = kirpilacaklar({ w: tuval.width, h: tuval.height, etiket, sayi, metin });
      if (liste.length) {
        ilerleme?.(`${dosya.name}: sayfa ${n} / ${sayfaSayisi} — fiyatlar yakından okunuyor…`);
        await tr.setParameters({ tessedit_pageseg_mode: "7" });
        await rakam.setParameters({ tessedit_pageseg_mode: "7" });
        const parca = document.createElement("canvas");
        const pctx = parca.getContext("2d");
        // Önce tek satırlık okumalar (psm 7), sonra tip kutuları: simgeli, çok satırlı kutu iki ayrı
        // kipte okunur (seyrek yazı psm 11 + düz blok psm 6) ve iki okuma birlikte değerlendirilir
        const sirali = [...liste.filter((k) => k.tur !== "BLOK"), ...liste.filter((k) => k.tur === "BLOK")];
        for (const kp of sirali) {
          const x0 = Math.max(0, Math.floor(kp.x0));
          const y0 = Math.max(0, Math.floor(kp.y0));
          const w = Math.min(tuval.width, Math.ceil(kp.x1)) - x0;
          const h = Math.min(tuval.height, Math.ceil(kp.y1)) - y0;
          if (!pctx || w < 4 || h < 4) continue;
          parca.width = w * 2 + 60;
          parca.height = h * 2 + 60;
          pctx.fillStyle = "#ffffff";
          pctx.fillRect(0, 0, parca.width, parca.height);
          pctx.imageSmoothingEnabled = true;
          pctx.imageSmoothingQuality = "high";
          pctx.drawImage(tuval, x0, y0, w, h, 30, 30, w * 2, h * 2);
          const png = await pngYap(parca);
          if (kp.tur === "BLOK") {
            const okumalar: string[] = [];
            for (const mod of ["11", "6"]) {
              await tr.setParameters({ tessedit_pageseg_mode: mod });
              okumalar.push(((await sureli(tr.recognize(png), 30_000)).data.text || "").trim());
            }
            kirpim[kp.anahtar] = okumalar.join("\n");
          } else {
            const isci = kp.tur === "SAYI" ? rakam : tr;
            kirpim[kp.anahtar] = ((await sureli(isci.recognize(png), 30_000)).data.text || "").trim();
          }
        }
        parca.width = parca.height = 0;
      }
      sayfalar.push({ w: tuval.width, h: tuval.height, etiket, sayi, metin, kirpim });
      tuval.width = tuval.height = 0; // belleği bırak
      sayfa.cleanup?.();
    }
  } finally {
    await tr?.terminate().catch(() => undefined);
    await rakam?.terminate().catch(() => undefined);
    await belge.destroy().catch(() => undefined);
  }
  return { ...viessmannAyikla(sayfalar, dosya.name), dosya: dosya.name, gorseller };
}
