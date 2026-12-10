// -----------------------------------------------------------------------------
// BOSCH TERMOTEKNİK (MERKEZ) TEKLİF PDF'İ AYIKLAMA
// SAP'tan basılan teklif formu (Creator "Form Z20V_TLF_DINAMIKCIKTI", "SAP NetWeaver").
// Kapak: "Teklif No : 210145194", "Tarih : 10.12.2026", "PROJE ADI : İŞ GYO TUZLA - (AW)",
// "KONU : SPLİT KLİMA TEKLİFİ"; ardından ürün grubu özetleri:
//   "Split Duvar Tipi İç Ünite - TH   42.734,29 EUR"  …  "Net Özel Fiyatınız: 172.525,00 EUR"
// Sonraki sayfalarda bir ya da birkaç tablo ("Cihaz Listesi", "VRF Cihaz Listesi", "DX Cihaz Listesi"):
//   "Sıra No · Ürün No · Ürün Tanımı · Miktar · Birim Net Fiyat · Tutar"
//   "1  7-733-703-536  Bosch CL2001U W 35 E 12.000 btu/h İÜ  387 AD.  106,24 EUR  41.115,40 EUR"
// Birden çok tablo varsa her tablonun sonunda "Net Özel Fiyatınız: …" ara toplamı vardır.
// Fiyatlar NET fiyattır (teklif kime hitaben yazıldıysa onun alış fiyatı). Birim fiyat PDF'te
// yuvarlanmış yazılır; tutarın kuruşu kuruşuna tutması için birim fiyat tutar ÷ adet alınır.
// Kalemlerin hangi özet grubuna ait olduğu PDF'te yazmaz: ürün adına göre (dış ünite, kaset,
// panel, kumanda, joint, AHU…) ve grup toplamlarının kuruşu kuruşuna tutmasına bakılarak bulunur.
// Saf fonksiyon (PDF okuma ayrı): metin parçaları konumlarıyla verilir. Sonuç TCL ayıklayıcısıyla aynı biçimdedir.
// -----------------------------------------------------------------------------
import type { PdfSayfa } from "@/lib/netsa-ayikla";
import type { TclKalem, TclSonuc } from "@/lib/tcl-teklif-ayikla";

const sade = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim();
const kucuk = (s: string) => s.toLocaleLowerCase("tr-TR");

// "41.115,40" / "106,24" / "387" → sayı (Türkçe yazım: nokta binlik, virgül ondalık)
function sayiOku(ham: string): number | null {
  const t = ham.replace(/\s|EUR|USD|TL|TRY|€|\$|₺/gi, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(t)) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
const yuvarla = (n: number) => Math.round(n * 100) / 100;
const kurus = (n: number) => Math.round(n * 100);
const paraBirimiOku = (s: string): TclSonuc["paraBirimi"] => (/EUR|€/i.test(s) ? "EUR" : /\bTL\b|TRY|₺/i.test(s) ? "TRY" : "USD");

type Satir = { sayfa: number; metin: string };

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
      const metin = sade(
        g
          .sort((a, b) => a.x - b.x)
          .map((i) => i.s)
          .join(" ")
      );
      if (metin) sonuc.push({ sayfa: sn, metin });
    }
  });
  return sonuc;
}

// PDF Bosch Termoteknik'in kendi (SAP) teklif formu mu?
export function boschTeklifiMi(sayfalar: PdfSayfa[]): boolean {
  const metin = sayfalar.map((s) => s.items.map((i) => i.s).join(" ")).join(" ");
  return /BOSCH\s+TERMOTEKN[İI]K/i.test(metin) && /Birim\s+Net\s+Fiyat/i.test(metin) && /[ÜU]r[üu]n\s+No/i.test(metin) && /Net\s+[ÖO]zel\s+Fiyat/i.test(metin);
}

// Kalem satırı: "<sıra> <ürün no> <tanım> <adet> AD. <birim> EUR <tutar> EUR"
const KALEM_RE = /^(\d{1,4})\s+(\d-\d{3}-\d{3}-\d{3}|\d{8,12}|[A-Z0-9][A-Z0-9-]{5,})\s+(.+?)\s+(\d{1,6}(?:,\d+)?)\s*(AD|ADET|Adet|SET|Set|TK|TAKIM|M|MT|Metre|KG|Kg)\.?\s+([\d.]+,\d{2})\s*(EUR|USD|TL|TRY)?\s+([\d.]+,\d{2})\s*(EUR|USD|TL|TRY)$/;
const GRUP_RE = /^(.+?)\s+([\d.]+,\d{2})\s*(EUR|USD|TL|TRY)$/;
const NET_RE = /Net\s+[ÖO]zel\s+Fiyat[ıi]n[ıi]z\s*:?\s*([\d.]+,\d{2})\s*(EUR|USD|TL|TRY)/i;
const LISTE_RE = /^(?:(.+?)\s+)?Cihaz\s+Listesi$/i;

