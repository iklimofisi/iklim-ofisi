// -----------------------------------------------------------------------------
// VIESSMANN FİYAT LİSTESİ AYIKLAMA (Kaya Klima — Viessmann ana bayi PDF'leri)
//
// Kaya Klima'nın aylık "Split Klima" ve "Ticari Klima" PDF'leri afiş gibi tasarlanmıştır:
// yazıların çoğu resimdir. Sayfalar tarayıcıda resme çevrilip okunur (OCR,
// lib/viessmann-tarayici.ts); bu dosya okunan kelimelerden ürünleri çıkarır:
//   kapasite ("12.000 BTU") + nakit/tek çekim fiyatı + kredi kartı fiyatı + grup/model adı.
// PDF'te yazı katmanı olan fiyatlar (ör. Ticari listedeki fiyat tablosu) doğrudan alınır.
// OCR'da 5/9, 0/8 gibi karışmalar olabildiği için her fiyat iki ayrı okumayla karşılaştırılır;
// uyuşmayan, oranı ya da sırası şüpheli satırlar "kontrol" ile işaretlenir ve panelde
// kullanıcı PDF görüntüsüyle karşılaştırıp düzeltmeden liste güncellenmez.
// Saf fonksiyonlar (DOM / ağ yok): testte komut satırı OCR çıktısıyla beslenir.
// -----------------------------------------------------------------------------

// Kutu: sayfa görüntüsünün pikselinde (sol-üst köşe 0,0)
export type OcrKutu = { s: string; x0: number; y0: number; x1: number; y1: number };

export type ViessmannSayfa = {
  w: number;
  h: number;
  etiket: OcrKutu[]; // Türkçe genel okuma (BTU, grup ve model adları)
  sayi: OcrKutu[]; // yalnız rakam okuması (tüm sayfa)
  metin: OcrKutu[]; // PDF'in yazı katmanı (varsa; aynı piksel ölçeğinde)
  kirpim: Record<string, string>; // kirpilacaklar() kutularının yakın plan okumaları (anahtar → metin)
};

// SAYI: tek satır rakam okuması · ETIKET: tek satır yazı · BLOK: çok satırlı yazı (tablonun solundaki tip kutusu)
export type Kirpim = { anahtar: string; x0: number; y0: number; x1: number; y1: number; tur: "SAYI" | "ETIKET" | "BLOK" };

export type ViessmannUrun = {
  bolum: string; // "Ticari Klima · Kaset Tipi"
  ad: string; // "Kaset Tipi Klima 12.000 BTU"
  alis: number; // nakit / tek çekim (KDV dahil)
  alis2: number; // kredi kartı
  secenek: number[]; // nakit için farklı okunan değerler (kontrol için)
  secenek2: number[];
  kontrol: string[]; // boş değilse satır PDF ile karşılaştırılmalı
  ocr: boolean; // fiyat görüntüden okundu (yazı katmanından değil)
  sayfa: number; // 0'dan
  kutu: { x0: number; y0: number; x1: number; y1: number }; // sayfa oranında (0–1), görüntüde işaretlemek için
};

export type ViessmannOkuma = { grup: string; tarih: string; urunler: ViessmannUrun[]; uyarilar: string[] };

// ---------------------------------------------------------------- yardımcılar
const yc = (k: OcrKutu) => (k.y0 + k.y1) / 2;
const xc = (k: OcrKutu) => (k.x0 + k.x1) / 2;
const yuk = (k: OcrKutu) => Math.max(1, k.y1 - k.y0);
const bitisik = (s: string) => s.replace(/\s+/g, "").toLocaleUpperCase("tr-TR");
const ustu = (a: OcrKutu, b: OcrKutu) => Math.abs(xc(a) - xc(b)) < Math.max(a.x1 - a.x0, b.x1 - b.x0) / 2 && Math.abs(yc(a) - yc(b)) < Math.max(yuk(a), yuk(b)) / 2;
const ayniSatir = (a: OcrKutu, b: OcrKutu) => Math.abs(yc(a) - yc(b)) < Math.max(yuk(a), yuk(b)) * 0.6;
const birlestir = (l: OcrKutu[]): OcrKutu => ({
  s: l.map((k) => k.s).join(" "),
  x0: Math.min(...l.map((k) => k.x0)),
  y0: Math.min(...l.map((k) => k.y0)),
  x1: Math.max(...l.map((k) => k.x1)),
  y1: Math.max(...l.map((k) => k.y1)),
});

