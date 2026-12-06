"use server";

// -----------------------------------------------------------------------------
// FİYAT LİSTESİNE TEDARİKÇİ ALIŞ LİSTESİ KAYDETME — ör. Niva bayi alış listesi
// PDF tarayıcıda okunur (components/AlisListesiYukle.tsx; büyük PDF'ler sunucuya gönderilemediği
// için dosyanın kendisi gönderilmez), buraya yalnız okunan satırlar gelir: ürün kodu, liste, alış.
// Her ürün kodunun alış fiyatı listeye kaydedilir (yalnız panelde görünür). Seçeneklere göre:
//   * liste fiyatları PDF'teki liste fiyatıyla güncellenir; "kâr %" yazıldıysa satış = alış + kâr
//   * PDF'te olup listede olmayan ürünler eklenir (kendi grubuna, aynı gruptaki ürünün fotoğrafıyla)
//   * listede olup PDF'te olmayan (üretimden kalkmış) ürünler listeden çıkarılır — PDF listenin
//     çoğuyla eşleşmiyorsa (yanlış PDF olabilir) hiçbir ürün çıkarılmaz; çıkarılan satırların
//     tüm bilgisi işlem geçmişine yazılır
//   * eşleşen ürünlerin ölçü bilgisi (takılabilir genişlik / yükseklik) PDF'e göre düzeltilir
// Plan tarayıcıdaki önizlemeyle aynı fonksiyondan çıkar (lib/alis-listesi-ayikla.ts → alisListesiPlani).
// -----------------------------------------------------------------------------
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { islemZorunlu } from "@/lib/oturum";
import { islemKaydet } from "@/lib/islem-kaydi";
import { islemBolumu, maliyetGorur } from "@/lib/roller";
import { karOku, iskontoUygula } from "@/lib/fiyat-listesi";
import { alisListesiPlani, type AlisSatiri } from "@/lib/alis-listesi-ayikla";
import { kodSadele, kardanSatis, type AlisListesiKaydi } from "@/lib/fiyat-alis";

const EN_FAZLA_SATIR = 3000;

// Tarayıcıdan gelen satırlar: [{ kod, liste, alis, grup?, genislik?, yukseklik? }] — geçersiz satırlar atılır
function satirlariOku(ham: FormDataEntryValue | null): AlisSatiri[] {
  if (typeof ham !== "string" || ham.length > 1_000_000) return [];
  let v: unknown;
  try {
    v = JSON.parse(ham);
  } catch {
    return [];
  }
  if (!Array.isArray(v)) return [];
  const metin = (x: unknown, n: number) => (typeof x === "string" && x.trim() ? x.trim().slice(0, n) : undefined);
  const sonuc = new Map<string, AlisSatiri>();
  for (const s of v.slice(0, EN_FAZLA_SATIR)) {
    if (!s || typeof s !== "object") continue;
    const r = s as Record<string, unknown>;
    const kod = typeof r.kod === "string" ? kodSadele(r.kod).slice(0, 60) : "";
    const alis = typeof r.alis === "number" && Number.isFinite(r.alis) && r.alis > 0 && r.alis < 1e9 ? Math.round(r.alis * 100) / 100 : 0;
    const liste = typeof r.liste === "number" && Number.isFinite(r.liste) && r.liste > 0 && r.liste < 1e9 ? Math.round(r.liste * 100) / 100 : null;
    if (!kod || !alis || sonuc.has(kod)) continue;
    const satir: AlisSatiri = { kod, liste, alis };
    const grup = metin(r.grup, 120);
    const genislik = metin(r.genislik, 40);
    const yukseklik = metin(r.yukseklik, 40);
    if (grup) satir.grup = grup;
    if (genislik) satir.genislik = genislik;
    if (yukseklik) satir.yukseklik = yukseklik;
    sonuc.set(kod, satir);
  }
  return Array.from(sonuc.values());
}

