// -----------------------------------------------------------------------------
// İ-MECH (IMECH MÜHENDİSLİK MİMARLIK) — MITSUBISHI ELECTRIC TEKLİF PDF'İ AYIKLAMA
// Excel'den basılan teklif. Kapakta "TARİH : 21.11.2026", "Sn. … dikkatine;", proje adı
// ("FOA YAPI SILE VILLARI"; Mr. SLIM tekliflerinde yok) ve "… MITSUBISHI ELECTRIC marka …".
// Birden çok grup varsa (ör. villa tipleri) bir özet tablo gelir:
//   "SIRA NO · AÇIKLAMA · Miktar · Birim · Birim Fiyat (USD) · Toplam Fiyat (USD)"
//   "1  VILLA TIP-1  1  GRUP  $ 46.936,00  $ 46.936,00"  …  "TOPLAM $ 127.081,00"
// Ardından her grup için ayrı sayfa (özetteki sırayla), tablo:
//   "Model No · Tip · Soğutma Kapasitesi (kW | BTU/h) · Miktar · Birim Fiyat · Toplam Fiyat"
//   "PUMY-SP112VKM2-ET.TH  VRF HEAT PUMP Dış Ünite - 4,5 HP …  12,5  9  2.887,00  25.983,00"
//   Ara başlıklar ("DIŞ ÜNİTELER", "İÇ ÜNİTELER", "KUMANDA SİSTEMLERİ", "CITY MULTI AKSAM") fiyatsızdır.
//   Grup sonu: "CİHAZ TOPLAM TUTARI $ 45.000", varsa "MONTAJ TUTARI $ 1.936" ve "GENEL TOPLAM $ 46.936".
// Fiyatlar firmamızın NET ALIŞ fiyatlarıdır (iskonto satırı yok). Montaj tutarı ayrı kalem olarak alınır.
// Excel boş hücrelere "0" basar; bu sıfırlar atlanır.
// Saf fonksiyon (PDF okuma ayrı): metin parçaları konumlarıyla verilir. Sonuç TCL ayıklayıcısıyla aynı biçimdedir.
// -----------------------------------------------------------------------------
import type { PdfSayfa } from "@/lib/netsa-ayikla";
import type { TclKalem, TclSonuc } from "@/lib/tcl-teklif-ayikla";

const sade = (s: string) => s.normalize("NFKC").replace(/\s+/g, " ").trim();

// "2.887,00" / "45.000" / "12,5" / "9" → sayı (Türkçe yazım: nokta binlik, virgül ondalık)
function sayiOku(ham: string): number | null {
  const t = ham.replace(/[\s$₺€]|USD|TL/gi, "");
  if (!/^\d{1,3}(\.\d{3})*(,\d+)?$|^\d+(,\d+)?$/.test(t)) return null;
  const n = Number(t.replace(/\./g, "").replace(",", "."));
  return Number.isFinite(n) ? n : null;
}
const yuvarla = (n: number) => Math.round(n * 100) / 100;
const TUTAR = /^\d{1,3}(\.\d{3})*,\d{2}$|^\d+,\d{2}$/; // kuruşlu tutar
const TAMSAYI = /^\d{1,5}$/;

type Parca = { s: string; x: number };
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
        .map((i) => ({ s: sade(i.s), x: i.x }))
        .filter((p) => p.s);
      if (parcalar.length) sonuc.push({ sayfa: sn, y: Math.min(...g.map((i) => i.y)), parcalar, metin: sade(parcalar.map((p) => p.s).join(" ")) });
    }
  });
  return sonuc;
}

// PDF bir İ-Mech (Mitsubishi Electric) teklifi mi?
export function imechTeklifiMi(sayfalar: PdfSayfa[]): boolean {
  const metin = sayfalar.map((s) => s.items.map((i) => i.s).join(" ")).join(" ");
  return /I\s*-?\s*MECH\s+M[ÜU]HEND[İI]SL[İI]K/i.test(metin) && /MITSUBISHI\s+ELECTRIC/i.test(metin) && /Model\s*No/i.test(metin);
}