// Ürün adı ile özet grup adının uyum puanı (yüksek = önce denenir)
function uyum(urun: string, grup: string): number {
  const u = kucuk(urun);
  const g = kucuk(grup);
  const panel = /\bpanel\b/.test(u);
  const dis = /d[ıi]ş\s*[üu]|(^|\s)dü(\s|\.|$)|\bodu\b|multi\s+sistem/.test(u) && !panel;
  const kumanda = /kumanda|controller|kontrol\s*paneli/.test(u);
  const joint = /joint|branşman|bransman|refnet/.test(u);
  const ahu = /\bahu\b/.test(u);
  const ic = !dis && !panel && !kumanda && !joint && !ahu;
  if (ahu) return /\bahu\b/.test(g) ? 5 : /aksesuar|kontrol/.test(g) ? 1 : 0;
  if (joint) return /bağlantı|baglanti|joint/.test(g) ? 5 : /aksesuar/.test(g) ? 2 : 0;
  if (kumanda) {
    if (/kablolu/.test(u) && /kablolu/.test(g)) return 5;
    if (/merkezi/.test(u) && /merkezi/.test(g)) return 5;
    if (/uzaktan|kızılötesi|kizilotesi/.test(u) && /uzaktan/.test(g)) return 5;
    return /kumanda|kontrol/.test(g) ? 3 : /aksesuar/.test(g) ? 1 : 0;
  }
  if (panel) return /aksesuar/.test(g) ? 5 : /panel/.test(g) ? 5 : /kaset/.test(g) ? 2 : 0;
  if (dis) return /d[ıi]ş/.test(g) ? 5 : 0;
  if (ic) {
    let p = /i[çc]\s*[üu]nite/.test(g) ? 3 : 0;
    for (const t of ["kaset", "duvar", "kanal", "salon", "konsol", "döşeme", "doseme", "asılı", "tavan"]) if (u.includes(t) && g.includes(t)) p += 2;
    if (/d[ıi]ş|aksesuar|kumanda|bağlantı|ahu/.test(g)) p = 0;
    return p;
  }
  return 0;
}

// Kalemleri özet gruplara dağıtır: grup toplamları kuruşu kuruşuna tutmalı. Ürün adına uyan gruplar önce denenir.
function grupla(kalemler: { metin: string; tutar: number }[], gruplar: { ad: string; tutar: number }[]): number[] | null {
  if (!gruplar.length || !kalemler.length) return null;
  const toplamK = kalemler.reduce((a, k) => a + kurus(k.tutar), 0);
  const toplamG = gruplar.reduce((a, g) => a + kurus(g.tutar), 0);
  if (Math.abs(toplamK - toplamG) > gruplar.length) return null;
  const kalan = gruplar.map((g) => kurus(g.tutar));
  const sira = kalemler.map((k) =>
    gruplar
      .map((g, gi) => ({ gi, p: uyum(k.metin, g.ad) }))
      .sort((a, b) => b.p - a.p || a.gi - b.gi)
      .map((x) => x.gi)
  );
  // Büyük tutarlı kalemler önce yerleştirilir (budama daha erken işler)
  const dizin = kalemler.map((_, i) => i).sort((a, b) => kalemler[b].tutar - kalemler[a].tutar);
  const atama = new Array<number>(kalemler.length).fill(-1);
  let adim = 0;
  const dene = (d: number): boolean => {
    if (++adim > 300_000) return false;
    if (d === dizin.length) return kalan.every((r) => Math.abs(r) <= 1);
    const i = dizin[d];
    const c = kurus(kalemler[i].tutar);
    for (const gi of sira[i]) {
      if (kalan[gi] - c < -1) continue;
      kalan[gi] -= c;
      atama[i] = gi;
      if (dene(d + 1)) return true;
      kalan[gi] += c;
    }
    atama[i] = -1;
    return false;
  };
  return dene(0) ? atama : null;
}

