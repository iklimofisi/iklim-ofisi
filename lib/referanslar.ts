// -----------------------------------------------------------------------------
// REFERANS PROJELER — /referanslar sayfası ve site haritası buradan beslenir.
// Kaynak: İklim Ofisi referans sunumu (public/kataloglar/iklim-ofisi-referans-sunumu.pdf).
// Yeni proje eklemek için listeye bir satır eklemek yeterlidir; fotoğrafı
// public/referanslar/ klasörüne (4:3, ~960x720 jpg) konur, foto yoksa null bırakılır.
// Proje adları ve semtler özel isim olduğu için her dilde aynı yazılır;
// sektör ve uygulama metinleri aşağıdaki tablolardan dile göre gelir.
// -----------------------------------------------------------------------------
import type { Dil } from "@/lib/dil";

export type Sektor = "KONUT" | "KAMU" | "OTEL" | "SANAYI" | "TICARI" | "RESTORAN" | "LOJISTIK";
export type Sistem = "VRF_HP" | "VRF_HR" | "VRF" | "REVIZYON" | "ELEKTROMEKANIK" | "MEKANIK";
export type Ek = "SPLIT_350" | "AHU_12";

export type Referans = {
  no: number;
  ad: string;
  sektor: Sektor;
  bolge: string; // semt / ilçe (İstanbul dışındaysa il)
  sistem: Sistem;
  unite?: number; // iç ünite adedi (biliniyorsa)
  ek?: Ek;
  foto: string | null;
};

