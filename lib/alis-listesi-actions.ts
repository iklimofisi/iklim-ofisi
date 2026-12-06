"use server";

// -----------------------------------------------------------------------------
// FİYAT LİSTESİNE TEDARİKÇİ ALIŞ LİSTESİ KAYDETME — ör. Niva bayi alış listesi
// PDF tarayıcıda okunur (components/AlisListesiYukle.tsx; büyük PDF'ler sunucuya gönderilemediği
// için dosyanın kendisi gönderilmez), buraya yalnız okunan satırlar gelir: ürün kodu, liste, alış.
// Her ürün kodunun alış fiyatı listeye kaydedilir (yalnız panelde görünür).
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
import { kodSadele, kardanSatis, type AlisListesiKaydi, type AlisListesiKalemi } from "@/lib/fiyat-alis";

const EN_FAZLA_SATIR = 3000;

// Tarayıcıdan gelen satırlar: [{ kod, liste, alis }] — geçersiz satırlar atılır
function satirlariOku(ham: FormDataEntryValue | null): AlisListesiKalemi[] {
  if (typeof ham !== "string" || ham.length > 500_000) return [];
  let v: unknown;
  try {
    v = JSON.parse(ham);
  } catch {
    return [];
  }
  if (!Array.isArray(v)) return [];
  const sonuc = new Map<string, AlisListesiKalemi>();
  for (const s of v.slice(0, EN_FAZLA_SATIR)) {
    if (!s || typeof s !== "object") continue;
    const r = s as { kod?: unknown; liste?: unknown; alis?: unknown };
    const kod = typeof r.kod === "string" ? kodSadele(r.kod).slice(0, 60) : "";
    const alis = typeof r.alis === "number" && Number.isFinite(r.alis) && r.alis > 0 && r.alis < 1e9 ? Math.round(r.alis * 100) / 100 : 0;
    const liste = typeof r.liste === "number" && Number.isFinite(r.liste) && r.liste > 0 && r.liste < 1e9 ? Math.round(r.liste * 100) / 100 : null;
    if (!kod || !alis) continue;
    if (!sonuc.has(kod)) sonuc.set(kod, { kod, liste, alis });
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
      kalemler: { select: { id: true, kod: true, fiyat: true, fiyat2: true } },
    },
  });
  if (!liste) redirect("/panel/fiyat-listeleri");
  if (liste.kaynak) redirect(`${geri}?mesaj=fiyat-listesi-otomatik`);

  const satirlar = satirlariOku(formData.get("satirlar"));
  if (!satirlar.length) redirect(`${geri}?mesaj=alis-listesi-okunamadi`);
  const dosyaAdi = String(formData.get("dosya") ?? "").slice(0, 200);

  const listeGuncelle = formData.get("listeGuncelle") === "on";
  // Satış = alış + kâr: yalnız iki fiyatlı listede ve alış iskontosu (listeden) kullanılmıyorsa
  const karKullanilir = !!liste.fiyat2Baslik && liste.alisIskontoYuzde === null;
  const kar = karKullanilir ? karOku(formData.get("satisKarYuzde")) : null;

  const pdfKod = new Map(satirlar.map((s) => [s.kod, s]));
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
    kalemler: satirlar,
    eslesen: eslesenKodlar.size,
    listedeYok: satirlar.map((s) => s.kod).filter((k) => !listeKodlari.has(k)),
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
