import { getSirketAyarlari } from "@/lib/sirket";
import Link from "next/link";
import IletisimButonlari from "@/components/IletisimButonlari";
import { IsletmeYapisalVerisi } from "@/components/YapisalVeri";
import { markaNotuAl, sosyalMedyaAl } from "@/lib/kurumsal";
import { yol } from "@/lib/dil";
import { dilAl } from "@/lib/dil-sunucu";
import { SITE_METNI } from "@/lib/site-metin";

export default async function Footer() {
  const sirket = await getSirketAyarlari();
  const dil = dilAl();
  const t = SITE_METNI[dil].alt;
  // Türkçede paneldeki slogan; diğer dillerde çevirisi
  const slogan = dil === "tr" ? sirket.slogan : sirket.slogan && t.slogan;
  // Panel → Ayarlar → Kurumsal site
  const markaNotu = markaNotuAl(sirket, dil);
  const sosyal = sosyalMedyaAl(sirket);

  return (
    <footer className="bg-slate-950 text-white pt-12 pb-24 sm:pb-12 border-t border-slate-900">
      <div className="max-w-7xl mx-auto px-6 grid md:grid-cols-3 gap-8">
        <div>
          <h3 className="font-bold text-base mb-1 text-white">{sirket.unvan}</h3>
          {slogan && <p className="text-slate-400 text-xs">{slogan}</p>}
        </div>

        <div>
          <h4 className="font-bold text-xs uppercase tracking-wider mb-3 text-teal-400">{t.ofis}</h4>
          {sirket.adres && (
            <p className="text-slate-300 text-xs mb-1">
              📍 {sirket.adres}
            </p>
          )}
          {sirket.telefon && <p className="text-slate-400 text-xs">{t.tel}: {sirket.telefon}</p>}
          {sirket.email && <p className="text-slate-400 text-xs">{t.eposta}: {sirket.email}</p>}

          {sosyal.length > 0 && (
            <>
              <h4 className="font-bold text-xs uppercase tracking-wider mt-6 mb-3 text-teal-400">{t.sosyal}</h4>
              <div className="flex flex-wrap gap-2">
                {sosyal.map((s) => (
                  <a
                    key={s.ad}
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={s.ad}
                    title={s.ad}
                    className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 hover:border-teal-500 hover:text-white transition-colors"
                  >
                    <SosyalSimge ad={s.ad} />
                    {s.ad}
                  </a>
                ))}
              </div>
            </>
          )}
        </div>

        <div>
          <h4 className="font-bold text-xs uppercase tracking-wider mb-3 text-teal-400">{t.kurumsal}</h4>
          <div className="flex flex-col space-y-2 text-xs text-slate-400 font-medium">
            {t.linkler.map((l) => (
              <Link key={l.href} href={yol(dil, l.href)} className="hover:text-white transition-colors">
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className={`max-w-7xl mx-auto px-6 mt-10 pt-6 border-t border-slate-900 flex flex-col sm:flex-row gap-2 text-[11px] text-slate-500 ${markaNotu ? "sm:justify-between" : "sm:justify-end"}`}>
        {markaNotu && <p>{markaNotu}</p>}
        <Link href={yol(dil, "/kvkk")} className="hover:text-white transition-colors">
          {t.kvkk}
        </Link>
      </div>

      <IletisimButonlari telefon={sirket.telefon} whatsapp={sirket.whatsapp} dil={dil} />
      <IsletmeYapisalVerisi sirket={sirket} dil={dil} sosyal={sosyal.map((h) => h.url)} />
    </footer>
  );
}

function SosyalSimge({ ad }: { ad: string }) {
  if (ad === "Instagram") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (ad === "LinkedIn") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
      </svg>
    );
  }
  if (ad === "Facebook") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07" />
      </svg>
    );
  }
  if (ad === "YouTube") {
    return (
      <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
        <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31.4 31.4 0 0 0 0 12a31.4 31.4 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31.4 31.4 0 0 0 24 12a31.4 31.4 0 0 0-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
      </svg>
    );
  }
  return null;
}