// "43.500 ₺", "47.8504" (₺ rakam okunmuş), "21500" → sayı; binlik ayraçlı ya da 4–7 haneli tam sayı
export function sayiOku(s: string): number | null {
  const t = s.replace(/\s+/g, "");
  const m = t.match(/^(\d{1,3}(?:[.,]\d{3})+)/) ?? t.match(/^(\d{4,7})(?!\d)/);
  if (!m) return null;
  const n = Number(m[1].replace(/[.,]/g, ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}
const sayiMi = (s: string) => /^₺?\d{1,3}(?:[.,]\d{3})+(?![\d])/.test(s.trim());
const btuMu = (s: string) => /^[\(\[]?(B|8)?T?U[\)\]]?$|^BTU|^[B8S]TU|^BT$/i.test(s.replace(/[^A-Za-z0-9()[\]]/g, "")) && /[TU]/i.test(s);
export const tlYaz = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 0 });

// Kapasiteyi en yakın bine yuvarlar (OCR "9.060" → 9.000); 150'den fazla sapma şüphelidir
function kapasiteYuvarla(n: number): { deger: number; supheli: boolean } {
  const d = Math.round(n / 1000) * 1000;
  return { deger: d, supheli: Math.abs(n - d) > 150 || d < 5000 || d > 400000 };
}

// ---------------------------------------------------------------- grup / tarih
const AYLAR = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"];
const AY_ADI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
// Türkçe harfler dosya adında / OCR'da bozulabilir: karşılaştırma ASCII'ye indirgenerek yapılır
const ascii = (s: string) =>
  s
    .toLocaleUpperCase("tr-TR")
    .replace(/İ/g, "I")
    .replace(/Ş/g, "S")
    .replace(/Ğ/g, "G")
    .replace(/Ü/g, "U")
    .replace(/Ö/g, "O")
    .replace(/Ç/g, "C")
    .replace(/[̀-ͯ]/g, "");

// Dosya adından ay ("... EYLÜL AYI.pdf" → "Eylül 2026"); bulunamazsa bugünün tarihi
export function listeTarihi(dosyaAdi: string, simdi = new Date()): string {
  const a = ascii(dosyaAdi.normalize("NFD"));
  const i = AYLAR.findIndex((m) => new RegExp(`(^|[^A-Z])${ascii(m)}([^A-Z]|$)`).test(a));
  if (i >= 0) {
    const yil = simdi.getMonth() - i > 6 ? simdi.getFullYear() + 1 : i - simdi.getMonth() > 6 ? simdi.getFullYear() - 1 : simdi.getFullYear();
    return `${AY_ADI[i]} ${yil}`;
  }
  const g = (n: number) => String(n).padStart(2, "0");
  return `${g(simdi.getDate())}.${g(simdi.getMonth() + 1)}.${simdi.getFullYear()}`;
}

// Ürün grubu: dosya adından, yoksa kapak sayfasındaki yazıdan ("SPLİT KLİMA", "TİCARİ KLİMA")
export function grupBul(dosyaAdi: string, kapakMetni: string): string {
  for (const s of [dosyaAdi.normalize("NFD"), kapakMetni]) {
    const a = ascii(s).replace(/\s+/g, "");
    if (/SPL[I1]T/.test(a)) return "Split Klima";
    if (/T[I1]CAR[I1]/.test(a)) return "Ticari Klima";
    if (/MULT[I1]/.test(a)) return "Multi Split Klima";
    if (/VRF|VRV/.test(a)) return "VRF Sistemleri";
    if (/KOMB[I1]/.test(a)) return "Kombi";
    if (/ISIPOMPA/.test(a)) return "Isı Pompası";
  }
  return "Klima";
}

