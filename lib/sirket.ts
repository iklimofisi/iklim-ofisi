import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";

export type SirketAyarlari = {
  unvan: string;
  slogan: string | null;
  adres: string | null;
  telefon: string | null;
  email: string | null;
  web: string | null;
  vergiDairesi: string | null;
  vergiNo: string | null;
  whatsapp: string | null;
  // Kurumsal site (Panel → Ayarlar → Kurumsal site). NULL = varsayılan, "" = gösterme
  markaNotu: string | null;
  markaNotuEn: string | null;
  markaNotuDe: string | null;
  markaNotuBelgede: boolean;
  instagram: string | null;
  linkedin: string | null;
  facebook: string | null;
  youtube: string | null;
  hakkimizda: string | null;
};

// Kurumsal site sütunları veritabanına henüz eklenmemişse kullanılan boş değerler
const KURUMSAL_BOS = {
  markaNotu: null,
  markaNotuEn: null,
  markaNotuDe: null,
  markaNotuBelgede: false,
  instagram: null,
  linkedin: null,
  facebook: null,
  youtube: null,
  hakkimizda: null,
};

const VARSAYILAN: SirketAyarlari = {
  unvan: "İklim Ofisi Mühendislik A.Ş.",
  slogan: "İklimlendirme & VRF Sistem Çözümleri",
  adres: "Atatürk Mah. Sanayi Cad. No:142/A, Ümraniye / İstanbul",
  telefon: "+90 (216) 450 00 00",
  email: "info@iklimofisi.com",
  web: "www.iklimofisi.com",
  vergiDairesi: null,
  vergiNo: null,
  whatsapp: null,
  ...KURUMSAL_BOS,
};

const ALANLAR = {
  unvan: true,
  slogan: true,
  adres: true,
  telefon: true,
  email: true,
  web: true,
  vergiDairesi: true,
  vergiNo: true,
} as const;

const KURUMSAL_ALANLAR = {
  markaNotu: true,
  markaNotuEn: true,
  markaNotuDe: true,
  markaNotuBelgede: true,
  instagram: true,
  linkedin: true,
  facebook: true,
  youtube: true,
  hakkimizda: true,
} as const;

async function veritabanindanOku(): Promise<SirketAyarlari> {
  let ayarlar: SirketAyarlari | null = null;
  try {
    ayarlar = await prisma.sirketAyarlari.findUnique({
      where: { id: "default" },
      select: { ...ALANLAR, whatsapp: true, ...KURUMSAL_ALANLAR },
    });
  } catch (hata) {
    // Kurumsal site sütunları (prisma/manuel/2026-12-06_kurumsal_site_ayarlari.sql) henüz
    // eklenmediyse site çökmesin: önceki alanlarla devam et (varsayılan marka notu / hesaplar görünür).
    console.warn("[sirket] ayarlar tam okunamadı, önceki alanlarla devam:", hata instanceof Error ? hata.message : hata);
    try {
      const onceki = await prisma.sirketAyarlari.findUnique({
        where: { id: "default" },
        select: { ...ALANLAR, whatsapp: true },
      });
      ayarlar = onceki ? { ...onceki, ...KURUMSAL_BOS } : null;
    } catch {
      // Veritabanına "whatsapp" sütunu da yoksa en eski alanlarla devam et.
      const eski = await prisma.sirketAyarlari.findUnique({ where: { id: "default" }, select: ALANLAR });
      ayarlar = eski ? { ...eski, whatsapp: null, ...KURUMSAL_BOS } : null;
    }
  }

  // Veritabanı henüz boşsa varsayılan dön
  return ayarlar ?? VARSAYILAN;
}

// Şirket bilgileri her sayfada (alt bilgi, iletişim, teklif) kullanılır. Her ziyarette
// veritabanına gitmemek için 1 saatliğine önbellekte tutulur; panelde şirket bilgileri
// kaydedilince önbellek hemen yenilenir (revalidateTag("sirket-ayarlari")).
export const SIRKET_ETIKETI = "sirket-ayarlari";

export const getSirketAyarlari = unstable_cache(veritabanindanOku, ["sirket-ayarlari-v2"], {
  tags: [SIRKET_ETIKETI],
  revalidate: 3600,
});