export const REFERANSLAR: Referans[] = [
  { no: 1, ad: "Emlak Konut Çınarköy Evleri", sektor: "KONUT", bolge: "Çekmeköy", sistem: "ELEKTROMEKANIK", foto: "/referanslar/emlak-konut-cinarkoy-evleri.jpg" },
  { no: 2, ad: "Emlak Konut Çınarköy Anadolu Lisesi", sektor: "KAMU", bolge: "Çekmeköy", sistem: "MEKANIK", foto: "/referanslar/emlak-konut-cinarkoy-lise.jpg" },
  { no: 3, ad: "Emlak Konut Evim Kadıköy", sektor: "KONUT", bolge: "Fikirtepe, Kadıköy", sistem: "VRF_HP", unite: 502, foto: "/referanslar/emlak-konut-evim-kadikoy.jpg" },
  { no: 4, ad: "Emlak Konut Çınarköy Satış Ofisi", sektor: "TICARI", bolge: "Çekmeköy", sistem: "VRF_HP", unite: 66, foto: "/referanslar/emlak-konut-cinarkoy-satis-ofisi.jpg" },
  { no: 5, ad: "Emlak Konut Locamahal", sektor: "KONUT", bolge: "Çekmeköy", sistem: "VRF_HR", unite: 18, ek: "SPLIT_350", foto: "/referanslar/emlak-konut-locamahal.jpg" },
  { no: 6, ad: "Emlak Konut Fuzul Avrasya Yönetim Ofisi ve Sosyal Tesisi", sektor: "KONUT", bolge: "Başakşehir", sistem: "VRF_HP", unite: 24, foto: "/referanslar/emlak-konut-fuzul-avrasya-yonetim-ofisi-ve-sosyal-tesisi.jpg" },
  { no: 7, ad: "Emlak Konut Fikirtepe Kentsel Dönüşüm Sosyal Tesisi", sektor: "KONUT", bolge: "Kadıköy", sistem: "VRF_HP", unite: 32, foto: "/referanslar/emlak-konut-fikirtepe-kentsel-donusum-sosyal-tesisi.jpg" },
  { no: 8, ad: "Bakırköy Belediyesi", sektor: "KAMU", bolge: "Bakırköy", sistem: "VRF_HR", unite: 384, ek: "AHU_12", foto: "/referanslar/bakirkoy-belediyesi.jpg" },
  { no: 9, ad: "Palazzo Kumaş Fabrikası", sektor: "SANAYI", bolge: "Ümraniye", sistem: "VRF_HP", unite: 30, foto: "/referanslar/palazzo-kumas-fabrikasi.jpg" },
  { no: 10, ad: "Maya Anatolium Towers", sektor: "KONUT", bolge: "Kartal", sistem: "VRF_HR", unite: 114, foto: "/referanslar/maya-anatolium-towers.jpg" },
  { no: 11, ad: "Arnavutköy Sheraton Otel", sektor: "OTEL", bolge: "Arnavutköy", sistem: "VRF_HR", unite: 105, foto: "/referanslar/arnavutkoy-sheraton-otel.jpg" },
  { no: 12, ad: "Kartal Adliye Savcılık Binası", sektor: "KAMU", bolge: "Kartal", sistem: "VRF_HP", unite: 84, foto: "/referanslar/kartal-adliye-savcilik-binasi.jpg" },
  { no: 13, ad: "Millet Bahçesi", sektor: "KAMU", bolge: "Kartal", sistem: "VRF_HP", unite: 42, foto: "/referanslar/millet-bahcesi.jpg" },
  { no: 14, ad: "Getir Arnavutköy Dinçer Lojistik", sektor: "LOJISTIK", bolge: "Arnavutköy", sistem: "VRF_HP", unite: 27, foto: "/referanslar/getir-arnavutkoy-dincer-loj.jpg" },
  { no: 15, ad: "Enplus", sektor: "TICARI", bolge: "Altunizade, Üsküdar", sistem: "VRF_HR", unite: 42, foto: "/referanslar/enplus.jpg" },
  { no: 16, ad: "Cibali Otel Alan Moda", sektor: "OTEL", bolge: "Fatih", sistem: "VRF_HP", unite: 8, foto: "/referanslar/cibali-otel-alan-moda.jpg" },
  { no: 17, ad: "İkbal Otel", sektor: "OTEL", bolge: "Fatih", sistem: "REVIZYON", unite: 27, foto: "/referanslar/ikbal-otel.jpg" },
  { no: 18, ad: "İrem İnşaat", sektor: "KONUT", bolge: "Kartal", sistem: "VRF_HP", unite: 38, foto: "/referanslar/irem-insaat.jpg" },
  { no: 19, ad: "McDonald's Mağazaları", sektor: "RESTORAN", bolge: "Marmara Bölgesi", sistem: "VRF_HP", unite: 56, foto: "/referanslar/mcdonalds-magazalari.jpg" },
  { no: 20, ad: "Edirne İl Kütüphanesi", sektor: "KAMU", bolge: "Edirne", sistem: "VRF_HP", unite: 145, foto: "/referanslar/edirne-il-kutuphanesi.jpg" },
  { no: 21, ad: "Kemalettin Tuğcu İlk ve Ortaokulu", sektor: "KAMU", bolge: "Beykoz", sistem: "VRF_HP", unite: 48, foto: "/referanslar/kemalettin-tugcu-ilk-ve-ortaokulu.jpg" },
  { no: 22, ad: "Sancaktepe İmam Hatip Lisesi", sektor: "KAMU", bolge: "Sancaktepe", sistem: "VRF_HP", unite: 32, foto: "/referanslar/sancaktepe-imam-hatip-lisesi.jpg" },
  { no: 23, ad: "Serkim Reçine Kimya", sektor: "SANAYI", bolge: "Tuzla", sistem: "VRF_HP", unite: 18, foto: "/referanslar/serkim-recine-kimya.jpg" },
  { no: 24, ad: "Pega", sektor: "KONUT", bolge: "Kartal", sistem: "VRF_HP", unite: 6, foto: "/referanslar/pega.jpg" },
  { no: 25, ad: "Delta Döküm", sektor: "SANAYI", bolge: "Tuzla", sistem: "VRF_HP", unite: 26, foto: "/referanslar/delta-dokum.jpg" },
  { no: 26, ad: "Tadelle", sektor: "SANAYI", bolge: "Sancaktepe", sistem: "VRF_HP", unite: 28, foto: "/referanslar/tadelle.jpg" },
  { no: 27, ad: "Özyıl Elektrik", sektor: "SANAYI", bolge: "Ferhatpaşa, Ataşehir", sistem: "VRF_HP", unite: 37, foto: "/referanslar/ozyil-elektrik.jpg" },
  { no: 28, ad: "Emlak Katılım Bankası", sektor: "TICARI", bolge: "İkitelli", sistem: "VRF_HP", unite: 12, foto: "/referanslar/emlak-katilim-bank.jpg" },
  { no: 29, ad: "Espressolab", sektor: "RESTORAN", bolge: "Kavacık, Beykoz", sistem: "VRF_HP", unite: 4, foto: "/referanslar/espressolab.jpg" },
  { no: 30, ad: "Galataport Otopark Yönetimi", sektor: "TICARI", bolge: "Karaköy", sistem: "VRF_HP", unite: 12, foto: "/referanslar/galataport-otopark-yonetimi.jpg" },
  { no: 31, ad: "Mari Grup Ofis", sektor: "TICARI", bolge: "Kağıthane", sistem: "VRF_HP", unite: 18, foto: "/referanslar/mari-grup-ofis.jpg" },
  { no: 32, ad: "Next Big Food", sektor: "RESTORAN", bolge: "Nişantaşı", sistem: "VRF_HP", unite: 4, foto: "/referanslar/next-big-food.jpg" },
  { no: 33, ad: "Skalion Otel & Spa", sektor: "OTEL", bolge: "Fatih", sistem: "REVIZYON", foto: "/referanslar/skalion-otel-spa.jpg" },
  { no: 34, ad: "ODS Lojistik", sektor: "LOJISTIK", bolge: "Kadıköy", sistem: "VRF_HP", unite: 14, foto: "/referanslar/ods-lojistik.jpg" },
  { no: 35, ad: "Starbucks", sektor: "RESTORAN", bolge: "Başakşehir", sistem: "VRF_HP", unite: 8, foto: "/referanslar/starbucks.jpg" },
  { no: 36, ad: "Kasaba Evleri", sektor: "KONUT", bolge: "Ömerli", sistem: "VRF", foto: "/referanslar/kasaba-evleri.jpg" },
  { no: 37, ad: "Tunç Balık Caddebostan", sektor: "RESTORAN", bolge: "Caddebostan, Kadıköy", sistem: "VRF", foto: "/referanslar/tunc-balik-caddebostan.jpg" },
  { no: 38, ad: "Bahar Villaları", sektor: "KONUT", bolge: "Pendik", sistem: "VRF", foto: "/referanslar/bahar-villalari.jpg" },
  { no: 39, ad: "Sandos", sektor: "OTEL", bolge: "Pendik", sistem: "VRF", foto: null },
  { no: 40, ad: "Dragos Namık Bey Villa", sektor: "KONUT", bolge: "Kartal", sistem: "VRF", foto: "/referanslar/dragos-namik-bey-villa.jpg" },
  { no: 41, ad: "Uskumruköy 251", sektor: "KONUT", bolge: "Sarıyer", sistem: "VRF", foto: "/referanslar/uskumrukoy-251.jpg" },
  { no: 42, ad: "İrem İnşaat Caddebostan Diş Kliniği", sektor: "TICARI", bolge: "Caddebostan, Kadıköy", sistem: "VRF", foto: null },
  { no: 43, ad: "İslamoğlu Şile Villa", sektor: "KONUT", bolge: "Şile", sistem: "VRF", foto: "/referanslar/islamoglu-sile-villa.jpg" },
  { no: 44, ad: "Amirasad Hehayati Villa", sektor: "KONUT", bolge: "Uskumruköy, Sarıyer", sistem: "VRF", foto: "/referanslar/amirasad-hehayati-villa.jpg" },
  { no: 45, ad: "Beykoz Konakları C279", sektor: "KONUT", bolge: "Beykoz", sistem: "VRF", foto: "/referanslar/beykoz-konaklari-c279.jpg" },
  { no: 46, ad: "Düşler Vadisi Villaları", sektor: "KONUT", bolge: "Riva, Beykoz", sistem: "VRF", foto: "/referanslar/dusler-vadisi-villalar.jpg" },
  { no: 47, ad: "Crowne Plaza", sektor: "OTEL", bolge: "Harbiye", sistem: "VRF", foto: "/referanslar/crowne-plaza.jpg" },
];

