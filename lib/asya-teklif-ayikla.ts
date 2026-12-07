// -----------------------------------------------------------------------------
// ASYA İKLİMLENDİRME (SAMSUNG BAYİSİ) TEKLİF PDF'İ AYIKLAMA
// Teklifler "Gelişim Yazılım" teklif programıyla basılır ("Teklif Programı - www.gelisimyazilim.com").
// Kapakta "Proje İsmi : …", "Teklif No :3314", "Teklif Tarihi :3.12.2026". İki tablo biçimi var:
//  A) VRF / DX teklifleri — her ürün grubu bir başlıkla ("VRF İÇ ÜNİTE - 4 YÖN KASET") ve teknik
//     özellik satırlarıyla başlar, ardından tablo:
//     "MODEL KODU · ÜRÜN TİPİ · KAPASİTE (kW) · BİRİM FİYAT · ADET · TOPLAM FİYAT"
//     "AM080AXVAGH/EU  DVM S2 SUPER -DİKEY ATIŞLI -22,4 Kw   7.488,30  1 ad.  USD  7.488,30"
//     Açıklama alt satıra taşabilir ("WINDFREE - 2,2 Kw"). Kod iki kelime olabilir ("MONTAJ BEDELİ").
//     Sonda "Toplam Tutar : 165.988,64 · Toplam İskonto : 83.225,49 · Genel Toplam : 82.763,15 USD".
//     İskonto varsa birim fiyatlar liste fiyatıdır; iskonto oranı (toplam iskonto ÷ toplam tutar)
//     alış iskontosu olarak önerilir. İskonto yoksa ("Genel Toplam" tek başına) fiyatlar net alıştır.
//  B) "Teklif Formu" (Multi klima) — "Açıklama · Miktar · Birim Fiyat · Toplam Fiyat":
//     "1)  AJ070HCJ3KG/EA   619 Adet  1.220,00  755.180,00 USD" + alt satırda açıklama.
//     "NOT:" satırları (adet 0) tedarikçi notudur. Sonda "Toplam Tutar : …".
// PDF'teki yazı tipinde "ti" bitişik harfi kayıp / bozuk gelir ("Sa ş" = Satış); kodlar ve sayılar sağlamdır.
// Saf fonksiyon (PDF okuma ayrı): metin parçaları konumlarıyla verilir. Sonuç TCL ayıklayıcısıyla aynı biçimdedir.
// -----------------------------------------------------------------------------
import type { PdfSayfa } from "@/lib/netsa-ayikla";
import type { TclKalem, TclSonuc } from "@/lib/tcl-teklif-ayikla";

// Yazı tipindeki bozuk bitişik harfler: "Saƨş" → "Satış", "garanƟ" → "garanti", "haŌa" → "hafta"
const BITISIK: Record<string, string> = { "Ɵ": "ti", "ƨ": "tı", "Ō": "ft", "ķ": "fı", "ƴ": "ttı", "ƞ": "tf" };
const sade = (s: string) =>
  s
    .normalize("NFKC")
    .replace(/[ƟƨŌķƴƞ]/g, (h) => BITISIK[h] ?? h)
    .replace(/\s+/g, " ")
    .trim();
const buyuk = (s: string) => s.toLocaleUpperCase("tr-TR");