export async function fiyatListesiAlisYukle(formData: FormData) {
  const kullanici = await islemZorunlu(islemBolumu("fiyatListesiAlisYukle"));
  const id = String(formData.get("listeId") ?? "");
  const geri = `/panel/fiyat-listeleri/${id}`;
  // Alış fiyatı maliyet bilgisidir: yalnız maliyet görebilenler
  if (!maliyetGorur(kullanici.rol)) redirect(`${geri}?mesaj=alis-listesi-yetki`);

  const liste = await prisma.fiyatListesi.findUnique({
    where: { id },
    select: {
      id: true,
      kaynak: true,
      paraBirimi: true,
      fiyat2Baslik: true,
      alisIskontoYuzde: true,
      satisIskontoYuzde: true,
      kalemler: {
        orderBy: { sira: "asc" },
        select: { id: true, sira: true, kod: true, ad: true, bolum: true, aciklama: true, marka: true, birim: true, gorselId: true, fiyat: true, fiyat2: true },
      },
    },
  });
  if (!liste) redirect("/panel/fiyat-listeleri");
  if (liste.kaynak) redirect(`${geri}?mesaj=fiyat-listesi-otomatik`);

  const satirlar = satirlariOku(formData.get("satirlar"));
  if (!satirlar.length) redirect(`${geri}?mesaj=alis-listesi-okunamadi`);
  const dosyaAdi = String(formData.get("dosya") ?? "").slice(0, 200);

  const listeGuncelle = formData.get("listeGuncelle") === "on";
  const yeniEkle = formData.get("yeniEkle") === "on";
  const eskiCikar = formData.get("eskiCikar") === "on";
  const bilgiGuncelle = formData.get("bilgiGuncelle") === "on";
  // Satış = alış + kâr: yalnız iki fiyatlı listede ve alış iskontosu (listeden) kullanılmıyorsa
  const karKullanilir = !!liste.fiyat2Baslik && liste.alisIskontoYuzde === null;
  const kar = karKullanilir ? karOku(formData.get("satisKarYuzde")) : null;
  const ikiFiyatli = !!liste.fiyat2Baslik;
  const paraBirimi = liste.paraBirimi;
  const satisIsk = liste.satisIskontoYuzde;
  const satisHesapla = (s: AlisSatiri, fiyat: number): number | null => {
    if (!ikiFiyatli) return null;
    if (kar !== null) return kardanSatis(s.alis, kar, paraBirimi);
    if (satisIsk !== null && fiyat > 0) return iskontoUygula(fiyat, satisIsk, paraBirimi);
    return null;
  };

  const kalemler = liste.kalemler;
  const listeId = liste.id;
  const plan = alisListesiPlani(kalemler, satirlar);
  const eslesenKod = new Map(plan.eslesen.map((e) => [kodSadele(e.kalem.kod), e]));
  const cikacakKod = new Set(eskiCikar ? plan.cikacak.map((k) => kodSadele(k.kod)) : []);
  const pdfSira = new Map(satirlar.map((s, i) => [s.kod, i]));

  // Son sıralama: çıkacaklar atılır; yeni ürün PDF'te kendinden önce gelen (listede olan) ürünün hemen arkasına,
  // yoksa kendi bölümünün sonuna, o da yoksa listenin sonuna eklenir
  type Oge = { tip: "eski"; k: (typeof kalemler)[number] } | { tip: "yeni"; y: (typeof plan.yeni)[number] };
  const sirali: Oge[] = kalemler.filter((k) => !cikacakKod.has(kodSadele(k.kod))).map((k) => ({ tip: "eski" as const, k }));
  const ogeKod = (o: Oge) => (o.tip === "eski" ? kodSadele(o.k.kod) : o.y.satir.kod);
  const ogeBolum = (o: Oge) => (o.tip === "eski" ? o.k.bolum : o.y.bolum);
  if (yeniEkle)
    for (const y of plan.yeni) {
      const benimSira = pdfSira.get(y.satir.kod) ?? Infinity;
      let yer = -1;
      let enIyi = -1;
      sirali.forEach((o, i) => {
        const ps = pdfSira.get(ogeKod(o));
        if (ps !== undefined && ps < benimSira && ps > enIyi && ogeBolum(o) === y.bolum) {
          enIyi = ps;
          yer = i;
        }
      });
      if (yer < 0) sirali.forEach((o, i) => (ogeBolum(o) === y.bolum ? (yer = i) : undefined));
      sirali.splice(yer < 0 ? sirali.length : yer + 1, 0, { tip: "yeni", y });
    }

  const guncellemeler: { id: string; veri: { fiyat?: number; fiyat2?: number; ad?: string; aciklama?: string; sira?: number } }[] = [];
  const eklenecek: {
    listeId: string;
    sira: number;
    bolum: string;
    ad: string;
    kod: string;
    marka: string | null;
    aciklama: string | null;
    birim: string;
    fiyat: number;
    fiyat2: number | null;
    gorselId: string | null;
  }[] = [];
  sirali.forEach((o, sira) => {
    if (o.tip === "yeni") {
      const { y } = o;
      const fiyat = y.satir.liste ?? 0;
      eklenecek.push({
        listeId,
        sira,
        bolum: y.bolum.slice(0, 200),
        ad: y.ad,
        kod: y.satir.kod,
        marka: y.kardes?.marka ?? null,
        aciklama: y.aciklama,
        birim: y.kardes?.birim || "Adet",
        fiyat,
        fiyat2: satisHesapla(y.satir, fiyat),
        gorselId: y.kardes?.gorselId ?? null,
      });
      return;
    }
    const k = o.k;
    const veri: { fiyat?: number; fiyat2?: number; ad?: string; aciklama?: string; sira?: number } = {};
    if (k.sira !== sira) veri.sira = sira;
    const e = eslesenKod.get(kodSadele(k.kod));
    if (e) {
      const s = e.satir;
      if (listeGuncelle && s.liste !== null && s.liste > 0 && s.liste !== k.fiyat) veri.fiyat = s.liste;
      if (kar !== null) {
        const satis = kardanSatis(s.alis, kar, paraBirimi);
        if (satis !== k.fiyat2) veri.fiyat2 = satis;
      }
      if (bilgiGuncelle && e.yeniAciklama && e.kalem.id === k.id) {
        veri.aciklama = e.yeniAciklama;
        if (e.yeniAd) veri.ad = e.yeniAd;
      }
    }
    if (Object.keys(veri).length) guncellemeler.push({ id: k.id, veri });
  });
  const cikarilan = liste.kalemler.filter((k) => cikacakKod.has(kodSadele(k.kod)));

  const kayit: AlisListesiKaydi = {
    dosya: dosyaAdi,
    tarih: new Date().toISOString(),
    kalemler: satirlar.map((s) => ({ kod: s.kod, liste: s.liste, alis: s.alis })),
    eslesen: plan.eslesen.length,
    listedeYok: yeniEkle ? [] : plan.yeni.map((y) => y.satir.kod),
    pdfteYok: eskiCikar ? [] : plan.cikacak.map((k) => kodSadele(k.kod)),
    listeGuncellendi: listeGuncelle,
    eklenen: yeniEkle ? plan.yeni.map((y) => y.satir.kod) : [],
    cikarilan: cikarilan.map((k) => kodSadele(k.kod)),
    cikarmaEngellendi: plan.cikarmaEngellendi,
  };

  await prisma.$transaction([
    ...(cikarilan.length ? [prisma.fiyatListesiKalem.deleteMany({ where: { listeId: liste.id, id: { in: cikarilan.map((k) => k.id) } } })] : []),
    ...guncellemeler.map((g) => prisma.fiyatListesiKalem.update({ where: { id: g.id }, data: g.veri, select: { id: true } })),
    ...(eklenecek.length ? [prisma.fiyatListesiKalem.createMany({ data: eklenecek })] : []),
    prisma.fiyatListesi.update({
      where: { id: liste.id },
      // Yeni alış listesi gerçek fiyatlardır: önceki elle zam oranı sıfırlanır
      data: { alisListesi: JSON.stringify(kayit), alisZamYuzde: null, ...(karKullanilir ? { satisKarYuzde: kar } : {}) },
      select: { id: true },
    }),
  ]);

  await islemKaydet(kullanici, "fiyatListesiAlisYukle", {
    listeId: liste.id,
    dosya: dosyaAdi,
    pdfUrunSayisi: satirlar.length,
    eslesen: kayit.eslesen,
    degisenSatir: guncellemeler.length,
    eklenen: kayit.eklenen,
    // Çıkarılan satırların tüm bilgisi: gerekirse buradan geri eklenebilir
    cikarilanSatirlar: cikarilan.map((k) => ({ kod: k.kod, ad: k.ad, bolum: k.bolum, aciklama: k.aciklama, fiyat: k.fiyat, fiyat2: k.fiyat2, gorselId: k.gorselId })),
    listeGuncelle,
    karYuzde: kar,
  });

  revalidatePath("/panel/fiyat-listeleri");
  revalidatePath(geri);
  redirect(`${geri}?mesaj=alis-listesi-yuklendi`);
}