// Ticari klima tipleri (fiyat tablosunun solundaki kutular: "KASET TİPİ" …)
const TIPLER: [RegExp, string][] = [
  [/YERTAVAN|YER-TAVAN/, "Yer Tavan Tipi"],
  [/KASET/, "Kaset Tipi"],
  [/KANAL/, "Kanal Tipi"],
  [/SALON/, "Salon Tipi"],
  [/DUVAR/, "Duvar Tipi"],
  [/KONSOL/, "Konsol Tipi"],
  [/TAVAN/, "Tavan Tipi"],
];
const tipBul = (s: string) => TIPLER.find(([r]) => r.test(ascii(s).replace(/[^A-Z]/g, "")))?.[1] ?? null;
const tipiMi = (s: string) => /^T[I1İ]P[I1İ]$/.test(ascii(s).replace(/[^A-Z1]/g, ""));

// Model adı: "VITOCLIMA 100-S/HE" → "Vitoclima 100-S/HE"
function modelYaz(s: string) {
  return s
    .split(/\s+/)
    .map((w) => (/\d/.test(w) ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()))
    .join(" ");
}
function mesafe(a: string, b: string) {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let onceki = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, onceki + (a[i - 1] === b[j - 1] ? 0 : 1));
      onceki = t;
    }
  }
  return d[b.length];
}

// ---------------------------------------------------------------- tablo blokları
// Kapasite yazıları ("12.000 BTU"): sayı + yanında BTU
function btuKutulari(etiket: OcrKutu[]): OcrKutu[] {
  const l: OcrKutu[] = [];
  for (const satir of satirlar(etiket))
    for (let i = 0; i < satir.length; i++) {
      const k = satir[i];
      if (sayiOku(k.s) === null) continue;
      const sonraki = satir[i + 1];
      if (/BTU|8TU|STU/i.test(k.s) || (sonraki && sonraki.x0 - k.x1 < yuk(k) * 2.5 && btuMu(sonraki.s))) l.push(k);
    }
  return l;
}

// Fiyat tablosunda alt alta duran kapasiteler, aralarındaki büyük boşluklardan bloklara ayrılır
// (Kaset / Kanal / Yer Tavan / Salon). Her bloğun tip adı solundaki kutudadır.
type Blok = { x0: number; y0: number; y1: number; h: number };
function tabloBloklari(kutular: OcrKutu[]): Blok[] {
  const sonuc: Blok[] = [];
  const kalan = [...kutular].sort((a, b) => a.y0 - b.y0);
  while (kalan.length) {
    const ilk = kalan[0];
    const g = yuk(ilk);
    const sutun = kalan.filter((k) => Math.abs(k.x0 - ilk.x0) < g * 2);
    for (const k of sutun) kalan.splice(kalan.indexOf(k), 1);
    if (sutun.length < 3) continue; // tablo değil (kart düzeni)
    const araliklar = sutun.slice(1).map((k, i) => yc(k) - yc(sutun[i])).sort((a, b) => a - b);
    const ortanca = araliklar[Math.floor(araliklar.length / 2)];
    const esik = Math.max(ortanca * 2.2, g * 3);
    let bas = sutun[0];
    let son = sutun[0];
    for (const k of sutun.slice(1)) {
      if (yc(k) - yc(son) > esik) {
        sonuc.push({ x0: Math.min(bas.x0, son.x0), y0: bas.y0, y1: son.y1, h: g });
        bas = k;
      }
      son = k;
    }
    sonuc.push({ x0: Math.min(bas.x0, son.x0), y0: bas.y0, y1: son.y1, h: g });
  }
  return sonuc;
}
const blokKirpimi = (b: Blok, w: number): Kirpim => ({
  anahtar: `B:${Math.round(b.x0)}:${Math.round(b.y0)}`,
  x0: Math.max(0, b.x0 - w * 0.3),
  y0: b.y0 - b.h,
  x1: b.x0 - b.h * 0.3,
  y1: b.y1 + b.h,
  tur: "BLOK",
});

