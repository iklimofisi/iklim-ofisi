"use server";

// -----------------------------------------------------------------------------
// FİYAT LİSTESİNE TEDARİKÇİ ALIŞ LİSTESİ (PDF) YÜKLEME — ör. Niva bayi alış listesi
// PDF'teki her ürün kodunun alış fiyatı listeye kaydedilir (yalnız panelde görünür).
// İsteğe bağlı: liste fiyatları PDF'teki liste fiyatıyla güncellenir; "kâr %" yazıldıysa
// satış fiyatı = alış + kâr olarak yeniden hesaplanır. Ürün silinmez, eklenmez;
// yalnız kodu eşleşen satırların fiyatları değişir.
// -----------------------------------------------------------------------------
import { prisma } from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { islemZorunlu } from "@/lib/oturum";
import { islemKaydet } from "@/lib/islem-kaydi";
import { islemBolumu, maliyetGorur } from "@/lib/roller";
import { karOku } from "@/lib/fiyat-listesi";
import { alisListesiAyikla, type AlisPdfSayfa } from "@/lib/alis-listesi-ayikla";
import { kodSadele, kardanSatis, type AlisListesiKaydi } from "@/lib/fiyat-alis";

const EN_BUYUK = 10 * 1024 * 1024;

// PDF → sayfa metin parçaları (konumlarıyla; y sayfanın üstünden)
async function pdfSayfalari(pdf: Buffer): Promise<AlisPdfSayfa[]> {
  // Paketin iç modülü doğrudan alınır (giriş dosyası paketlenince deneme moduna girebiliyor; bkz. tcl-teklif-actions)
  // @ts-ignore -- iç modülün ayrı tip tanımı yok; tipi aşağıda ana paketten verilir
  const ic = await import("pdf-parse/lib/pdf-parse.js");
  const pdfParse = ((ic as { default?: unknown }).default ?? ic) as typeof import("pdf-parse");
  const sayfalar: AlisPdfSayfa[] = [];
  type Parca = { str: string; transform: number[] };
  type Sayfa = {
    getViewport: (olcek: number) => { width: number; height: number };
    getTextContent: (o: object) => Promise<{ items: Parca[] }>;
  };
  const sayfaIsle = async (sayfa: Sayfa) => {
    const vp = sayfa.getViewport(1);
    const icerik = await sayfa.getTextContent({ normalizeWhitespace: true });
    sayfalar.push({
      items: icerik.items.map((i) => ({ s: i.str, x: Math.round(i.transform[4]), y: Math.round(vp.height - i.transform[5]) })),
    });
    return "";
  };
  await pdfParse(pdf, { pagerender: sayfaIsle as unknown as (sayfa: unknown) => string });
  return sayfalar;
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
      kalemler: { select: { id: true, kod: true, fiyat: true, fiyat2: true } },
    },
  });
  if (!liste) redirect("/panel/fiyat-listeleri");
  if (liste.kaynak) redirect(`${geri}?mesaj=fiyat-listesi-otomatik`);

  const dosya = formData.get("pdf");
  if (!dosya || typeof dosya === "string" || dosya.size === 0) redirect(`${geri}?mesaj=alis-listesi-dosya-yok`);
  if (dosya.size > EN_BUYUK) redirect(`${geri}?mesaj=alis-listesi-buyuk`);
  const dosyaAdi = String((dosya as File).name ?? "").slice(0, 200);

  let satirlar: ReturnType<typeof alisListesiAyikla> = [];
  try {
    const pdf = Buffer.from(await dosya.arrayBuffer());
    if (pdf.subarray(0, 5).toString("latin1") === "%PDF-") satirlar = alisListesiAyikla(await pdfSayfalari(pdf));
  } catch (e) {
    console.warn("[alis-listesi] PDF okunamadı:", e instanceof Error ? e.message : e);
    satirlar = [];
  }
  if (!satirlar.length) redirect(`${geri}?mesaj=alis-listesi-okunamadi`);

  const listeGuncelle = formData.get("listeGuncelle") === "on";
  // Satış = alış + kâr: yalnız iki fiyatlı listede ve alış iskontosu (listeden) kullanılmıyorsa
  const karKullanilir = !!liste.fiyat2Baslik && liste.alisIskontoYuzde === null;
  const kar = karKullanilir ? karOku(formData.get("satisKarYuzde")) : null;

  const pdfKod = new Map(satirlar.map((s) => [kodSadele(s.kod), s]));
  const listeKodlari = new Set<string>(liste.kalemler.map((k) => kodSadele(k.kod)).filter((k) => k.length > 0));
  const guncellemeler: { id: string; veri: { fiyat?: number; fiyat2?: number } }[] = [];
  const eslesenKodlar = new Set<string>();
  for (const k of liste.kalemler) {
    const s = pdfKod.get(kodSadele(k.kod));
    if (!s) continue;
    eslesenKodlar.add(s.kod);
    const veri: { fiyat?: number; fiyat2?: number } = {};
    if (listeGuncelle && s.liste !== null && s.liste > 0 && s.liste !== k.fiyat) veri.fiyat = s.liste;
    if (kar !== null) {
      const satis = kardanSatis(s.alis, kar, liste.paraBirimi);
      if (satis !== k.fiyat2) veri.fiyat2 = satis;
    }
    if (Object.keys(veri).length) guncellemeler.push({ id: k.id, veri });
  }

  const kayit: AlisListesiKaydi = {
    dosya: dosyaAdi,
    tarih: new Date().toISOString(),
    kalemler: satirlar.map((s) => ({ kod: kodSadele(s.kod), liste: s.liste, alis: s.alis })),
    eslesen: eslesenKodlar.size,
    listedeYok: satirlar.map((s) => kodSadele(s.kod)).filter((k) => !listeKodlari.has(k)),
    pdfteYok: Array.from(listeKodlari).filter((k) => !pdfKod.has(k)),
    listeGuncellendi: listeGuncelle,
  };

  await prisma.$transaction([
    ...guncellemeler.map((g) => prisma.fiyatListesiKalem.update({ where: { id: g.id }, data: g.veri, select: { id: true } })),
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
    listeGuncelle,
    karYuzde: kar,
  });

  revalidatePath("/panel/fiyat-listeleri");
  revalidatePath(geri);
  redirect(`${geri}?mesaj=alis-listesi-yuklendi`);
}