export const SEKTOR_ADI: Record<Sektor, Record<Dil, string>> = {
  KONUT: { tr: "Konut & Villa", en: "Residential & Villas", de: "Wohnbau & Villen" },
  KAMU: { tr: "Kamu & Eğitim", en: "Public & Education", de: "Öffentlich & Bildung" },
  OTEL: { tr: "Otel & Turizm", en: "Hotels & Tourism", de: "Hotels & Tourismus" },
  SANAYI: { tr: "Sanayi & Üretim", en: "Industry & Manufacturing", de: "Industrie & Produktion" },
  TICARI: { tr: "Ofis & Ticari", en: "Offices & Commercial", de: "Büro & Gewerbe" },
  RESTORAN: { tr: "Restoran & Kafe", en: "Restaurants & Cafés", de: "Restaurants & Cafés" },
  LOJISTIK: { tr: "Lojistik", en: "Logistics", de: "Logistik" },
};

export const SISTEM_ADI: Record<Sistem, Record<Dil, string>> = {
  VRF_HP: { tr: "Heat Pump VRF klima sistemi", en: "Heat pump VRF system", de: "VRF-Wärmepumpensystem" },
  VRF_HR: { tr: "Heat Recovery (3 borulu) VRF sistemi", en: "Heat recovery (3-pipe) VRF system", de: "VRF-System mit Wärmerückgewinnung (3-Leiter)" },
  VRF: { tr: "VRF klima sistemi", en: "VRF air conditioning system", de: "VRF-Klimasystem" },
  REVIZYON: { tr: "Dış ünite ve mevcut tesisat revizyonu", en: "Outdoor unit replacement and system retrofit", de: "Außengerätetausch und Anlagensanierung" },
  ELEKTROMEKANIK: {
    tr: "Elektromekanik: otomasyon, elektrik, GES, mekanik, havalandırma, klima",
    en: "Electromechanical: automation, electrical, solar PV, mechanical, ventilation, A/C",
    de: "Elektromechanik: Automation, Elektro, PV, Haustechnik, Lüftung, Klima",
  },
  MEKANIK: { tr: "Mekanik tesisat, havalandırma ve klima", en: "Mechanical installation, ventilation and A/C", de: "Haustechnik, Lüftung und Klima" },
};

export const EK_ADI: Record<Ek, Record<Dil, string>> = {
  SPLIT_350: { tr: "350 daire split klima altyapısı", en: "Split A/C infrastructure for 350 apartments", de: "Split-Klima-Infrastruktur für 350 Wohnungen" },
  AHU_12: { tr: "12 adet klima santrali", en: "12 air handling units", de: "12 Lüftungsgeräte (RLT)" },
};

export const uniteYazisi = (n: number, dil: Dil) =>
  dil === "en" ? `${n.toLocaleString("en-US")} indoor units` : dil === "de" ? `${n.toLocaleString("de-DE")} Innengeräte` : `${n.toLocaleString("tr-TR")} iç ünite`;

// Sayfadaki özet: proje sayısı ve adedi bilinen iç ünitelerin toplamı
export const TOPLAM_UNITE = REFERANSLAR.reduce((a, r) => a + (r.unite ?? 0), 0);