// ---------------------------------------------------------------- etiketler
type Etiket = { kutu: OcrKutu; ad: string; tur: "TIP" | "MODEL" };

// Satırlara göre gruplanmış kelimeler (soldan sağa)
function satirlar(kelimeler: OcrKutu[]): OcrKutu[][] {
  const l = [...kelimeler].sort((a, b) => yc(a) - yc(b));
  const sonuc: OcrKutu[][] = [];
  for (const k of l) {
    const s = sonuc.find((r) => ayniSatir(r[0], k));
    if (s) s.push(k);
    else sonuc.push([k]);
  }
  return sonuc.map((r) => r.sort((a, b) => a.x0 - b.x0));
}

// "TİPİ" kelimesinin üstündeki satır (tip adı) yakın planda okunmak üzere kırpılır
function tipiUstu(k: OcrKutu): Kirpim {
  const w = k.x1 - k.x0;
  const h = yuk(k);
  return { anahtar: `T:${Math.round(k.x0)}:${Math.round(k.y0)}`, x0: k.x0 - 1.5 * w, y0: k.y0 - 1.6 * h, x1: k.x1 + 1.5 * w, y1: k.y0 - 0.15 * h, tur: "ETIKET" };
}

function etiketler(s: ViessmannSayfa): Etiket[] {
  const sonuc: Etiket[] = [];
  for (const satir of satirlar(s.etiket)) {
    // Tip adları (bitişik yazımla: "YER TAVAN")
    for (let i = 0; i < satir.length; i++) {
      for (const n of [2, 1]) {
        const parca = satir.slice(i, i + n);
        if (parca.length < n || (n === 2 && parca[1].x0 - parca[0].x1 > yuk(parca[0]) * 1.5)) continue;
        const t = tipBul(parca.map((p) => p.s).join(""));
        if (t && !(n === 1 && t === "Tavan Tipi" && i > 0 && tipBul(satir[i - 1].s + satir[i].s) === "Yer Tavan Tipi")) {
          if (!sonuc.some((e) => e.tur === "TIP" && Math.abs(yc(e.kutu) - yc(parca[0])) < yuk(parca[0]) * 2 && Math.abs(e.kutu.x0 - parca[0].x0) < 200))
            sonuc.push({ kutu: birlestir(parca), ad: t, tur: "TIP" });
          i += n - 1;
          break;
        }
      }
    }
    // Model adları (Viessmann modelleri "Vito…" ile başlar)
    // Bir satırda yan yana birden fazla kart olabilir: her "Vito…" ayrı model adıdır
    for (let vi = 0; vi < satir.length; vi++) {
      if (!/^V[I1]TO/.test(ascii(satir[vi].s))) continue;
      const parca = [satir[vi]];
      for (let j = vi + 1; j < satir.length && parca.length < 4; j++) {
        if (satir[j].x0 - parca[parca.length - 1].x1 > yuk(satir[j]) * 1.2) break;
        if (!/^[A-Za-zİıŞşĞğÜüÖöÇç0-9][A-Za-zİıŞşĞğÜüÖöÇç0-9\-\/\.]*$/.test(satir[j].s) || /^V[I1]TO/.test(ascii(satir[j].s))) break;
        parca.push(satir[j]);
      }
      sonuc.push({ kutu: birlestir(parca), ad: ascii(parca.map((p) => p.s).join(" ")), tur: "MODEL" });
      vi += parca.length - 1;
    }
  }
  // "TİPİ" var ama üstündeki tip adı okunamadıysa yakın plan okuması
  for (const k of s.etiket.filter((k) => tipiMi(k.s))) {
    if (sonuc.some((e) => e.tur === "TIP" && Math.abs(xc(e.kutu) - xc(k)) < (k.x1 - k.x0) * 2 && k.y0 - e.kutu.y1 < yuk(k) * 1.5 && k.y0 >= e.kutu.y0)) continue;
    const kp = tipiUstu(k);
    const t = s.kirpim[kp.anahtar] ? tipBul(s.kirpim[kp.anahtar]) : null;
    if (t) sonuc.push({ kutu: { s: t, x0: kp.x0, y0: kp.y0, x1: kp.x1, y1: k.y1 }, ad: t, tur: "TIP" });
  }
  // Tip adı hâlâ bulunamayan tablo bloğu: bloğun solundaki kutunun yakın plan okuması
  for (const b of tabloBloklari(btuKutulari(s.etiket))) {
    if (sonuc.some((e) => e.tur === "TIP" && e.kutu.x1 <= b.x0 + 10 && yc(e.kutu) >= b.y0 - b.h * 1.5 && yc(e.kutu) <= b.y1 + b.h * 1.5)) continue;
    const kp = blokKirpimi(b, s.w);
    const t = s.kirpim[kp.anahtar] ? tipBul(s.kirpim[kp.anahtar]) : null;
    if (t) sonuc.push({ kutu: { s: t, x0: kp.x0, y0: b.y0, x1: kp.x1, y1: b.y1 }, ad: t, tur: "TIP" });
  }
  return sonuc;
}

