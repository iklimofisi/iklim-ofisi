import type { Metadata } from "next";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import Link from "next/link";
import { getSirketAyarlari } from "@/lib/sirket";
import { hakkimizdaAl } from "@/lib/kurumsal";
import { HAKKIMIZDA_METIN } from "@/lib/hakkimizda-metin";
import { dilAlternatifleri, yol } from "@/lib/dil";
import { dilAl } from "@/lib/dil-sunucu";

export const dynamic = "force-dynamic";

const METIN = HAKKIMIZDA_METIN;

export function generateMetadata(): Metadata {
  const dil = dilAl();
  const t = METIN[dil];
  return {
    title: t.metaBaslik,
    description: t.metaAciklama,
    alternates: dilAlternatifleri(dil, "/hakkimizda"),
  };
}

export default async function HakkimizdaPage() {
  const sirket = await getSirketAyarlari();
  const dil = dilAl();
  const t = METIN[dil];
  // Panel → Ayarlar → Kurumsal site: Türkçe metinler oradan değiştirilir (boş alan = hazır metin).
  // Ortak adları tüm dillerde görünür.
  const ayar = hakkimizdaAl(sirket);
  const giris = dil === "tr" && ayar.giris ? ayar.giris : `${sirket.unvan}${t.giris}`;
  const ortaklar = t.ortaklar.map((o, i) => {
    const p = ayar.ortaklar[i];
    if (!p) return { ...o, ad: "" };
    const tr = dil === "tr";
    return {
      ad: p.ad,
      unvan: (tr && p.unvan) || o.unvan,
      rol: (tr && p.rol) || o.rol,
      rozet: (tr && p.rozet) || o.rozet,
      metin: (tr && p.metin) || o.metin,
    };
  });

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-sans antialiased selection:bg-teal-700 selection:text-white">
      {/* HEADER */}
      <Header />

      <main className="py-12 md:py-20">
        <div className="max-w-7xl mx-auto px-6 space-y-16">

          {/* 1. HERO BÖLÜMÜ */}
          <div className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-xs font-semibold tracking-wider uppercase">
              <span className="w-2 h-2 rounded-full bg-teal-600" />
              {t.rozet}
            </div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 leading-[1.15]">
              {t.h1a}<br />
              <span className="text-teal-700 underline decoration-teal-300/80 decoration-4 underline-offset-8">
                {t.h1b}
              </span>
            </h1>
            <p className="text-base text-slate-600 leading-relaxed pt-2 whitespace-pre-line">
              {giris}
            </p>
          </div>

          {/* 2. KURUCU ORTAKLAR / YÖNETİM MİMARİSİ */}
          <div className="bg-white border border-slate-200/90 rounded-2xl p-8 sm:p-12 shadow-sm space-y-8">
            <div className="border-b border-slate-100 pb-6">
              <p className="text-xs font-bold tracking-widest text-teal-700 uppercase mb-1">{t.yEtiket}</p>
              <h2 className="text-2xl font-bold text-slate-900">{t.yBaslik}</h2>
              <p className="text-xs text-slate-500 mt-1">{t.yAlt}</p>
            </div>

            <div className="grid md:grid-cols-2 gap-8">
              {ortaklar.map((o, i) => (
                <div key={i} className="bg-slate-50/80 border border-slate-200/80 p-6 rounded-xl space-y-3">
                  <div className="flex justify-between items-start gap-3">
                    <div>
                      {o.ad && <p className="font-bold text-slate-900 text-lg leading-tight">{o.ad}</p>}
                      <h3 className={o.ad ? "font-semibold text-slate-700 text-sm" : "font-bold text-slate-900 text-lg"}>{o.unvan}</h3>
                      <p className="text-xs font-semibold text-teal-700">{o.rol}</p>
                    </div>
                    <span className="text-xs font-bold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-md font-mono">
                      {o.rozet}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed pt-1 whitespace-pre-line">
                    {o.metin}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 3. FİLOZOFİ VE İLKELERİMİZ */}
          <div className="space-y-8">
            <div>
              <p className="text-xs font-bold tracking-widest text-teal-700 uppercase mb-1">{t.iEtiket}</p>
              <h2 className="text-2xl font-bold text-slate-900">{t.iBaslik}</h2>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {t.ilkeler.map(([no, baslik, metin]) => (
                <div key={no} className="bg-white border border-slate-200 p-6 rounded-xl space-y-3">
                  <span className="text-xs font-bold text-teal-700 font-mono bg-teal-50 px-2.5 py-1 rounded">{no}</span>
                  <h4 className="font-bold text-slate-900 text-sm">{baslik}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {metin}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* 4. ÇAĞRI BANNERI */}
          <div className="bg-slate-900 text-white rounded-2xl p-8 sm:p-10 flex flex-col sm:flex-row items-center justify-between gap-6 shadow-xl">
            <div className="space-y-2 text-center sm:text-left">
              <h3 className="text-xl sm:text-2xl font-bold">{t.cBaslik}</h3>
              <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
                {t.cMetin}
              </p>
            </div>
            <Link
              href={yol(dil, "/iletisim")}
              className="shrink-0 px-7 py-3.5 bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs sm:text-sm rounded-lg transition-colors shadow-md"
            >
              {t.cDugme}
            </Link>
          </div>

        </div>
      </main>

      {/* FOOTER */}
      <Footer />
    </div>
  );
}
