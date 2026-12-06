import { jsPDF } from "jspdf";
import { LIBERATION_SANS_NORMAL, LIBERATION_SANS_KALIN } from "@/lib/pdf-fontlari";
import { PDF_LOGO_JPEG_BASE64, PDF_LOGO_ORAN } from "@/lib/pdf-logo";
import { belgeMarkaNotu, type KurumsalAlanlar } from "@/lib/kurumsal";
import { iskontoluFiyat, fiyatBilgiCumlesi, paraSembolu, ikiFiyatli, sutunIskontolari, iskontoUygula, notlariSuz, FIYAT_SORUNUZ } from "@/lib/fiyat-listesi";

// -----------------------------------------------------------------------------
// FOTOĞRAFLI FİYAT LİSTESİ PDF'İ (müşteriye gönderilir)
// Üç görünüm: KART (sayfada 3 sütun, fotoğraf üstte), LISTE (satır satır) ve
// TABLO (kompakt tablo, fotoğrafsız; yüzlerce ürünlük listeler için).
// İki fiyatlı listelerde (ör. Nakit / Kart) her iki fiyat ayrı gösterilir; fiyatı
// olmayan ürünlerde "Fiyat sorunuz" yazar.
// Renkler ve yazı tipi teklif PDF'iyle aynıdır.
// -----------------------------------------------------------------------------

const YAZI_TIPI = "LiberationSans";
type Renk = [number, number, number];
const METIN: Renk = [18, 33, 43];
const METIN_60: Renk = [113, 122, 128];
const METIN_50: Renk = [137, 144, 149];
const METIN_40: Renk = [160, 166, 170];
const SOGUK: Renk = [14, 124, 134];
const SOGUK_DIM: Renk = [11, 100, 108];
const SOGUK_ZEMIN: Renk = [228, 243, 242];
const HAT: Renk = [215, 224, 225];
const FOTO_ZEMIN: Renk = [246, 248, 248];

const SOL = 15;
const SAG = 195;
const GENISLIK = SAG - SOL;
const UST = 15;
const ALT_SINIR = 280; // altında sayfa altlığı var

export type PdfKalem = {
  bolum: string;
  ad: string;
  kod: string | null;
  marka: string | null;
  aciklama: string | null;
  birim: string;
  fiyat: number;
  fiyat2?: number | null; // iki fiyatlı listede ikinci fiyat
  fiyat3?: number | null; // 3. fiyat sütunu (PDF'te 1. fiyatın yanında)
  gorselId: string | null; // satırın ya da ürünün fotoğrafı (hangisi geçerliyse)
};

export type PdfGorsel = { veri: Uint8Array; genislik: number; yukseklik: number };

export type PdfListe = {
  baslik: string;
  aciklama: string | null;
  paraBirimi: string;
  kdvDahil: boolean;
  iskontoYuzde: number;
  iskontoKapsam?: string | null; // HEPSI | FIYAT1 | FIYAT2 (iki fiyatlı listede)
  fiyatGoster: boolean;
  duzen: string;
  fiyatBaslik?: string | null;
  fiyat2Baslik?: string | null;
  fiyat3Baslik?: string | null; // doluysa (iki fiyatlı listede) 3. fiyat sütunu
  satisIskontoYuzde?: number | null; // doluysa liste fiyatları (1. ve 3. sütun) PDF'te gizlenir, satış fiyatları gösterilir
  kartKarYuzde?: number | null; // doluysa 3. sütun (ör. kredi kartı) fiyatı zaten satış fiyatıdır (alış + kâr); iskonto uygulanmaz
  yuvarlamaAdim?: number | null; // liste iskontosu uygulanan fiyatların yuvarlanacağı adım (boş/0 = yok)
  gecerlilikTarihi: Date | null;
  notlar: string | null;
  // Doluysa her ürün grubunun notları o grubun son bölümünün hemen altında çıkar (toptan liste).
  // Ürün grubu = bölüm adının " · " öncesi (ör. "Sakura Duvar Tipi Split Klima")
  // bolum: true → not o bölümün (grup = bölüm adı) tablosunun hemen altında çıkar
  grupNotlari?: { grup: string; notlar: string; bolum?: boolean }[] | null;
  updatedAt: Date;
};

// Başlıklar Türkçe kuralla büyütülür (i → İ); yabancı marka / seri adları bozulmasın diye
// (Olefini → OLEFINI, Irigoni → IRIGONI) bu kelimeler Türkçe kurala göre çevrilmez.
const YABANCI_KELIME = /^(carrier|olefini|irigoni|hi-tech|freedoor|intellect|clima|silver|mini|multi|linda|life|elit|rigel|capella|spica|venüs|vega|luna|star|stil)\b/i;
function buyukHarf(s: string) {
  return s
    .split(" ")
    .map((w) => (YABANCI_KELIME.test(w) ? w.toUpperCase() : w.toLocaleUpperCase("tr-TR")))
    .join(" ");
}