// ---------------------------------------------------------------- kapasite ve fiyat adayları
type Kapasite = { kutu: OcrKutu; deger: number; supheli: boolean; okunan: number[] };

function kapasiteler(s: ViessmannSayfa): Kapasite[] {
  const sonuc: Kapasite[] = [];
  for (const satir of satirlar(s.etiket)) {
    for (let i = 0; i < satir.length; i++) {
      const k = satir[i];
      const n = sayiOku(k.s);
      if (n === null) continue;
      const btuIcinde = /BTU|8TU|STU/i.test(k.s);
      const sonraki = satir[i + 1];
      const btuYaninda = sonraki && sonraki.x0 - k.x1 < yuk(k) * 2.5 && btuMu(sonraki.s);
      if (!btuIcinde && !btuYaninda) continue;
      const okunan = [n];
      const kp = s.kirpim[`K:${Math.round(k.x0)}:${Math.round(k.y0)}`];
      const n2 = kp ? sayiOku(kp) : null;
      if (n2 !== null) okunan.push(n2);
      // Bine en yakın okuma esas alınır ("55.000" ile "50.008" → 55.000)
      const y = kapasiteYuvarla([...okunan].sort((p, q) => Math.abs(p - Math.round(p / 1000) * 1000) - Math.abs(q - Math.round(q / 1000) * 1000))[0]);
      const farkli = okunan.some((o) => kapasiteYuvarla(o).deger !== y.deger);
      sonuc.push({ kutu: k, deger: y.deger, supheli: y.supheli || farkli, okunan });
    }
  }
  return sonuc;
}

type Fiyat = { kutu: OcrKutu; deger: number; secenek: number[]; ocr: boolean; uyumsuz: boolean };

function fiyatlar(s: ViessmannSayfa, kap: Kapasite[]): Fiyat[] {
  const sonuc: Fiyat[] = [];
  // 1) Yazı katmanındaki sayılar kesindir (yalnız binlik ayraçlı fiyat yazımı: telefon numarası gibi sayılar alınmaz)
  for (const k of s.metin) {
    const n = sayiOku(k.s);
    if (n === null || n < 1000 || n > 10_000_000 || !sayiMi(k.s)) continue;
    if (kap.some((c) => ustu(c.kutu, k))) continue;
    sonuc.push({ kutu: k, deger: n, secenek: [n], ocr: false, uyumsuz: false });
  }
  // 2) Görüntüden okunanlar: tüm sayfa rakam okuması + yakın plan okuması + Türkçe okuma
  for (const k of s.sayi) {
    const n = sayiOku(k.s);
    if (n === null || n < 1000 || n > 10_000_000) continue;
    if (kap.some((c) => ustu(c.kutu, k)) || sonuc.some((f) => ustu(f.kutu, k))) continue;
    const kp = s.kirpim[`S:${Math.round(k.x0)}:${Math.round(k.y0)}`];
    const n2 = kp !== undefined ? sayiOku(kp) : null;
    const e = s.etiket.find((x) => ustu(x, k) && sayiOku(x.s) !== null);
    const n3 = e ? sayiOku(e.s) : null;
    // Öncelik: yakın plan okuması, tüm sayfa rakam okuması, Türkçe okuma
    const okumalar = [n2, n, n3].filter((x): x is number => x !== null);
    const secenek = [...new Set(okumalar)];
    // Okumalar uyuşmazsa liste fiyatlarına uygun olan (50'nin katı) seçilir; satır yine de işaretlenir
    const deger = secenek.find((x) => x % 50 === 0) ?? secenek[0];
    sonuc.push({ kutu: k, deger, secenek: [deger, ...secenek.filter((x) => x !== deger)], ocr: true, uyumsuz: secenek.length > 1 || okumalar.length < 2 });
  }
  return sonuc;
}

