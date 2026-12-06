"use client";

import { useState } from "react";
import Image from "next/image";

// Referanslar sayfasındaki sektör süzgeci + proje kartları (metinler sayfadan dile göre gelir)
export type ReferansKarti = {
  no: number;
  ad: string;
  sektor: string;
  sektorAdi: string;
  bolge: string;
  sistem: string;
  ek: string | null;
  unite: string | null;
  foto: string | null;
};

export default function ReferansListesi({
  kartlar,
  sektorler,
  tumu,
}: {
  kartlar: ReferansKarti[];
  sektorler: { kod: string; ad: string; sayi: number }[];
  tumu: string;
}) {
  const [secili, setSecili] = useState<string | null>(null);
  const gorunen = secili ? kartlar.filter((k) => k.sektor === secili) : kartlar;
  const dugme = (aktif: boolean) =>
    `px-4 py-2 rounded-full text-xs font-semibold border transition-colors ${
      aktif ? "bg-teal-700 border-teal-700 text-white" : "bg-white border-slate-200 text-slate-600 hover:border-teal-600 hover:text-teal-800"
    }`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap justify-center gap-2" role="group">
        <button type="button" onClick={() => setSecili(null)} className={dugme(secili === null)} aria-pressed={secili === null}>
          {tumu} <span className="opacity-60">({kartlar.length})</span>
        </button>
        {sektorler.map((s) => (
          <button key={s.kod} type="button" onClick={() => setSecili(s.kod)} className={dugme(secili === s.kod)} aria-pressed={secili === s.kod}>
            {s.ad} <span className="opacity-60">({s.sayi})</span>
          </button>
        ))}
      </div>

      <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {gorunen.map((k) => (
          <li key={k.no} className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex flex-col">
            <div className="relative aspect-[4/3] bg-slate-100">
              {k.foto ? (
                <Image src={k.foto} alt={k.ad} fill sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw" className="object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center bg-[#183A32]">
                  <svg width="64" height="58" viewBox="10 6 84 76" aria-hidden="true">
                    <circle cx="20" cy="17" r="6.5" fill="#D98A4E" />
                    <path d="M20 32V58A16 16 0 0 0 36 74H64A22 22 0 1 0 43.3 59.5" fill="none" stroke="#FFFFFF" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
              )}
              <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-white/90 text-[11px] font-semibold text-teal-800">{k.sektorAdi}</span>
            </div>
            <div className="p-5 flex flex-col gap-2 flex-1">
              <h2 className="font-bold text-slate-900 leading-snug">{k.ad}</h2>
              <p className="text-xs text-slate-500">📍 {k.bolge}</p>
              <p className="text-sm text-slate-700 leading-relaxed">{k.sistem}</p>
              {k.ek && <p className="text-xs text-slate-500">+ {k.ek}</p>}
              {k.unite && (
                <p className="mt-auto pt-3 border-t border-slate-100 text-sm font-bold text-teal-800">{k.unite}</p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