// "7.488,30" / "48,00" / "619" → sayı (Türkçe yazım: nokta binlik, virgül ondalık)
function sayiOku(ham: string): number | null {
  const t = ham.replace(/\s/g, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(t)) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
const yuvarla = (n: number) => Math.round(n * 100) / 100;
const paraBirimiOku = (s: string): TclSonuc["paraBirimi"] => (/EUR|€/i.test(s) ? "EUR" : /TL|TRY|₺/i.test(s) ? "TRY" : "USD");

type Parca = { s: string; x: number; x2: number };
type Satir = { sayfa: number; y: number; parcalar: Parca[]; metin: string };

function satirlar(sayfalar: PdfSayfa[]): Satir[] {
  const sonuc: Satir[] = [];
  sayfalar.forEach((sayfa, sn) => {
    const og = sayfa.items.filter((i) => i.s && i.s.trim()).sort((a, b) => a.y - b.y || a.x - b.x);
    const gruplar: (typeof og)[] = [];
    for (const i of og) {
      const g = gruplar[gruplar.length - 1];
      if (g && Math.abs(i.y - g[0].y) <= 2.5) g.push(i);
      else gruplar.push([i]);
    }
    for (const g of gruplar) {
      const parcalar = g
        .sort((a, b) => a.x - b.x)
        .map((i) => ({ s: sade(i.s), x: i.x, x2: i.x + (i.w || 0) }))
        .filter((p) => p.s);
      if (!parcalar.length) continue;
      sonuc.push({ sayfa: sn, y: Math.min(...g.map((i) => i.y)), parcalar, metin: sade(parcalar.map((p) => p.s).join(" ")) });
    }
  });
  return sonuc;
}

// Sayfa üst / alt bilgileri (her sayfada tekrarlanır)
const ATLA = /gelisimyazilim|^MERKEZ OF[İI]S|^Tel\s*:|^Teklif No\s*:|^\d{1,2}\.\d{1,2}\.20\d\d$|^\.{5,}/i;

// PDF bir Asya İklimlendirme (Gelişim Yazılım teklif programı) teklifi mi?
export function asyaTeklifiMi(sayfalar: PdfSayfa[]): boolean {
  const metin = sayfalar.map((s) => s.items.map((i) => i.s).join(" ")).join(" ");
  return (/asyaiklimlendirme|ASYA\s*[İI]KL[İI]MLEND[İI]RME/i.test(metin) || /gelisimyazilim/i.test(metin)) &&
    (/MODEL\s*KODU/i.test(metin) || /Teklif\s*Formu/i.test(metin)) &&
    /Toplam\s*(Tutar|Fiyat)|Genel\s*Toplam/i.test(metin);
}

// A biçimi kalem satırının sonu: "7.488,30 1 ad. USD 7.488,30"
const KALEM_A = /\s(\d{1,3}(?:\.\d{3})*,\d{2})\s+(\d+(?:,\d+)?)\s+([A-Za-zçğıöşüÇĞİÖŞÜ.]{1,8})\s+(USD|EUR|TL|TRY)\s+(\d{1,3}(?:\.\d{3})*,\d{2})$/;
// B biçimi kalem satırı: "1) AJ070HCJ3KG/EA 619 Adet 1.220,00 755.180,00 USD"
const KALEM_B = /^(\d+)\s*\)\s+(.+?)\s+(\d+(?:[.,]\d+)?)\s+([A-Za-zçğıöşüÇĞİÖŞÜ.]{1,8})\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s+(\d{1,3}(?:\.\d{3})*,\d{2})\s+(USD|EUR|TL|TRY)$/;

// Aksesuar / montaj kalemleri kendi bölümünde toplanır (panel, ait olduğu iç ünite grubunda kalır)
function bolumBul(kod: string, aciklama: string, grup: string): string {
  const m = buyuk(`${kod} ${aciklama}`);
  if (/MONTAJ|BORULAMA|İŞÇİLİK|ISCILIK/.test(m)) return "Montaj";
  if (/KUMANDA|JOINT|KONTROL|ADAPT[ÖO]R|AHU KIT|BATARYA BAĞLANTI|GATEWAY|ASKI AYAĞI|KİT\b/.test(m)) return "Kumanda ve aksesuarlar";
  return grup;
}