// Kırpılıp yakın planda okunacak kutular (tarayıcı bu listeyi okuyup ViessmannSayfa.kirpim'e yazar)
export function kirpilacaklar(s: Omit<ViessmannSayfa, "kirpim">): Kirpim[] {
  const l: Kirpim[] = [];
  const pay = (k: OcrKutu, tur: Kirpim["tur"], on: string): Kirpim => {
    const h = yuk(k);
    return { anahtar: `${on}:${Math.round(k.x0)}:${Math.round(k.y0)}`, x0: k.x0 - h / 2, y0: k.y0 - h / 3, x1: k.x1 + h / 2, y1: k.y1 + h / 3, tur };
  };
  const metinVar = (k: OcrKutu) => s.metin.some((m) => ustu(m, k) && sayiOku(m.s) !== null);
  for (const k of s.sayi) {
    const n = sayiOku(k.s);
    if (n !== null && n >= 1000 && !metinVar(k)) l.push(pay(k, "SAYI", "S"));
  }
  for (const satir of satirlar(s.etiket))
    for (let i = 0; i < satir.length; i++) {
      const k = satir[i];
      if (sayiOku(k.s) === null) continue;
      const sonraki = satir[i + 1];
      if (/BTU|8TU|STU/i.test(k.s) || (sonraki && sonraki.x0 - k.x1 < yuk(k) * 2.5 && btuMu(sonraki.s))) l.push(pay(k, "SAYI", "K"));
    }
  for (const k of s.etiket.filter((k) => tipiMi(k.s))) l.push(tipiUstu(k));
  for (const b of tabloBloklari(btuKutulari(s.etiket))) l.push(blokKirpimi(b, s.w));
  return l.slice(0, 200);
}

// ---------------------------------------------------------------- ürünler
type Ham = Omit<ViessmannUrun, "bolum" | "ad"> & { tip: string | null; model: string | null; kapasite: number | null; kapSupheli: boolean };