export function boschTeklifAyikla(sayfalar: PdfSayfa[]): TclSonuc {
  const uyarilar: string[] = [];
  const notlar: string[] = [];
  const S = satirlar(sayfalar);
  let projeAdi = "";
  let konu = "";
  let tarih = "";
  let teklifNo = "";
  let muhatap = ""; // teklifin hitap ettiği firma ("FİRMA : KAYA İKLİMLENDİRME …")
  let paraBirimi: TclSonuc["paraBirimi"] = "EUR";

  const ozet: { ad: string; tutar: number }[] = [];
  let genelNet: number | null = null; // kapaktaki "Net Özel Fiyatınız"
  const araToplamlar: { liste: string; tutar: number }[] = []; // tablo sonlarındaki "Net Özel Fiyatınız"
  type Ham = { sira: number; kod: string; aciklama: string; adet: number; birim: number; tutar: number; liste: string };
  const ham: Ham[] = [];

  let kapak = true; // ilk "Cihaz Listesi"ne kadar kapak sayfası ve şartlar
  let ozetAcik = false;
  let liste = "";
  let listeIlkKalem = 0;

  for (const { metin } of S) {
    let m: RegExpMatchArray | null;
    if (!teklifNo && (m = metin.match(/Teklif\s+No\s*:\s*(\d{5,})/i))) teklifNo = m[1];
    if (!tarih && (m = metin.match(/Tarih\s*:\s*(\d{1,2})[./](\d{1,2})[./](\d{4})/i))) tarih = `${m[1].padStart(2, "0")}.${m[2].padStart(2, "0")}.${m[3]}`;
    if (!projeAdi && (m = metin.match(/^PROJE\s+ADI\s*:\s*(.+)$/i))) projeAdi = m[1].trim();
    if (!konu && (m = metin.match(/^KONU\s*:\s*(.+)$/i))) konu = m[1].trim();
    if (!muhatap && (m = metin.match(/^F[İI]RMA\s*:\s*(.+)$/i))) muhatap = m[1].trim();

    if ((m = metin.match(LISTE_RE))) {
      kapak = false;
      ozetAcik = false;
      liste = sade(`${m[1] ?? ""} Cihaz Listesi`);
      listeIlkKalem = ham.length;
      continue;
    }
    if ((m = metin.match(NET_RE))) {
      const v = sayiOku(m[1]);
      paraBirimi = paraBirimiOku(m[2]);
      if (v !== null) {
        if (kapak) genelNet = genelNet ?? v;
        else if (ham.length > listeIlkKalem) araToplamlar.push({ liste, tutar: v });
      }
      ozetAcik = false;
      continue;
    }
    if (kapak) {
      if (/kabul\s+g[öo]rece[ğg]ini\s+umar/i.test(metin)) {
        ozetAcik = true;
        continue;
      }
      if (ozetAcik && (m = metin.match(GRUP_RE))) {
        const v = sayiOku(m[2]);
        if (v !== null) ozet.push({ ad: sade(m[1]), tutar: v });
        continue;
      }
      // Şartlar (bilgi olarak)
      if ((m = metin.match(/^(ÖDEME\s+ŞEKLİ|TESLİM\s+SÜRESİ|MONTAJ\s+VE\s+DEVREYE\s+ALMA|SEVKİYAT\s+ŞEKLİ)\s*:\s*(.+)$/i)))
        notlar.push(`${m[1].charAt(0)}${m[1].slice(1).toLocaleLowerCase("tr-TR")}: ${m[2].trim().replace(/\s+\.$/, ".")}`);
      else if ((m = metin.match(/^\d{1,2}\s*-\s*(Fiyatlarımız.+|Fatura\s+günündeki.+|Teklifin\s+geçerlilik.+|Sistem\s+boru\s+uzunlukları.+)$/i))) notlar.push(m[1].trim());
      continue;
    }
    // Kalem satırı
    if ((m = metin.match(KALEM_RE))) {
      const adet = sayiOku(m[4]);
      const birim = sayiOku(m[6]);
      const tutar = sayiOku(m[8]);
      paraBirimi = paraBirimiOku(m[9]);
      if (adet !== null && adet > 0 && birim !== null && tutar !== null)
        ham.push({ sira: Number(m[1]), kod: m[2], aciklama: sade(m[3]), adet, birim, tutar, liste });
      else uyarilar.push(`Okunamayan satır: ${metin}`);
      continue;
    }
    // Tablo içinde sıra numarasıyla başlayıp kalem kalıbına uymayan satır: atlanmasın, kullanıcı görsün
    if (/^\d{1,4}\s+\d-\d{3}-\d{3}-\d{3}\b/.test(metin)) uyarilar.push(`Okunamayan satır: ${metin}`);
  }

  if (/TASLAK\s+AŞAMASINDADIR/i.test(S.map((s) => s.metin).join(" ")))
    uyarilar.push("PDF'te \"Bu teklif henüz taslak aşamasındadır, yetkili kişilerce onaylanmamıştır\" yazıyor; fiyatlar kesinleşmemiş olabilir.");

  // Kontroller: adet × birim ≈ tutar (birim fiyat PDF'te yuvarlanmış yazılır), sıra numaraları, ara ve genel toplamlar
  for (const k of ham) {
    const fark = Math.abs(k.adet * k.birim - k.tutar);
    if (fark > Math.max(0.01 * k.adet, 0.05)) uyarilar.push(`${k.sira}. kalem (${k.kod}): ${k.adet} × ${k.birim} = ${yuvarla(k.adet * k.birim)}, PDF'te ${k.tutar}.`);
  }
  const listeler = [...new Set(ham.map((k) => k.liste))];
  for (const l of listeler) {
    const ks = ham.filter((k) => k.liste === l);
    ks.forEach((k, i) => {
      if (k.sira !== i + 1) uyarilar.push(`${l || "Cihaz Listesi"}: sıra numarası ${i + 1} beklenirken ${k.sira} okundu; satır atlanmış olabilir.`);
    });
    const ara = araToplamlar.find((a) => a.liste === l);
    const t = yuvarla(ks.reduce((a, k) => a + k.tutar, 0));
    if (ara && Math.abs(ara.tutar - t) > 0.05 && listeler.length > 1) uyarilar.push(`${l}: kalemlerin toplamı ${t}, PDF'teki ara toplam ${ara.tutar}.`);
  }
  const kalemToplami = yuvarla(ham.reduce((a, k) => a + k.tutar, 0));
  const netTutar = genelNet ?? (araToplamlar.length ? yuvarla(araToplamlar.reduce((a, x) => a + x.tutar, 0)) : null);
  if (netTutar !== null && Math.abs(netTutar - kalemToplami) > 1)
    uyarilar.push(`Kalemlerin toplamı (${kalemToplami}) PDF'teki "Net Özel Fiyatınız" (${netTutar}) ile tutmuyor.`);
  if (ozet.length && Math.abs(yuvarla(ozet.reduce((a, g) => a + g.tutar, 0)) - kalemToplami) > 1)
    uyarilar.push(`Kapaktaki grup toplamları (${yuvarla(ozet.reduce((a, g) => a + g.tutar, 0))}) kalemlerin toplamıyla (${kalemToplami}) tutmuyor.`);

  // Bölümler: kapaktaki ürün grupları (toplamlar tutarsa); tutmazsa tablo adı
  const atama = grupla(
    ham.map((k) => ({ metin: k.aciklama, tutar: k.tutar })),
    ozet
  );
  if (ozet.length && !atama) uyarilar.push("Kalemler kapaktaki ürün gruplarına toplamları tutacak şekilde dağıtılamadı; bölüm olarak tablo adı kullanıldı.");
  const kalemler: TclKalem[] = ham.map((k, i) => ({
    bolum: (atama ? ozet[atama[i]].ad : listeler.length > 1 ? k.liste : "") || "Bosch Ürünleri",
    kod: k.kod,
    aciklama: k.aciklama,
    adet: k.adet,
    // Tutar kuruşu kuruşuna tutsun diye birim fiyat tutar ÷ adet (PDF'teki birim fiyat yuvarlanmış)
    birimFiyat: Math.round((k.tutar / k.adet) * 1_000_000) / 1_000_000,
    tutar: k.tutar,
  }));
  // Gruplar kapaktaki sırayla gelsin
  if (atama) kalemler.sort((a, b) => ozet.findIndex((g) => g.ad === a.bolum) - ozet.findIndex((g) => g.ad === b.bolum));

  if (!ham.length) uyarilar.unshift("Bosch teklifinde \"Cihaz Listesi\" tablosunda ürün satırı bulunamadı.");
  if (teklifNo) notlar.unshift(`Bosch teklif no: ${teklifNo}${muhatap ? ` · ${muhatap} adına` : ""}`);
  notlar.push("Fiyatlar Bosch'un net (özel) fiyatlarıdır.");

  return {
    projeAdi: [projeAdi, konu].filter(Boolean).join(" – ").slice(0, 300),
    tarih,
    paraBirimi,
    kalemler,
    netTutar,
    kalemToplami,
    fiyatsiz: false,
    notlar,
    uyarilar,
    firma: "BOSCH_MERKEZ",
    ...(muhatap ? { muhatap } : {}),
  };
}