export function asyaTeklifAyikla(sayfalar: PdfSayfa[]): TclSonuc {
  const uyarilar: string[] = [];
  const notlar: string[] = [];
  const S = satirlar(sayfalar);
  let projeAdi = "";
  let tarih = "";
  let paraBirimi: TclSonuc["paraBirimi"] = "USD";
  let toplamTutar: number | null = null;
  let toplamIskonto: number | null = null;
  let genelToplam: number | null = null;

  type Acik = TclKalem & { sira?: number; not?: boolean; ek: string[]; sayfa: number; y: number };
  const kalemler: Acik[] = [];
  let acik: Acik | null = null;
  let grup = "";
  let tabloBasladi = false;
  let sartlar = false;

  for (let i = 0; i < S.length; i++) {
    const s = S[i];
    const m = s.metin;
    if (/KOŞULLAR\s+ve\s+ŞARTLAR/i.test(m)) sartlar = true;
    if (sartlar) {
      if (/KDV[^.]{0,20}dahil\s+de[ğg]ildir/i.test(m) && !notlar.some((n) => /KDV/.test(n))) notlar.push("Fiyatlara KDV (%20) dahil değildir.");
      const ops = m.match(/OPS[İI]YON\s*:\s*(.+)$/i);
      if (ops) notlar.push(`Opsiyon: ${sade(ops[1])}`);
      const od = m.match(/^ÖDEME\s*:\s*(.+)$/i);
      if (od) notlar.push(`Ödeme: ${sade(od[1])}`);
      continue;
    }
    if (ATLA.test(m)) continue;

    // Kapak bilgileri
    const pr = m.match(/^Proje [İI]smi\s*:\s*(.*)$/i);
    if (pr) {
      const parca = [pr[1]];
      // Uzun proje adı alt satıra taşar (aynı sütunda, etiketsiz)
      for (let j = i + 1; j < S.length && j <= i + 2; j++) {
        const t = S[j];
        if (t.sayfa !== s.sayfa || t.y - s.y > 30 || /:/.test(t.metin)) break;
        parca.push(t.metin);
      }
      projeAdi = sade(parca.join(" ")).replace(/\s*(KL[İI]MA\s+)?F[İI]YAT\s+TEKL[İI]F[İI]\s*$/i, "").trim();
      continue;
    }
    const tt = m.match(/^Teklif Tarihi\s*:\s*(\d{1,2})[./](\d{1,2})[./](20\d\d)/i);
    if (tt) {
      tarih = `${tt[1].padStart(2, "0")}.${tt[2].padStart(2, "0")}.${tt[3]}`;
      continue;
    }

    // Toplamlar
    const top = m.match(/Toplam Tutar\s*:\s*([\d.,]+)/i);
    if (top) toplamTutar = sayiOku(top[1]);
    const isk = m.match(/Toplam [İI]skonto\s*:\s*([\d.,]+)/i);
    if (isk) toplamIskonto = sayiOku(isk[1]);
    const gt = m.match(/Genel Toplam\s*:\s*([\d.,]+)\s*(USD|EUR|TL|TRY)?/i);
    if (gt) {
      genelToplam = sayiOku(gt[1]);
      if (gt[2]) paraBirimi = paraBirimiOku(gt[2]);
    }
    if (top || isk || gt) {
      acik = null;
      continue;
    }

    if (/^MODEL KODU\b.*(ÜRÜN|BİRİM|ADET)/i.test(m) || /^Açıklama\s+Miktar/i.test(m)) {
      tabloBasladi = true;
      acik = null;
      continue;
    }

    // A biçimi kalem
    const a = m.match(KALEM_A);
    if (a) {
      const bas = m.slice(0, a.index ?? 0).trim();
      // Kod: soldaki "MODEL KODU" sütunu (x < 110); kalanı ürün tipi
      const kodParca = s.parcalar.filter((p) => p.x < 110).map((p) => p.s);
      let kod = sade(kodParca.join(" "));
      let aciklama = sade(bas.slice(kod.length));
      // Kod ile ürün tipi tek parça geldiyse (ya da kod sütunu bulunamadıysa) metinden ayrılır:
      // kod tek kelimedir; rakamsız ise iki kelime olabilir ("MONTAJ BEDELİ")
      if (!kod || !bas.startsWith(kod) || kod.split(" ").length > 2) {
        const ilk = bas.split(" ");
        const n = /\d/.test(ilk[0]) || ilk.length < 3 ? 1 : 2;
        kod = ilk.slice(0, n).join(" ");
        aciklama = sade(ilk.slice(n).join(" "));
      }
      const birim = sayiOku(a[1]);
      const adet = sayiOku(a[2]);
      const tutar = sayiOku(a[5]);
      paraBirimi = paraBirimiOku(a[4]);
      if (birim === null || adet === null || tutar === null) {
        uyarilar.push(`${kod}: adet / fiyat okunamadı (${m.slice(0, 80)}).`);
        acik = null;
        continue;
      }
      acik = { bolum: grup, kod, aciklama, adet, birimFiyat: birim, tutar, ek: [], sayfa: s.sayfa, y: s.y };
      kalemler.push(acik);
      continue;
    }

    // B biçimi kalem
    const b = m.match(KALEM_B);
    if (b) {
      const adet = sayiOku(b[3].replace(".", ",")) ?? sayiOku(b[3]);
      const birim = sayiOku(b[5]);
      const tutar = sayiOku(b[6]);
      paraBirimi = paraBirimiOku(b[7]);
      const kod = sade(b[2]).replace(/:$/, "");
      const not = /^NOT$/i.test(kod) || ((adet ?? 0) === 0 && (tutar ?? 0) === 0);
      acik = { bolum: grup, kod, aciklama: "", adet: adet ?? 0, birimFiyat: birim ?? 0, tutar: tutar ?? 0, sira: Number(b[1]), not, ek: [], sayfa: s.sayfa, y: s.y };
      kalemler.push(acik);
      if (!not && (adet === null || birim === null || tutar === null)) uyarilar.push(`${kod}: adet / fiyat okunamadı (${m.slice(0, 80)}).`);
      continue;
    }

    // Kalemin alt satırı (açıklamanın devamı): aynı sayfada, hemen altında, kod sütunu boş
    if (acik && s.sayfa === acik.sayfa && s.y - acik.y <= (acik.sira !== undefined ? 30 : 16) && s.parcalar[0].x >= 90 && s.parcalar[0].x < 380) {
      acik.ek.push(m);
      acik.y = s.y;
      continue;
    }
    acik = null;

    // Grup başlığı (A biçimi): ortalanmış, büyük harfli, en az 3 kelime; teknik özellik satırları karışık harflidir
    const ilkX = s.parcalar[0].x;
    const harfler = m.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü]/g, "");
    const hepsiBuyuk = harfler.length >= 6 && m === buyuk(m);
    if (hepsiBuyuk && ilkX >= 100 && ilkX < 330 && m.split(" ").length >= 3 && !/MODEL KODU|TEKL[İI]F|:/.test(m)) {
      grup = m;
      continue;
    }
    // Tablo arasındaki büyük harfli bilgi satırı ("HER BİR DX GRUBU İÇİN 10 METRE BAKIR BORULAMA … DAHİLDİR.")
    if (tabloBasladi && hepsiBuyuk && ilkX < 100 && m.split(" ").length >= 4) notlar.push(m.charAt(0) + m.slice(1).toLocaleLowerCase("tr-TR"));
  }

  // Açıklamalar birleştirilir; "NOT:" satırları kalem değil, tedarikçi notudur
  const son: TclKalem[] = [];
  for (const k of kalemler) {
    const aciklama = sade([k.aciklama, ...k.ek].join(" ")).replace(/\s*-\s*$/, "").slice(0, 480);
    if (k.not) {
      if (aciklama) notlar.push(aciklama.charAt(0) + aciklama.slice(1).toLocaleLowerCase("tr-TR"));
      continue;
    }
    if (Math.abs(k.adet * k.birimFiyat - k.tutar) > Math.max(0.05, k.tutar * 0.002))
      uyarilar.push(`${k.kod}: adet × birim fiyat tutarı tutmuyor (${k.adet} × ${k.birimFiyat} ≠ ${k.tutar}).`);
    const bolum = bolumBul(k.kod, aciklama, k.bolum) || (/DIŞ ÜNİTE/i.test(aciklama) ? "Dış üniteler" : /İÇ ÜNİTE/i.test(aciklama) ? "İç üniteler" : "Samsung ürünleri");
    son.push({ bolum, kod: k.kod, aciklama, adet: k.adet, birimFiyat: k.birimFiyat, tutar: k.tutar });
  }

  // Sıra numaraları (B biçimi)
  const siralar = kalemler.filter((k) => k.sira !== undefined).map((k) => k.sira as number);
  if (siralar.length) {
    const eksik = Array.from({ length: Math.max(...siralar) }, (_, i) => i + 1).filter((n) => !siralar.includes(n));
    if (eksik.length) uyarilar.push(`Teklifteki ${eksik.join(", ")}. sıra okunamadı; PDF ile karşılaştırın.`);
  }

  const kalemToplami = yuvarla(son.reduce((t, k) => t + k.adet * k.birimFiyat, 0));
  // Karşılaştırma: kalemlerin toplamı iskontosuz "Toplam Tutar" ile (yoksa Genel Toplam ile) tutmalı
  const netTutar = toplamTutar ?? genelToplam;
  if (!son.length) uyarilar.push("Teklifte ürün satırı bulunamadı (\"MODEL KODU · ÜRÜN TİPİ · BİRİM FİYAT\" ya da \"Teklif Formu\" tablosu yok).");
  else if (netTutar === null) uyarilar.push("\"Toplam Tutar\" / \"Genel Toplam\" bulunamadı; kalemleri kontrol edin.");
  else if (Math.abs(netTutar - kalemToplami) > 0.05)
    uyarilar.push(`Kalemlerin toplamı (${kalemToplami}) teklifteki ${toplamTutar !== null ? "Toplam Tutar" : "Genel Toplam"} ile (${netTutar}) tutmuyor; satırları kontrol edin.`);

  // Toplam iskonto → alış iskontosu önerisi (kalemlerde liste fiyatı kalır, net alış iskontoyla hesaplanır)
  let iskontoYuzde: number | undefined;
  if (toplamTutar && toplamIskonto && toplamIskonto > 0 && toplamIskonto < toplamTutar) {
    iskontoYuzde = yuvarla((toplamIskonto / toplamTutar) * 100);
    notlar.unshift(
      `Birim fiyatlar liste fiyatıdır. Toplam iskonto ${toplamIskonto.toLocaleString("tr-TR")} ${paraBirimi} (%${iskontoYuzde.toLocaleString("tr-TR")}); ` +
        `genel toplam ${genelToplam?.toLocaleString("tr-TR") ?? "—"} ${paraBirimi}. İskonto, alış iskontosu olarak yazıldı (bütün kalemlere aynı oranda).`
    );
    if (genelToplam !== null && Math.abs(toplamTutar - toplamIskonto - genelToplam) > 0.05)
      uyarilar.push(`Toplam Tutar − Toplam İskonto (${yuvarla(toplamTutar - toplamIskonto)}) Genel Toplam ile (${genelToplam}) tutmuyor.`);
  } else if (son.length) notlar.unshift("Teklifte iskonto satırı yok: birim fiyatlar net alış fiyatıdır (KDV hariç).");

  return {
    projeAdi,
    tarih,
    paraBirimi,
    kalemler: son,
    netTutar,
    kalemToplami,
    fiyatsiz: false,
    notlar,
    uyarilar,
    firma: "ASYA",
    ...(iskontoYuzde !== undefined ? { iskontoYuzde } : {}),
  };
}