function sayfaUrunleri(s: ViessmannSayfa, sayfa: number): Ham[] {
  const kap = kapasiteler(s);
  const fy = fiyatlar(s, kap);
  const et = etiketler(s);
  const bloklar = tabloBloklari(btuKutulari(s.etiket));
  const sonuc: Ham[] = [];
  const kullanildi = new Set<Fiyat>();

  // Aynı satırdaki fiyatlar soldan sağa ikişer eşlenir: nakit + kredi kartı (kart ≥ nakit, en çok %30 fark)
  for (const satir of satirlar(fy.map((f) => f.kutu))) {
    const sira = satir.map((k) => fy.find((f) => f.kutu === k)!).filter((f) => !kullanildi.has(f));
    for (let i = 0; i + 1 < sira.length; ) {
      const a = sira[i];
      const b = sira[i + 1];
      const oran = b.deger / a.deger;
      const yakin = b.kutu.x0 - a.kutu.x1 < (a.kutu.x1 - a.kutu.x0) * 3;
      if (!(oran >= 0.99 && oran <= 1.35 && yakin)) {
        i += 1;
        continue;
      }
      kullanildi.add(a);
      kullanildi.add(b);
      i += 2;
      const cift = birlestir([a.kutu, b.kutu]);
      // Kapasite: aynı satırda solda (tablo) ya da üstte aynı sütunda (kart)
      const genis = cift.x1 - cift.x0;
      const solda = kap.filter((c) => ayniSatir(c.kutu, a.kutu) && c.kutu.x1 <= a.kutu.x0 + 5).sort((p, q) => q.kutu.x1 - p.kutu.x1)[0];
      const ustte = kap
        .filter((c) => yc(c.kutu) < cift.y0 && xc(c.kutu) > cift.x0 - genis * 0.3 && xc(c.kutu) < cift.x1 + genis * 0.3)
        .sort((p, q) => cift.y0 - yc(p.kutu) - (cift.y0 - yc(q.kutu)))[0];
      const c = solda ?? ustte ?? null;
      const ref = c ? birlestir([c.kutu, cift]) : cift;
      // Tip (tablonun solundaki kutu, dikeyde en yakın) ya da model (üstte, aynı sütunda).
      // Satır bir tablo bloğundaysa tip adı o bloğun hizasında olmalı (komşu bloğun adı alınmaz).
      const blok = c ? bloklar.find((b) => Math.abs(b.x0 - c.kutu.x0) < b.h * 2 && yc(c.kutu) >= b.y0 - 2 && yc(c.kutu) <= b.y1 + 2) : undefined;
      const tip = et
        .filter((e) => e.tur === "TIP" && e.kutu.x1 <= (c ? c.kutu.x0 : a.kutu.x0) + 10)
        .filter((e) => !blok || (yc(e.kutu) >= blok.y0 - blok.h * 1.5 && yc(e.kutu) <= blok.y1 + blok.h * 1.5))
        .sort((p, q) => Math.abs(yc(p.kutu) - yc(ref)) - Math.abs(yc(q.kutu) - yc(ref)))[0];
      const model = et
        .filter((e) => e.tur === "MODEL" && e.kutu.y1 <= ref.y0 + 5 && xc(e.kutu) > ref.x0 - genis * 0.5 && e.kutu.x0 < ref.x1)
        .sort((p, q) => ref.y0 - p.kutu.y1 - (ref.y0 - q.kutu.y1))[0];
      const kontrol: string[] = [];
      if (a.uyumsuz) kontrol.push(a.secenek.length > 1 ? `Nakit fiyat farklı okundu: ${a.secenek.map(tlYaz).join(" / ")}` : "Nakit fiyat tek okumada bulundu");
      if (b.uyumsuz) kontrol.push(b.secenek.length > 1 ? `Kart fiyatı farklı okundu: ${b.secenek.map(tlYaz).join(" / ")}` : "Kart fiyatı tek okumada bulundu");
      if (oran > 1.2) kontrol.push(`Kart fiyatı nakitten %${Math.round((oran - 1) * 100)} fazla`);
      if (!c) kontrol.push("Kapasite (BTU) okunamadı");
      else if (c.supheli) kontrol.push(`Kapasite şüpheli (okunan: ${c.okunan.map(tlYaz).join(" / ")})`);
      sonuc.push({
        alis: a.deger,
        alis2: b.deger,
        secenek: a.secenek,
        secenek2: b.secenek,
        kontrol,
        ocr: a.ocr || b.ocr,
        sayfa,
        kutu: { x0: ref.x0 / s.w, y0: ref.y0 / s.h, x1: ref.x1 / s.w, y1: ref.y1 / s.h },
        tip: tip?.ad ?? null,
        model: model?.ad ?? null,
        kapasite: c?.deger ?? null,
        kapSupheli: !c || c.supheli,
      });
    }
  }
  return sonuc;
}

