import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import ReferansListesi, { type ReferansKarti } from "@/components/ReferansListesi";
import { dilAlternatifleri, yol, type Dil } from "@/lib/dil";
import { dilAl } from "@/lib/dil-sunucu";
import { REFERANSLAR, SEKTOR_ADI, SISTEM_ADI, EK_ADI, TOPLAM_UNITE, uniteYazisi, type Sektor } from "@/lib/referanslar";

// REFERANSLAR METİNLERİ (Türkçe / English / Deutsch)
const tr = {
  metaBaslik: "Referans Projeler",
  metaAciklama:
    "İklim Ofisi'nin VRF klima, havalandırma ve mekanik tesisat referansları: Emlak Konut projeleri, Bakırköy Belediyesi, oteller, fabrikalar, restoranlar ve villalar.",
  rozet: "SAHA TECRÜBEMİZ",
  h1: "Referans Projelerimiz",
  giris:
    "Konut, kamu, otel, sanayi ve ticari yapılarda VRF klima, havalandırma ve mekanik tesisat uygulamaları.",
  ortaklik: "İklim Ofisi – Metatron Çözüm Ortaklığı ile hayata geçirilen projeler.",
  proje: "referans proje",
  unite: "VRF iç ünite",
  sektor: "farklı sektör",
  tumu: "Tümü",
  katalog: "Referans sunumunu indir (PDF)",
  sonBaslik: "Projeniz için keşif planlayalım",
  sonMetin: "Projenizi yerinde inceleyip kapasite hesabı, sistem seçimi ve teklifle dönüyoruz.",
  dugme: "Bize Ulaşın →",
};

type Metin = typeof tr;

const en: Metin = {
  metaBaslik: "Reference Projects",
  metaAciklama:
    "İklim Ofisi VRF air conditioning, ventilation and mechanical installation references: residential developments, public buildings, hotels, factories, restaurants and villas.",
  rozet: "OUR FIELD EXPERIENCE",
  h1: "Our Reference Projects",
  giris:
    "VRF air conditioning, ventilation and mechanical installation projects in residential, public, hotel, industrial and commercial buildings.",
  ortaklik: "Projects delivered through the İklim Ofisi – Metatron solution partnership.",
  proje: "reference projects",
  unite: "VRF indoor units",
  sektor: "sectors",
  tumu: "All",
  katalog: "Download the reference presentation (PDF)",
  sonBaslik: "Let's plan a site survey for your project",
  sonMetin: "We inspect your project on site and come back with a load calculation, system selection and quotation.",
  dugme: "Contact Us →",
};

const de: Metin = {
  metaBaslik: "Referenzprojekte",
  metaAciklama:
    "Referenzen von İklim Ofisi für VRF-Klimatisierung, Lüftung und Haustechnik: Wohnanlagen, öffentliche Gebäude, Hotels, Fabriken, Restaurants und Villen.",
  rozet: "UNSERE PRAXISERFAHRUNG",
  h1: "Unsere Referenzprojekte",
  giris:
    "VRF-Klimatisierung, Lüftung und Haustechnik in Wohn-, öffentlichen, Hotel-, Industrie- und Gewerbebauten.",
  ortaklik: "Projekte aus der Lösungspartnerschaft İklim Ofisi – Metatron.",
  proje: "Referenzprojekte",
  unite: "VRF-Innengeräte",
  sektor: "Branchen",
  tumu: "Alle",
  katalog: "Referenzpräsentation herunterladen (PDF)",
  sonBaslik: "Planen wir eine Begehung für Ihr Projekt",
  sonMetin: "Wir prüfen Ihr Projekt vor Ort und melden uns mit Lastberechnung, Systemauswahl und Angebot.",
  dugme: "Kontakt aufnehmen →",
};

const METIN: Record<Dil, Metin> = { tr, en, de };
const SIRA: Sektor[] = ["KONUT", "KAMU", "OTEL", "SANAYI", "TICARI", "RESTORAN", "LOJISTIK"];

export function generateMetadata(): Metadata {
  const dil = dilAl();
  const t = METIN[dil];
  return {
    title: t.metaBaslik,
    description: t.metaAciklama,
    alternates: dilAlternatifleri(dil, "/referanslar"),
  };
}

export default function ReferanslarPage() {
  const dil = dilAl();
  const t = METIN[dil];
  const sayi = (n: number) => n.toLocaleString(dil === "en" ? "en-US" : dil === "de" ? "de-DE" : "tr-TR");

  const kartlar: ReferansKarti[] = REFERANSLAR.map((r) => ({
    no: r.no,
    ad: r.ad,
    sektor: r.sektor,
    sektorAdi: SEKTOR_ADI[r.sektor][dil],
    bolge: r.bolge,
    sistem: SISTEM_ADI[r.sistem][dil],
    ek: r.ek ? EK_ADI[r.ek][dil] : null,
    unite: r.unite ? uniteYazisi(r.unite, dil) : null,
    foto: r.foto,
  }));
  const sektorler = SIRA.map((s) => ({ kod: s, ad: SEKTOR_ADI[s][dil], sayi: REFERANSLAR.filter((r) => r.sektor === s).length })).filter((s) => s.sayi > 0);
  // 2.011 → "2.000+" (yuvarlanmış alt sınır)
  const uniteOzet = `${sayi(Math.floor(TOPLAM_UNITE / 100) * 100)}+`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased selection:bg-teal-700 selection:text-white">
      <Header />

      <main className="py-16 md:py-24">
        <div className="max-w-6xl mx-auto px-6 space-y-12">
          <div className="text-center space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold tracking-wider uppercase">
              <span className="w-2 h-2 rounded-full bg-teal-600" />
              {t.rozet}
            </div>
            <h1 className="text-3xl sm:text-4xl font-bold text-slate-900 tracking-tight">{t.h1}</h1>
            <p className="text-sm text-slate-600 max-w-2xl mx-auto leading-relaxed">{t.giris}</p>
            <p className="text-xs font-semibold tracking-wide text-teal-800">{t.ortaklik}</p>
          </div>

          <dl className="grid grid-cols-3 gap-4 max-w-3xl mx-auto text-center">
            {[
              [sayi(REFERANSLAR.length), t.proje],
              [uniteOzet, t.unite],
              [sayi(sektorler.length), t.sektor],
            ].map(([d, e]) => (
              <div key={e} className="bg-white border border-slate-200 rounded-2xl py-5 px-3 shadow-sm">
                <dd className="text-2xl sm:text-3xl font-bold text-teal-800">{d}</dd>
                <dt className="text-[11px] sm:text-xs text-slate-500 mt-1">{e}</dt>
              </div>
            ))}
          </dl>

          <ReferansListesi kartlar={kartlar} sektorler={sektorler} tumu={t.tumu} />

          <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center space-y-4 shadow-sm">
            <h2 className="font-bold text-slate-900 text-xl">{t.sonBaslik}</h2>
            <p className="text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">{t.sonMetin}</p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href={yol(dil, "/iletisim")}
                className="inline-block px-6 py-3 bg-teal-700 hover:bg-teal-800 text-white font-bold text-xs rounded-xl transition-colors"
              >
                {t.dugme}
              </Link>
              <a
                href="/kataloglar/iklim-ofisi-referans-sunumu.pdf"
                target="_blank"
                rel="noopener"
                className="inline-block px-6 py-3 bg-white border border-slate-300 hover:border-teal-600 text-slate-700 font-bold text-xs rounded-xl transition-colors"
              >
                📄 {t.katalog}
              </a>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