// Yazı tipinde olmayan işaretler okunur karşılığına çevrilir
function metin(str: string | null | undefined): string {
  if (!str) return "";
  return String(str)
    .replace(/₺/g, "TL")
    .replace(/\t/g, " ")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .trim();
}

// Excel'den gelen adlardaki satır sonları, fazla boşluklar ve tek kalmış tırnaklar temizlenir:
// '"ESF FANI\n        V=7.500 m3/h' → 'ESF FANI V=7.500 m3/h'
function temizAd(t: string) {
  let s = String(t ?? "").replace(/\s+/g, " ").trim();
  for (const q of ['"', "'", "“", "”"]) {
    if ((s.split(q).length - 1) % 2 === 1) {
      if (s.startsWith(q)) s = s.slice(1).trim();
      else if (s.endsWith(q)) s = s.slice(0, -1).trim();
    }
  }
  if (/^["“].*["”]$/.test(s)) s = s.slice(1, -1).trim();
  return s;
}

// Açıklamada satır sonları korunur, satır başı/sonu ve art arda boşluklar temizlenir
function temizAciklama(t: string) {
  return String(t ?? "")
    .split(/\r?\n/)
    .map((x) => x.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const trTarih = new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" });

const sayi = (n: number) => n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function fiyatListesiPdfOlustur(
  liste: PdfListe,
  kalemler: PdfKalem[],
  gorseller: Map<string, PdfGorsel>,
  sirket: { unvan?: string | null; slogan?: string | null; adres?: string | null; email?: string | null; telefon?: string | null; web?: string | null } & KurumsalAlanlar
): Buffer {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  doc.addFileToVFS("LiberationSans-Regular.ttf", LIBERATION_SANS_NORMAL);
  doc.addFont("LiberationSans-Regular.ttf", YAZI_TIPI, "normal");
  doc.addFileToVFS("LiberationSans-Bold.ttf", LIBERATION_SANS_KALIN);
  doc.addFont("LiberationSans-Bold.ttf", YAZI_TIPI, "bold");
  doc.setProperties({ title: metin(liste.baslik), creator: metin(sirket.unvan || "İklim Ofisi") });

  kalemler = kalemler.map((k) => ({ ...k, ad: temizAd(k.ad), aciklama: k.aciklama ? temizAciklama(k.aciklama) : null }));
  const sembol = paraSembolu(liste.paraBirimi);
  const unvan = metin(sirket.unvan || "İklim Ofisi");
  const iki = ikiFiyatli(liste);
  const fb1 = metin(liste.fiyatBaslik) || "Fiyat";
  const fb2 = metin(liste.fiyat2Baslik) || "Fiyat 2";
  // İki fiyatlı listede iskonto seçilen sütuna uygulanır
  const [isk1, isk2] = sutunIskontolari(liste);
  const fiyatVar = (n: number | null | undefined): n is number => typeof n === "number" && n > 0;
  // 3. fiyat sütunu (ör. Kredi Kartı 9 Taksit) 1. fiyatın hemen yanında gösterilir; iskonto yalnız "tüm fiyatlara" seçiliyse uygulanır
  const uc = iki && Boolean(liste.fiyat3Baslik?.trim());
  const fb3 = metin(liste.fiyat3Baslik) || "Fiyat 3";
  const isk3 = isk1 === isk2 ? isk1 : 0;
  // Satış iskontosu tanımlı listede liste fiyatları müşteriye gösterilmez: 2. sütun (ör. Nakit) kayıtlı satış fiyatıdır,
  // 3. sütun (ör. Kredi Kartı 9 Taksit) da kendi liste fiyatından aynı satış iskontosuyla hesaplanır.
  const satisY = typeof liste.satisIskontoYuzde === "number" ? liste.satisIskontoYuzde : null;
  const satisModu = iki && satisY !== null;
  const sutunlar: { ad: string; f: (k: PdfKalem) => number | null | undefined; isk: number }[] = !iki
    ? []
    : satisModu
      ? [
          { ad: fb2, f: (k) => k.fiyat2, isk: isk2 },
          ...(uc
            ? [
                {
                  ad: fb3,
                  f: (k: PdfKalem) =>
                    !fiyatVar(k.fiyat3) ? null : typeof liste.kartKarYuzde === "number" ? k.fiyat3 : iskontoUygula(k.fiyat3, satisY as number, liste.paraBirimi),
                  isk: isk3,
                },
              ]
            : []),
        ]
      : [
          { ad: fb1, f: (k) => k.fiyat, isk: isk1 },
          ...(uc ? [{ ad: fb3, f: (k: PdfKalem) => k.fiyat3, isk: isk3 }] : []),
          { ad: fb2, f: (k) => k.fiyat2, isk: isk2 },
        ];

  const yazi = (boyut: number, kalin: boolean, renk: Renk) => {
    doc.setFont(YAZI_TIPI, kalin ? "bold" : "normal");
    doc.setFontSize(boyut);
    doc.setTextColor(...renk);
  };
  const cizgi = (x1: number, y1: number, x2: number, y2: number, renk: Renk = HAT, k = 0.25) => {
    doc.setDrawColor(...renk);
    doc.setLineWidth(k);
    doc.line(x1, y1, x2, y2);
  };
  // En fazla "enFazla" satır; sığmazsa son satır "…" ile biter
  const satirlar = (t: string, genislik: number, enFazla = 99): string[] => {
    const s: string[] = doc.splitTextToSize(metin(t), genislik);
    if (s.length <= enFazla) return s;
    const kes = s.slice(0, enFazla);
    let son = kes[enFazla - 1];
    while (son.length > 1 && doc.getTextWidth(son + "…") > genislik) son = son.slice(0, -1);
    kes[enFazla - 1] = son.replace(/\s+$/, "") + "…";
    return kes;
  };

  // Fotoğrafı kutuya oranını bozmadan ortalar
  const foto = (id: string | null, x: number, y: number, w: number, h: number) => {
    doc.setFillColor(...FOTO_ZEMIN);
    doc.roundedRect(x, y, w, h, 1.5, 1.5, "F");
    const g = id ? gorseller.get(id) : undefined;
    if (!g || !g.genislik || !g.yukseklik) return;
    const pay = 1.5;
    const olcek = Math.min((w - pay * 2) / g.genislik, (h - pay * 2) / g.yukseklik);
    const gw = g.genislik * olcek;
    const gh = g.yukseklik * olcek;
    try {
      doc.addImage(g.veri, "JPEG", x + (w - gw) / 2, y + (h - gh) / 2, gw, gh, `g-${id}`);
    } catch {
      /* bozuk fotoğraf: kutu boş kalır */
    }
  };

  // Fiyat: iskonto varsa üstü çizili liste fiyatı + iskontolu fiyat. Sağa hizalı; kullandığı yüksekliği döner.
  const fiyatYaz = (k: PdfKalem, sagX: number, y: number, buyuk: number) => {
    if (!liste.fiyatGoster) return 0;
    if (iki) {
      // İki fiyat alt alta: "Nakit  37.538,00 TL" / "Kart  41.990,00 TL"
      if (!sutunlar.some((s) => fiyatVar(s.f(k)))) {
        yazi(8.5, true, METIN_50);
        doc.text(FIYAT_SORUNUZ, sagX, y, { align: "right" });
        return 4;
      }
      let yy = y;
      for (const { ad: etiket, f: al, isk } of sutunlar) {
        const f = al(k);
        const deger = fiyatVar(f) ? `${sayi(iskontoluFiyat(f, isk, liste.yuvarlamaAdim))} ${sembol}` : FIYAT_SORUNUZ;
        yazi(buyuk * 0.86, true, fiyatVar(f) ? SOGUK_DIM : METIN_50);
        doc.text(deger, sagX, yy, { align: "right" });
        const w = doc.getTextWidth(deger);
        yazi(6.8, false, METIN_50);
        doc.text(etiket, sagX - w - 1.5, yy, { align: "right" });
        yy += buyuk * 0.42 + 0.9;
      }
      yazi(6.8, false, METIN_50);
      doc.text(`/ ${metin(k.birim) || "Adet"}${liste.kdvDahil ? " · KDV dahil" : " + KDV"}`, sagX, yy - 0.6, { align: "right" });
      return yy - y + 1;
    }
    if (!(k.fiyat > 0)) {
      yazi(8, false, METIN_50);
      doc.text(FIYAT_SORUNUZ, sagX, y, { align: "right" });
      return 4;
    }
    let yy = y;
    if (liste.iskontoYuzde > 0) {
      yazi(7.5, false, METIN_40);
      const eski = `${sayi(k.fiyat)} ${sembol}`;
      doc.text(eski, sagX, yy, { align: "right" });
      const w = doc.getTextWidth(eski);
      cizgi(sagX - w, yy - 1.1, sagX, yy - 1.1, METIN_40, 0.25);
      yy += buyuk * 0.42 + 0.6;
    }
    yazi(buyuk, true, SOGUK_DIM);
    doc.text(`${sayi(iskontoluFiyat(k.fiyat, liste.iskontoYuzde, liste.yuvarlamaAdim))} ${sembol}`, sagX, yy, { align: "right" });
    yy += 3.6;
    yazi(6.8, false, METIN_50);
    doc.text(`/ ${metin(k.birim) || "Adet"}${liste.kdvDahil ? " · KDV dahil" : " + KDV"}`, sagX, yy, { align: "right" });
    return yy - y + 1;
  };

  // ---------------------------------------------------------------------------
  // ÜST BİLGİ
  // ---------------------------------------------------------------------------
  const logoY = 12;
  const logoH = 13;
  try {
    doc.addImage(PDF_LOGO_JPEG_BASE64, "JPEG", SOL, logoY, logoH * PDF_LOGO_ORAN, logoH, "ikl-logo", "FAST");
  } catch {
    /* logo olmadan devam */
  }
  const bx = SOL + logoH * PDF_LOGO_ORAN + 4;
  let sy = logoY + 4.5;
  yazi(12.5, true, METIN);
  doc.text(unvan, bx, sy);
  sy += 4.3;
  const markaNotu = belgeMarkaNotu(sirket);
  if (markaNotu) {
    yazi(7, false, METIN_60);
    const ist: string[] = doc.splitTextToSize(metin(markaNotu), 105);
    doc.text(ist, bx, sy);
    sy += 3.4 * ist.length + 0.4;
  }
  yazi(7.5, false, METIN_50);
  if (sirket.adres) {
    const a: string[] = doc.splitTextToSize(metin(sirket.adres), 105);
    doc.text(a, bx, sy);
    sy += 3.4 * a.length;
  }
  const iletisim = [sirket.telefon, sirket.email].filter(Boolean).map((x) => metin(x as string)).join(" · ");
  if (iletisim) {
    doc.text(iletisim, bx, sy);
    sy += 3.4;
  }

  yazi(18, true, METIN);
  doc.text(liste.fiyatGoster ? "FİYAT LİSTESİ" : "ÜRÜN KATALOĞU", SAG, logoY + 6, { align: "right" });
  yazi(8, false, METIN_60);
  doc.text(`Tarih: ${trTarih.format(liste.updatedAt)}`, SAG, logoY + 11.5, { align: "right" });
  if (liste.gecerlilikTarihi) {
    yazi(8, true, SOGUK_DIM);
    doc.text(`Geçerlilik: ${trTarih.format(liste.gecerlilikTarihi)}`, SAG, logoY + 15.5, { align: "right" });
  }

  let y = Math.max(sy, logoY + logoH + (liste.gecerlilikTarihi ? 5 : 0)) + 4;
  cizgi(SOL, y, SAG, y);
  y += 9;

  yazi(15, true, METIN);
  const bas: string[] = doc.splitTextToSize(metin(liste.baslik), GENISLIK);
  doc.text(bas, SOL, y);
  y += 6.2 * bas.length;
  if (liste.aciklama) {
    yazi(9, false, METIN_60);
    const a = satirlar(liste.aciklama, GENISLIK);
    doc.text(a, SOL, y);
    y += 4.2 * a.length + 1;
  }
  const bilgi = fiyatBilgiCumlesi(liste);
  if (bilgi) {
    yazi(8, false, SOGUK_DIM);
    const b = satirlar(bilgi, GENISLIK - 8);
    const h = 3.8 * b.length + 3.6;
    doc.setFillColor(...SOGUK_ZEMIN);
    doc.roundedRect(SOL, y, GENISLIK, h, 1.5, 1.5, "F");
    doc.text(b, SOL + 4, y + 4.6);
    y += h + 4;
  } else {
    y += 2;
  }

  // Sonraki sayfaların küçük üst bilgisi
  const yeniSayfa = () => {
    doc.addPage();
    yazi(8, true, METIN_60);
    doc.text(unvan, SOL, UST);
    yazi(8, false, METIN_50);
    const b = satirlar(liste.baslik, 100, 1)[0] ?? "";
    doc.text(b, SAG, UST, { align: "right" });
    cizgi(SOL, UST + 2.5, SAG, UST + 2.5);
    y = UST + 9;
  };
  const yerAc = (gereken: number) => {
    if (y + gereken > ALT_SINIR) yeniSayfa();
  };

  // ---------------------------------------------------------------------------
  // BÖLÜMLER (ilk göründükleri sırayla)
  // ---------------------------------------------------------------------------
  const gruplar = new Map<string, PdfKalem[]>();
  for (const k of kalemler) {
    const b = (k.bolum || "").trim();
    if (!gruplar.has(b)) gruplar.set(b, []);
    gruplar.get(b)!.push(k);
  }
  const fotoVar = kalemler.some((k) => k.gorselId && gorseller.has(k.gorselId));

  const bolumBasligi = (ad: string) => {
    yazi(10, true, SOGUK_DIM);
    doc.setFillColor(...SOGUK_ZEMIN);
    doc.rect(SOL, y, GENISLIK, 7.5, "F");
    doc.setFillColor(...SOGUK);
    doc.rect(SOL, y, 1.2, 7.5, "F");
    // Kutuya sığmayan uzun bölüm adı "…" ile kısaltılır (taşmasın)
    yazi(10, true, SOGUK_DIM);
    doc.text(satirlar(buyukHarf(metin(ad)), GENISLIK - 7, 1)[0] ?? "", SOL + 4, y + 5.1);
    y += 11;
  };

  // --- KART görünümü: sayfada 3 sütun, fotoğraf üstte ---
  const KART_SUTUN = 3;
  const KART_ARA = 5;
  const KART_G = (GENISLIK - KART_ARA * (KART_SUTUN - 1)) / KART_SUTUN;
  const KART_FOTO = fotoVar ? 40 : 0;
  const KART_Y = fotoVar ? 82 : 46;
  const KART_ACIKLAMA_SATIR = 4; // kartta açıklamanın en fazla gösterilecek satırı
  const kartFiyatPayi = liste.fiyatGoster ? (iki ? 7 + 4 * sutunlar.length : liste.iskontoYuzde > 0 ? 14 : 11) : 3;
  // Kartın metin bölümü (ad + marka/kod + açıklama) için gereken yükseklik
  const kartMetinYuksekligi = (k: PdfKalem) => {
    yazi(8.8, true, METIN);
    let h = 3.8 * satirlar(k.ad, KART_G - 6, 10).length;
    if (k.marka || k.kod) h += 3.4;
    if (k.aciklama) {
      yazi(6.8, false, METIN_60);
      h += 0.8 + 3 * Math.min(KART_ACIKLAMA_SATIR, satirlar(k.aciklama, KART_G - 6).length);
    }
    return h;
  };
  // Standart kartta metne ayrılan yükseklik (bunu aşan kartlar sıralarıyla birlikte uzar)
  const kartMetinAlani = KART_Y - (3 + KART_FOTO + (fotoVar ? 5 : 3.5)) - kartFiyatPayi;
  const kart = (k: PdfKalem, x: number, ky: number, KART_Y: number) => {
    doc.setDrawColor(...HAT);
    doc.setLineWidth(0.3);
    doc.roundedRect(x, ky, KART_G, KART_Y, 2, 2, "S");
    const p = 3;
    if (fotoVar) foto(k.gorselId, x + p, ky + p, KART_G - p * 2, KART_FOTO);
    const tw = KART_G - p * 2;
    let ty = ky + p + KART_FOTO + (fotoVar ? 5 : 3.5);
    yazi(8.8, true, METIN);
    const ad = satirlar(k.ad, tw, 10);
    doc.text(ad, x + p, ty);
    ty += 3.8 * ad.length;
    const alt = [k.marka, k.kod].filter(Boolean).map((v) => metin(v)).join(" · ");
    if (alt) {
      yazi(7, false, METIN_50);
      doc.text(satirlar(alt, tw, 1), x + p, ty + 0.3);
      ty += 3.4;
    }
    if (k.aciklama) {
      const kalan = ky + KART_Y - kartFiyatPayi - (ty + 0.8);
      const enFazla = Math.min(KART_ACIKLAMA_SATIR, Math.floor((kalan + 0.05) / 3));
      if (enFazla >= 1) {
        yazi(6.8, false, METIN_60);
        doc.text(satirlar(k.aciklama, tw, enFazla), x + p, ty + 0.8);
      }
    }
    if (liste.fiyatGoster) {
      const fy = ky + KART_Y - p - (iki ? (sutunlar.some((s) => fiyatVar(s.f(k))) ? 2.8 + 4.2 * sutunlar.length : 4.4) : liste.iskontoYuzde > 0 && k.fiyat > 0 ? 7.4 : 4.4);
      fiyatYaz(k, x + KART_G - p, fy, 10.5);
    }
  };

  // --- LİSTE görünümü: satır satır ---
  const LISTE_FOTO = 26; // yükseklik
  const LISTE_FOTO_G = 34; // genişlik
  const satirCiz = (k: PdfKalem) => {
    const p = 3;
    const fiyatG = liste.fiyatGoster ? (iki ? 50 : 42) : 0;
    const tx = fotoVar ? SOL + LISTE_FOTO_G + 5 : SOL + 1;
    const tw = SAG - fiyatG - tx - 3;
    yazi(9.5, true, METIN);
    const ad = satirlar(k.ad, tw, 20);
    const alt = [k.marka, k.kod].filter(Boolean).map((v) => metin(v)).join(" · ");
    yazi(7.5, false, METIN_50);
    const altS = alt ? satirlar(alt, tw, 2) : [];
    yazi(7.5, false, METIN_60);
    const ac = k.aciklama ? satirlar(k.aciklama, tw, 12) : [];
    const metinY = 4.2 * ad.length + (altS.length ? 3.5 * altS.length + 0.6 : 0) + (ac.length ? 3.3 * ac.length + 1.2 : 0);
    const h = Math.max(fotoVar ? LISTE_FOTO : 10, metinY + 1) + p * 2;
    yerAc(h);
    const sy0 = y;
    if (fotoVar) foto(k.gorselId, SOL, sy0 + p, LISTE_FOTO_G, LISTE_FOTO);
    let ty = sy0 + p + 3.6;
    yazi(9.5, true, METIN);
    doc.text(ad, tx, ty);
    ty += 4.2 * ad.length;
    if (altS.length) {
      yazi(7.5, false, METIN_50);
      doc.text(altS, tx, ty + 0.4);
      ty += 3.5 * altS.length + 0.6;
    }
    if (ac.length) {
      yazi(7.5, false, METIN_60);
      doc.text(ac, tx, ty + 1);
    }
    if (liste.fiyatGoster) fiyatYaz(k, SAG - 1, sy0 + p + 4, 10.5);
    y = sy0 + h;
    cizgi(SOL, y, SAG, y);
  };

  // --- TABLO görünümü: kompakt tablo (fotoğrafsız), yüzlerce ürünlük listeler için ---
  const TB_FIYAT_G = 31;
  const birimVar = kalemler.some((k) => (metin(k.birim) || "Adet") !== "Adet");
  const TB_BIRIM_G = birimVar ? 15 : 0;
  const tbFiyatSutun = liste.fiyatGoster ? (iki ? sutunlar.length : 1) : 0;
  // Fotoğraflı tabloda solda "ürün görseli" sütunu: bölümün fotoğrafı, o bölümün satırları boyunca uzanır
  const TB_FOTO_G = fotoVar ? 44 : 0;
  const TB_X = SOL + TB_FOTO_G; // satır metni ve fiyat sütunları bu noktadan başlar
  const TB_AD_G = GENISLIK - TB_FOTO_G - TB_BIRIM_G - tbFiyatSutun * TB_FIYAT_G;
  const TB_FOTO_EN_AZ = 20; // fotoğraflı bölüm en az bu yükseklikte olur (mm)
  let tbSeg: { id: string | null; y0: number } | null = null;
  const tbFotoCiz = (id: string | null, x: number, yy: number, w: number, h: number) => {
    const g = id ? gorseller.get(id) : undefined;
    if (!g || !g.genislik || !g.yukseklik) return;
    const olcek = Math.min(w / g.genislik, h / g.yukseklik);
    const gw = g.genislik * olcek;
    const gh = g.yukseklik * olcek;
    try {
      doc.addImage(g.veri, "JPEG", x + (w - gw) / 2, yy + (h - gh) / 2, gw, gh, `g-${id}`);
    } catch {
      /* bozuk fotoğraf: alan boş kalır */
    }
  };
  // Bölümün bu sayfadaki parçası bitti: fotoğrafı satırların yanına yerleştir
  const tbSegBitir = () => {
    if (tbSeg && TB_FOTO_G) {
      const h = y - tbSeg.y0;
      if (h > 4) tbFotoCiz(tbSeg.id, SOL + 2, tbSeg.y0 + 2, TB_FOTO_G - 4, h - 4);
      cizgi(TB_X, tbSeg.y0, TB_X, y, HAT, 0.15);
    }
    tbSeg = null;
  };
  const tbBaslik = () => {
    doc.setFillColor(...FOTO_ZEMIN);
    doc.rect(SOL, y, GENISLIK, 6, "F");
    yazi(7, true, METIN_60);
    if (TB_FOTO_G) doc.text("ÜRÜN GÖRSELİ", SOL + TB_FOTO_G / 2, y + 4.1, { align: "center", charSpace: 0.3 });
    doc.text("ÜRÜN", TB_X + 2, y + 4.1, { charSpace: 0.3 });
    let x = TB_X + TB_AD_G;
    if (TB_BIRIM_G) {
      doc.text("BİRİM", x + TB_BIRIM_G / 2, y + 4.1, { align: "center", charSpace: 0.3 });
      x += TB_BIRIM_G;
    }
    const etiketler = !tbFiyatSutun ? [] : iki ? sutunlar.map((s) => s.ad) : ["FİYAT"];
    for (const e of etiketler) {
      x += TB_FIYAT_G;
      // charSpace sağa hizalamada taşma yapıyor; fiyat başlıklarında kullanılmaz.
      // Sütuna sığmayan başlık (ör. "KREDİ KARTI 9 TAKSİT") iki satıra bölünür.
      const b = buyukHarf(metin(e));
      if (doc.getTextWidth(b) <= TB_FIYAT_G - 3) doc.text(b, x - 2, y + 4.1, { align: "right" });
      else {
        yazi(5.8, true, METIN_60);
        doc.text(doc.splitTextToSize(b, TB_FIYAT_G - 3).slice(0, 2), x - 2, y + 2.6, { align: "right", lineHeightFactor: 1.05 });
        yazi(7, true, METIN_60);
      }
    }
    y += 6;
    cizgi(SOL, y, SAG, y, HAT, 0.3);
  };
  const tbSatir = (k: PdfKalem, sira: number, bolumAd: string, bolumFoto: string | null) => {
    const tw = TB_AD_G - 4;
    yazi(8.4, true, METIN);
    const ad = satirlar(k.ad, tw, 6);
    const alt = [k.marka, k.kod].filter(Boolean).map((v) => metin(v)).join(" · ");
    yazi(7, false, METIN_50);
    const altS = alt ? satirlar(alt, tw, 1) : [];
    yazi(7, false, METIN_60);
    const ac = k.aciklama ? satirlar(k.aciklama, tw, 4) : [];
    const h = 1.6 + 3.6 * ad.length + (altS.length ? 3.1 : 0) + (ac.length ? 3 * ac.length + 0.4 : 0) + 1.0;
    if (y + h > ALT_SINIR) {
      tbSegBitir();
      yeniSayfa();
      if (bolumAd) {
        yazi(7.5, true, SOGUK_DIM);
        doc.text(`${buyukHarf(metin(bolumAd))} (devam)`, SOL, y);
        y += 3;
      }
      tbBaslik();
      if (TB_FOTO_G) tbSeg = { id: bolumFoto, y0: y };
    }
    const y0 = y;
    if (sira % 2 === 1) {
      doc.setFillColor(...FOTO_ZEMIN);
      doc.rect(TB_X, y0, GENISLIK - TB_FOTO_G, h, "F");
    }
    let ty = y0 + 1.6 + 2.6;
    yazi(8.4, true, METIN);
    doc.text(ad, TB_X + 2, ty);
    ty += 3.6 * ad.length;
    if (altS.length) {
      yazi(7, false, METIN_50);
      doc.text(altS, TB_X + 2, ty - 0.4);
      ty += 3.1;
    }
    if (ac.length) {
      yazi(7, false, METIN_60);
      doc.text(ac, TB_X + 2, ty - 0.2);
    }
    let x = TB_X + TB_AD_G;
    const fy = y0 + 1.6 + 2.6;
    if (TB_BIRIM_G) {
      yazi(7.5, false, METIN_60);
      doc.text(metin(k.birim) || "Adet", x + TB_BIRIM_G / 2, fy, { align: "center" });
      x += TB_BIRIM_G;
    }
    const fiyatlar: [number | null | undefined, number][] = !tbFiyatSutun ? [] : iki ? sutunlar.map((s) => [s.f(k), s.isk]) : [[k.fiyat, isk1]];
    fiyatlar.forEach(([f, isk]) => {
      x += TB_FIYAT_G;
      if (fiyatVar(f)) {
        yazi(8.6, true, SOGUK_DIM);
        doc.text(`${sayi(iskontoluFiyat(f, isk, liste.yuvarlamaAdim))} ${sembol}`, x - 2, fy, { align: "right" });
      } else {
        yazi(7.5, false, METIN_50);
        doc.text(FIYAT_SORUNUZ, x - 2, fy, { align: "right" });
      }
    });
    y = y0 + h;
    cizgi(TB_X, y, SAG, y, HAT, 0.15);
  };

  // Marka notları bloğu (başlık + satırlar; sayfaya sığmayan satır yeni sayfaya geçer)
  const notBlogu = (baslik: string, metni: string) => {
    yazi(8.5, false, METIN_60);
    const n = satirlar(metni, GENISLIK);
    yerAc(10 + Math.min(n.length, 6) * 3.9);
    yazi(7, true, METIN_50);
    doc.text(baslik, SOL, y, { charSpace: 0.35 });
    y += 5;
    yazi(8.5, false, METIN_60);
    for (const s of n) {
      yerAc(4);
      doc.text(s, SOL, y);
      y += 3.9;
    }
  };
  const grupListesi = [...gruplar.entries()];
  const urunGrubu = (bolum: string) => bolum.split(" · ")[0].trim();
  const grupNotlariniYaz = (grup: string) => {
    const m = liste.grupNotlari?.find((x) => !x.bolum && x.grup === grup);
    if (!m) return;
    const metni = notlariSuz(m.notlar, kalemler.filter((k) => urunGrubu(k.bolum || "") === grup));
    if (!metni) return;
    notBlogu(`${buyukHarf(metin(grup))} · NOTLAR`, metni);
    y += 6;
  };
  // Bölüme ait kısa not ("Not: ...") tablonun hemen altında
  const bolumNotuYaz = (bolum: string) => {
    const m = liste.grupNotlari?.find((x) => x.bolum && x.grup === bolum);
    if (!m || !m.notlar.trim()) return;
    y -= 2;
    yazi(7.8, false, METIN_60);
    const n = satirlar(
      m.notlar
        .split("\n")
        .filter((s) => s.trim())
        .map((s) => `Not: ${s.trim()}`)
        .join("\n"),
      GENISLIK
    );
    for (const s of n) {
      yerAc(4);
      doc.text(s, SOL, y);
      y += 3.6;
    }
    y += 4;
  };

  for (const [gi, [ad, grup]] of grupListesi.entries()) {
    if (liste.duzen === "TABLO") {
      yerAc(11 + 6 + (TB_FOTO_G ? TB_FOTO_EN_AZ : 10));
      if (ad) bolumBasligi(ad);
      else y += 1;
      tbBaslik();
      const bolumFoto = grup.find((k) => k.gorselId && gorseller.has(k.gorselId))?.gorselId ?? null;
      if (TB_FOTO_G) tbSeg = { id: bolumFoto, y0: y };
      grup.forEach((k, i) => tbSatir(k, i, ad, bolumFoto));
      // Az satırlı bölümde fotoğraf sığsın diye bölüm en az TB_FOTO_EN_AZ yüksekliğinde olur
      if (tbSeg && y - tbSeg.y0 < TB_FOTO_EN_AZ) {
        y = tbSeg.y0 + TB_FOTO_EN_AZ;
        cizgi(TB_X, y, SAG, y, HAT, 0.15);
      }
      if (TB_FOTO_G) cizgi(SOL, y, TB_X, y, HAT, 0.15);
      tbSegBitir();
      y += 6;
    } else if (liste.duzen === "LISTE") {
      if (ad) {
        yerAc(11 + 30);
        bolumBasligi(ad);
      }
      for (const k of grup) satirCiz(k);
      y += 6;
    } else {
      if (ad) {
        yerAc(11 + KART_Y);
        bolumBasligi(ad);
      }
      for (let i = 0; i < grup.length; i += KART_SUTUN) {
        const sira = grup.slice(i, i + KART_SUTUN);
        // Uzun adlı / açıklamalı ürün varsa o sıradaki kartlar birlikte uzar (ad kesilmez)
        const fazla = Math.max(0, ...sira.map(kartMetinYuksekligi)) - kartMetinAlani;
        const h = KART_Y + Math.max(0, fazla);
        yerAc(h);
        sira.forEach((k, c) => kart(k, SOL + c * (KART_G + KART_ARA), y, h));
        y += h + KART_ARA;
      }
      y += 2;
    }
    // Ürün grubunun son bölümü bittiyse o grubun notları
    if (liste.grupNotlari?.length) {
      if (ad) bolumNotuYaz(ad);
      const g = urunGrubu(ad);
      const sonraki = grupListesi[gi + 1];
      if (g && (!sonraki || urunGrubu(sonraki[0]) !== g)) grupNotlariniYaz(g);
    }
  }

  if (kalemler.length === 0) {
    yazi(9, false, METIN_50);
    doc.text("Bu listede henüz ürün yok.", SOL, y + 4);
    y += 10;
  }

  // ---------------------------------------------------------------------------
  // NOTLAR
  // ---------------------------------------------------------------------------
  // Ürüne bağlı ([anahtar] etiketli) notlar yalnız ilgili ürün PDF'teyse çıkar
  const notlar = liste.notlar ? notlariSuz(liste.notlar, kalemler) : "";
  if (notlar) {
    yazi(8.5, false, METIN_60);
    const n = satirlar(notlar, GENISLIK);
    yerAc(10 + Math.min(n.length, 6) * 3.9);
    yazi(7, true, METIN_50);
    doc.text("NOTLAR", SOL, y, { charSpace: 0.35 });
    y += 5;
    yazi(8.5, false, METIN_60);
    for (const s of n) {
      yerAc(4);
      doc.text(s, SOL, y);
      y += 3.9;
    }
  }

  // ---------------------------------------------------------------------------
  // SAYFA ALTLIĞI
  // ---------------------------------------------------------------------------
  const toplam = doc.getNumberOfPages();
  const altBilgi = [unvan, sirket.telefon, sirket.email, sirket.web].filter(Boolean).map((x) => metin(x as string)).join("  ·  ");
  for (let i = 1; i <= toplam; i++) {
    doc.setPage(i);
    cizgi(SOL, 286, SAG, 286);
    yazi(7, false, METIN_50);
    doc.text(satirlar(altBilgi, 150, 1)[0] ?? "", SOL, 290);
    doc.text(`Sayfa ${i} / ${toplam}`, SAG, 290, { align: "right" });
  }

  return Buffer.from(doc.output("arraybuffer"));
}