export function viessmannAyikla(sayfalar: ViessmannSayfa[], dosyaAdi: string, simdi = new Date()): ViessmannOkuma {
  const kapak = sayfalar.map((s) => s.etiket.map((k) => k.s).join(" ")).join(" ");
  const grup = grupBul(dosyaAdi, kapak);
  const ham = sayfalar.flatMap((s, i) => sayfaUrunleri(s, i));
  const uyarilar: string[] = [];

  // Model adı: aynı dosyada en sık okunan yazım esas alınır ("100-5/HE" → "100-S/HE")
  const sayac = new Map<string, number>();
  for (const h of ham) if (h.model) sayac.set(h.model, (sayac.get(h.model) ?? 0) + 1);
  const modeller = [...sayac.entries()].sort((a, b) => b[1] - a[1]).map(([m]) => m);
  const duzelt = (m: string) => modeller.find((x) => x !== m && mesafe(x, m) <= 2 && (sayac.get(x) ?? 0) > (sayac.get(m) ?? 0)) ?? m;

  const urunler: ViessmannUrun[] = ham.map((h) => {
    const model = h.model ? modelYaz(duzelt(h.model)) : null;
    const alt = h.tip ?? model;
    const kapYazi = h.kapasite ? `${tlYaz(h.kapasite)} BTU` : "";
    const ad = [h.tip ? `${h.tip} Klima` : model ?? grup, kapYazi].filter(Boolean).join(" ");
    const kontrol = [...h.kontrol];
    if (!alt && grup !== "Split Klima") kontrol.push("Ürün tipi / modeli okunamadı");
    return {
      bolum: alt ? `${grup} · ${alt}` : grup,
      ad,
      alis: h.alis,
      alis2: h.alis2,
      secenek: h.secenek,
      secenek2: h.secenek2,
      kontrol,
      ocr: h.ocr,
      sayfa: h.sayfa,
      kutu: h.kutu,
    };
  });

  // Aynı bölümde kapasite büyüdükçe fiyat da büyümeli (OCR'da 5↔9 karışması böyle yakalanır)
  const kapasite = (u: ViessmannUrun) => sayiOku(u.ad.match(/(\d{1,3}(?:\.\d{3})+) BTU/)?.[1] ?? "") ?? 0;
  const bolumler = new Map<string, ViessmannUrun[]>();
  for (const u of urunler) bolumler.set(u.bolum, [...(bolumler.get(u.bolum) ?? []), u]);
  for (const l of bolumler.values()) {
    const s = [...l].filter((u) => kapasite(u) > 0).sort((a, b) => kapasite(a) - kapasite(b));
    for (let i = 1; i < s.length; i++)
      if (kapasite(s[i]) > kapasite(s[i - 1]) && s[i].alis < s[i - 1].alis) {
        const m = `Fiyat sırası şüpheli: ${s[i - 1].ad} (${tlYaz(s[i - 1].alis)}) > ${s[i].ad} (${tlYaz(s[i].alis)})`;
        for (const u of [s[i - 1], s[i]]) if (!u.kontrol.includes(m)) u.kontrol.push(m);
      }
  }
  // Aynı ad iki kez okunduysa (aynı tip ve kapasite) işaretlenir
  const adlar = new Map<string, number>();
  for (const u of urunler) adlar.set(`${u.bolum}|${u.ad}`, (adlar.get(`${u.bolum}|${u.ad}`) ?? 0) + 1);
  for (const u of urunler) if ((adlar.get(`${u.bolum}|${u.ad}`) ?? 0) > 1) u.kontrol.push("Aynı ürün adı birden fazla satırda: tipi / kapasiteyi kontrol edin");

  if (!urunler.length) uyarilar.push("PDF'te fiyat bulunamadı. Dosya Kaya Klima'nın Viessmann fiyat listesi mi?");
  const ocrSay = urunler.filter((u) => u.ocr).length;
  if (ocrSay) uyarilar.push(`${ocrSay} ürünün fiyatı görüntüden okundu (OCR). Güncellemeden önce fiyatları PDF ile karşılaştırın.`);
  const kontrolSay = urunler.filter((u) => u.kontrol.length).length;
  if (kontrolSay) uyarilar.push(`${kontrolSay} satır işaretli: sarı satırları PDF görüntüsüyle karşılaştırıp gerekirse düzeltin.`);
  return { grup, tarih: listeTarihi(dosyaAdi, simdi), urunler, uyarilar };
}