export function imechTeklifAyikla(sayfalar: PdfSayfa[]): TclSonuc {
  const uyarilar: string[] = [];
  const notlar: string[] = [];
  const S = satirlar(sayfalar);
  let projeAdi = "";
  let tarih = "";
  let paraBirimi: TclSonuc["paraBirimi"] = "USD";
  let birimKapasite = "kW";

  // Özet tablo (grup adları, miktarları ve tutarları)
  type Ozet = { ad: string; miktar: number; birim: number; toplam: number };
  const ozet: Ozet[] = [];
  let ozetToplam: number | null = null;

  // Grup tabloları (özetteki sırayla)
  type Grup = { kalemler: (TclKalem & { kapasite?: string })[]; cihazToplam: number | null; montaj: number | null; genelToplam: number | null; kategori: string };
  const gruplar: Grup[] = [];
  let acik: Grup | null = null;
  let bolum = ""; // grup içindeki ara başlık (özet yoksa bölüm adı olur)
  let notBolumu = ""; // "NOT", "ÖDEME", "TESLİM SÜRESİ", "MONTAJ" … (grup tabloları dışındaki bölüm)
  let birimFiyatTablosu = false; // "İŞİN CİNSİ" tablosu: borulama vb. birim fiyatları (hakediş için; kalem değil)
  const birimFiyatlari: string[] = [];

  for (let i = 0; i < S.length; i++) {
    const s = S[i];
    const m = s.metin;
    const p = s.parcalar;

    const t = m.match(/TAR[İI]H\s*:?\s*(\d{1,2})[./](\d{1,2})[./](20\d\d)/i);
    if (t && !tarih) {
      tarih = `${t[1].padStart(2, "0")}.${t[2].padStart(2, "0")}.${t[3]}`;
      continue;
    }
    // Proje adı: "Sn. … dikkatine;" ile "… projesi ile ilgili" arasındaki satır(lar)
    if (/dikkatine/i.test(m) && !projeAdi) {
      const parca: string[] = [];
      for (let j = i + 1; j < S.length && j <= i + 3; j++) {
        if (/projesi\s+ile\s+ilgili/i.test(S[j].metin)) break;
        parca.push(S[j].metin);
      }
      projeAdi = sade(parca.join(" "));
      // Proje adı yazılmamışsa (Mr. SLIM teklifleri): "… MITSUBISHI ELECTRIC marka SPLİT" → "Mitsubishi Electric SPLİT klima"
      if (!projeAdi) {
        const mk = S.slice(i + 1, i + 4).map((x) => x.metin).join(" ").match(/MITSUBISHI ELECTRIC marka\s+(.+?)(\s+klima|$)/i);
        if (mk) projeAdi = `Mitsubishi Electric ${sade(mk[1])} klima`;
      }
      continue;
    }

    // Tablo başlığından para birimi ve kapasite birimi
    if (/Birim Fiyat\s*\((USD|EUR|TL)\)/i.test(m)) paraBirimi = /\(TL\)/i.test(m) ? "TRY" : /\(EUR\)/i.test(m) ? "EUR" : "USD";
    if (/^\((USD|EUR|TL)\)/i.test(m) || /\(BTU\/h\)/i.test(m)) {
      if (/\(TL\)/i.test(m)) paraBirimi = "TRY";
      if (/BTU/i.test(m)) birimKapasite = "BTU/h";
      continue;
    }
    if (/Soğutma Kapasitesi\s*\(kW\)/i.test(m)) birimKapasite = "kW";

    // Özet satırı: "1 VILLA TIP-1 1 GRUP $ 46.936,00 $ 46.936,00"
    const oz = m.match(/^(\d{1,3})\s+(.+?)\s+(\d+(?:,\d+)?)\s+(GRUP|ADET|SET|TAKIM)\s+[$₺€]?\s*([\d.]+,\d{2})\s+[$₺€]?\s*([\d.]+,\d{2})$/i);
    if (oz && !gruplar.length) {
      ozet.push({ ad: sade(oz[2]), miktar: sayiOku(oz[3]) ?? 1, birim: sayiOku(oz[5]) ?? 0, toplam: sayiOku(oz[6]) ?? 0 });
      continue;
    }
    const ozt = m.match(/^TOPLAM\s+[$₺€]?\s*([\d.]+,\d{2})$/i);
    if (ozt && !gruplar.length) {
      ozetToplam = sayiOku(ozt[1]);
      continue;
    }

    // Grup tablosu başlığı: önceki grup kapandıysa yeni grup başlar
    if (/^Model No\b/i.test(m) || (p.some((x) => /^Model No$/i.test(x.s)) && /Tip/.test(m))) {
      if (!acik) {
        acik = { kalemler: [], cihazToplam: null, montaj: null, genelToplam: null, kategori: "" };
        gruplar.push(acik);
        bolum = "";
        notBolumu = "";
        birimFiyatTablosu = false;
      }
      continue;
    }

    // Grup toplamları
    const toplamDegeri = () => {
      const son = [...p].reverse().find((x) => sayiOku(x.s) !== null && x.x > 450);
      return son ? sayiOku(son.s) : null;
    };
    if (/^C[İI]HAZ TOPLAM TUTARI/i.test(m)) {
      if (acik) acik.cihazToplam = toplamDegeri();
      if (/₺/.test(m)) paraBirimi = "TRY";
      continue;
    }
    if (/^MONTAJ TUTARI/i.test(m)) {
      if (acik) acik.montaj = toplamDegeri();
      continue;
    }
    if (/^GENEL TOPLAM/i.test(m)) {
      if (acik) acik.genelToplam = toplamDegeri();
      continue;
    }
    // Borulama vb. birim fiyat tablosu ("NO · İŞİN CİNSİ · MİKTAR · BİRİM · BİRİM FİYAT"): teklif kalemi değil,
    // metre / kg başına fiyattır (hakediş). Bilgi olarak notlara yazılır.
    if (/İŞİN CİNSİ/i.test(m)) {
      acik = null;
      birimFiyatTablosu = true;
      continue;
    }
    if (birimFiyatTablosu) {
      if (/Montaj Teklif/i.test(m)) {
        birimFiyatTablosu = false;
        notBolumu = "MONTAJ";
        continue;
      }
      const fiyat = p.find((x) => x.x > 380 && x.x < 470 && TUTAR.test(x.s));
      const ad = sade(p.filter((x) => x.x >= 60 && x.x < 255).map((x) => x.s).join(" "));
      const birim = sade(p.filter((x) => x.x >= 300 && x.x < 350).map((x) => x.s).join(" "));
      const yuzde = p.find((x) => /^\d+%$/.test(x.s));
      if (ad && fiyat && birimFiyatlari.length < 20) birimFiyatlari.push(`${ad}: ${fiyat.s}${birim ? ` / ${birim}` : ""}`);
      else if (ad && yuzde && birimFiyatlari.length < 20) birimFiyatlari.push(`${ad}: %${yuzde.s.replace("%", "")}`);
      continue;
    }
    // Notlar bölümü: grup kapanır (bir sonraki "Model No" yeni gruptur)
    const bolumAdi = m.match(/^(NOT|ÖDEME|TESL[İI]M YER[İI]|TESL[İI]M SÜRES[İI]|GARANT[İI]|MONTAJ)(?=\s|$)/i);
    if (bolumAdi && p[0].x < 100) {
      acik = null;
      notBolumu = bolumAdi[1].toLocaleUpperCase("tr-TR");
      continue;
    }
    if (notBolumu) {
      // İlk grubun "NOT / ÖDEME / TESLİM SÜRESİ" maddeleri (her grupta aynısı tekrar eder; montaj kapsamı alınmaz)
      // Yalnız işe yarayanlar: montaj, geçerlilik, ödeme şekli / para birimi, teslim süresi
      const madde = m.replace(/(\s+0)+$/, "").match(/^-\s*(.+)$/);
      if (madde && gruplar.length <= 1 && notlar.length < 8 && /^(NOT|ÖDEME|TESL[İI]M SÜRES[İI])$/.test(notBolumu) && /montaj|geçerli|ödenecek|nakit|vade|teslim süresi/i.test(madde[1]))
        notlar.push(sade(madde[1]));
      continue;
    }
    if (!acik) continue;

    // Kalem satırı: soldaki model kodu, sağda miktar · birim fiyat · toplam fiyat
    const sag = p.filter((x) => x.x >= 400);
    const fiyatlar = sag.filter((x) => TUTAR.test(x.s));
    const miktarP = sag.find((x) => x.x < 460 && TAMSAYI.test(x.s));
    const kodP = p.filter((x) => x.x < 125);
    if (fiyatlar.length >= 2 && miktarP && kodP.length) {
      const adet = Number(miktarP.s);
      const birim = sayiOku(fiyatlar[fiyatlar.length - 2].s) ?? 0;
      const tutar = sayiOku(fiyatlar[fiyatlar.length - 1].s) ?? 0;
      if (adet > 0 && tutar > 0) {
        const kod = sade(kodP.map((x) => x.s).join(" "));
        const tip = sade(p.filter((x) => x.x >= 125 && x.x < 330).map((x) => x.s).join(" "));
        const kap = sade(p.filter((x) => x.x >= 330 && x.x < 400).map((x) => x.s).join(" "));
        const aciklama = [tip, kap && kap !== "0" ? `${kap} ${birimKapasite}` : ""].filter(Boolean).join(" · ");
        if (Math.abs(adet * birim - tutar) > Math.max(0.05, tutar * 0.002))
          uyarilar.push(`${kod}: adet × birim fiyat tutarı tutmuyor (${adet} × ${birim} ≠ ${tutar}).`);
        acik.kalemler.push({ bolum, kod, aciklama, adet, birimFiyat: birim, tutar });
        continue;
      }
    }
    // Ara başlık ("DIŞ ÜNİTELER", "Mr. SLIM SERİSİ SPLIT KLİMA"): solda yazı, fiyat yok
    if (kodP.length && !fiyatlar.some((x) => (sayiOku(x.s) ?? 0) > 0)) {
      const baslik = sade(kodP.map((x) => x.s).join(" "));
      if (/[A-Za-zÇĞİÖŞÜçğıöşü]{3,}/.test(baslik) && baslik.length <= 60) bolum = baslik;
    }
  }

  // Grupları özetle eşleştir; montaj tutarı grubun "Montaj" kalemi olur
  const son: TclKalem[] = [];
  if (ozet.length && ozet.length !== gruplar.length)
    uyarilar.push(`Özet tabloda ${ozet.length} grup var, ${gruplar.length} grup sayfası okundu; grupları PDF ile karşılaştırın.`);
  const cokGrup = ozet.length > 0;
  gruplar.forEach((g, gi) => {
    const o = ozet[gi];
    const carpan = o && o.miktar > 0 ? o.miktar : 1;
    const grupAdi = o?.ad ?? (gruplar.length > 1 ? `${gi + 1}. grup` : "");
    const cihaz = yuvarla(g.kalemler.reduce((t, k) => t + k.tutar, 0));
    if (g.cihazToplam !== null && Math.abs(cihaz - g.cihazToplam) > 1)
      uyarilar.push(`${grupAdi || "Teklif"}: kalemlerin toplamı (${cihaz}) "CİHAZ TOPLAM TUTARI" ile (${g.cihazToplam}) tutmuyor.`);
    // Montaj tutarı PDF'te yuvarlanmış yazılır ("$ 1.212"); kesin tutar özetteki grup fiyatından
    // (yoksa GENEL TOPLAM'dan) cihaz toplamı çıkarılarak bulunur
    if (g.montaj && g.montaj > 0) {
      const kesin = o ? o.birim - cihaz : g.genelToplam !== null ? g.genelToplam - cihaz : g.montaj;
      if (kesin > 0 && Math.abs(kesin - g.montaj) <= 1) g.montaj = yuvarla(kesin);
    }
    const grupToplam = yuvarla(cihaz + (g.montaj ?? 0));
    if (g.genelToplam !== null && Math.abs(grupToplam - g.genelToplam) > 1)
      uyarilar.push(`${grupAdi || "Teklif"}: cihaz + montaj (${grupToplam}) "GENEL TOPLAM" ile (${g.genelToplam}) tutmuyor.`);
    if (o && Math.abs(yuvarla(cihaz + (g.montaj ?? 0)) - o.birim) > 0.05) uyarilar.push(`${grupAdi}: grup toplamı (${grupToplam}) özet tablodaki tutarla (${o.birim}) tutmuyor.`);
    for (const k of g.kalemler) {
      const bol = cokGrup ? grupAdi : k.bolum || "Mitsubishi Electric ürünleri";
      son.push({ ...k, bolum: bol, adet: k.adet * carpan, tutar: yuvarla(k.tutar * carpan) });
    }
    if (g.montaj && g.montaj > 0) {
      son.push({
        bolum: cokGrup ? grupAdi : "Montaj",
        kod: "MONTAJ",
        aciklama: `Montaj bedeli${grupAdi ? ` (${grupAdi})` : ""}`,
        adet: carpan,
        birimFiyat: g.montaj,
        tutar: yuvarla(g.montaj * carpan),
      });
    }
  });
  if (carpanVarMi(ozet)) notlar.unshift("Özet tablodaki grup miktarları (1'den fazla) kalem adetleriyle çarpıldı.");

  const kalemToplami = yuvarla(son.reduce((t, k) => t + k.adet * k.birimFiyat, 0));
  // Karşılaştırma toplamı: özet TOPLAM; yoksa grupların GENEL TOPLAM / CİHAZ TOPLAM tutarları
  const netTutar =
    ozetToplam ??
    (gruplar.length && gruplar.every((g) => (g.genelToplam ?? g.cihazToplam) !== null)
      ? yuvarla(gruplar.reduce((t, g) => t + ((g.genelToplam ?? g.cihazToplam) as number), 0))
      : null);
  if (!son.length) uyarilar.push("Teklifte ürün satırı bulunamadı (\"Model No · Tip · Miktar · Birim Fiyat\" tablosu yok ya da biçim farklı).");
  else if (netTutar !== null && Math.abs(netTutar - kalemToplami) > 1)
    uyarilar.push(`Kalemlerin toplamı (${kalemToplami}) teklifteki toplamla (${netTutar}) tutmuyor; satırları kontrol edin.`);
  if (birimFiyatlari.length) notlar.push(`Birim fiyatlar (teklif toplamına dahil değil, metraja göre): ${birimFiyatlari.join(" · ")}`);
  notlar.unshift("İ-Mech (Mitsubishi Electric) teklifindeki fiyatlar net alış fiyatlarıdır (KDV hariç).");

  return { projeAdi, tarih, paraBirimi, kalemler: son, netTutar, kalemToplami, fiyatsiz: false, notlar, uyarilar, firma: "IMECH" };
}

function carpanVarMi(ozet: { miktar: number }[]) {
  return ozet.some((o) => o.miktar > 1);
}
