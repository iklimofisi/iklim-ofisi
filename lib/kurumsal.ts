// KURUMSAL SİTE BİLGİLERİ (marka notu, sosyal medya, Hakkımızda metinleri)
// Değerler panelden girilir: Panel → Ayarlar → Kurumsal site (SirketAyarlari tablosu).
// Bu dosya yalnızca varsayılanları ve okuma yardımcılarını tutar (veritabanına gitmez).
//
// Kural: veritabanında NULL = hiç kaydedilmedi → aşağıdaki varsayılan kullanılır.
//        "" (boş) = panelden bilerek silindi → hiçbir yerde gösterilmez.

export type Dil3 = "tr" | "en" | "de";

// Sitenin en altında (her sayfada) küçük yazıyla görünen marka notu
export const VARSAYILAN_MARKA_NOTU: Record<Dil3, string> = {
  tr: "İklim Ofisi, bir Metatron Mekanik markasıdır.",
  en: "İklim Ofisi is a brand of Metatron Mekanik.",
  de: "İklim Ofisi ist eine Marke von Metatron Mekanik.",
};

// Panelde hesap girilmemişse (NULL) kullanılan sosyal medya adresleri
export const VARSAYILAN_SOSYAL = {
  instagram: "https://www.instagram.com/iklimofisi/",
  linkedin: "https://www.linkedin.com/company/i%CC%87klim-ofisi-mekanik-m%C3%BChendislik/",
  facebook: "",
  youtube: "",
} as const;

export type KurumsalAlanlar = {
  markaNotu?: string | null;
  markaNotuEn?: string | null;
  markaNotuDe?: string | null;
  markaNotuBelgede?: boolean | null;
  instagram?: string | null;
  linkedin?: string | null;
  facebook?: string | null;
  youtube?: string | null;
  hakkimizda?: string | null;
};

function degerVeyaVarsayilan(deger: string | null | undefined, varsayilan: string): string {
  if (deger === null || deger === undefined) return varsayilan;
  return deger.trim();
}

// Sitedeki marka notu (dile göre). Boşsa "" döner → gösterilmez.
export function markaNotuAl(s: KurumsalAlanlar | null | undefined, dil: Dil3 = "tr"): string {
  const ham = dil === "en" ? s?.markaNotuEn : dil === "de" ? s?.markaNotuDe : s?.markaNotu;
  return degerVeyaVarsayilan(ham, VARSAYILAN_MARKA_NOTU[dil]);
}

// Teklif / sözleşme / fiyat listesi belgelerinde gösterilecek not.
// Panelde "belgelerde de göster" işaretli değilse "" döner (varsayılan: gösterilmez).
export function belgeMarkaNotu(s: KurumsalAlanlar | null | undefined): string {
  if (!s?.markaNotuBelgede) return "";
  return markaNotuAl(s, "tr");
}

export type SosyalHesap = { ad: "Instagram" | "LinkedIn" | "Facebook" | "YouTube"; url: string };

// Sitede (alt bilgi) ve Google bilgisinde (sameAs) kullanılan sosyal medya hesapları
export function sosyalMedyaAl(s: KurumsalAlanlar | null | undefined): SosyalHesap[] {
  const liste: SosyalHesap[] = [
    { ad: "Instagram", url: degerVeyaVarsayilan(s?.instagram, VARSAYILAN_SOSYAL.instagram) },
    { ad: "LinkedIn", url: degerVeyaVarsayilan(s?.linkedin, VARSAYILAN_SOSYAL.linkedin) },
    { ad: "Facebook", url: degerVeyaVarsayilan(s?.facebook, VARSAYILAN_SOSYAL.facebook) },
    { ad: "YouTube", url: degerVeyaVarsayilan(s?.youtube, VARSAYILAN_SOSYAL.youtube) },
  ];
  return liste.filter((h) => /^https?:\/\//i.test(h.url));
}

// HAKKIMIZDA (Türkçe sayfa) — paneldeki metinler. Boş alan = sitedeki hazır metin.
export type HakkimizdaOrtak = { ad: string; unvan: string; rol: string; rozet: string; metin: string };
export type HakkimizdaAyar = { giris: string; ortaklar: [HakkimizdaOrtak, HakkimizdaOrtak] };

const BOS_ORTAK: HakkimizdaOrtak = { ad: "", unvan: "", rol: "", rozet: "", metin: "" };

function metinAl(v: unknown, sinir: number): string {
  return typeof v === "string" ? v.trim().slice(0, sinir) : "";
}

export function hakkimizdaAl(s: KurumsalAlanlar | null | undefined): HakkimizdaAyar {
  let ham: Record<string, unknown> = {};
  try {
    const p = s?.hakkimizda ? JSON.parse(s.hakkimizda) : null;
    if (p && typeof p === "object") ham = p as Record<string, unknown>;
  } catch {
    ham = {};
  }
  const ortakHam = Array.isArray(ham.ortaklar) ? ham.ortaklar : [];
  const ortak = (i: number): HakkimizdaOrtak => {
    const o = (ortakHam[i] && typeof ortakHam[i] === "object" ? ortakHam[i] : {}) as Record<string, unknown>;
    return {
      ...BOS_ORTAK,
      ad: metinAl(o.ad, 120),
      unvan: metinAl(o.unvan, 120),
      rol: metinAl(o.rol, 120),
      rozet: metinAl(o.rozet, 60),
      metin: metinAl(o.metin, 2000),
    };
  };
  return { giris: metinAl(ham.giris, 3000), ortaklar: [ortak(0), ortak(1)] };
}
