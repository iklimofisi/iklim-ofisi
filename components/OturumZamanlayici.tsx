"use client";

import { useEffect, useRef, useState } from "react";

// -----------------------------------------------------------------------------
// BOŞTA KALINCA ÇIKIŞ: panelde bostaDakika boyunca fare / klavye / dokunma / kaydırma
// olmazsa oturum kapatılır ve giriş sayfasına gidilir. Son 2 dakikada uyarı çıkar
// ("Devam et" ya da herhangi bir hareket süreyi yeniler). Panel birden fazla sekmede
// açıksa son hareket sekmeler arasında paylaşılır: bir sekmede çalışan kullanıcının
// diğer sekmesi çıkış yapmaz. Kullanıcı çalıştıkça oturum sunucuda da uzatılır.
// Bilgisayar uykudan uyanınca süre dolmuşsa hemen çıkış yapılır.
// -----------------------------------------------------------------------------
const UYARI_MS = 2 * 60 * 1000;
const UZATMA_ARALIGI_MS = 4 * 60 * 1000;
const KONTROL_MS = 10 * 1000;
const ANAHTAR = "panel-son-hareket";
const GIRIS = "/panel/giris?sure=1";

const ortakOku = () => {
  try {
    return Number(localStorage.getItem(ANAHTAR)) || 0;
  } catch {
    return 0;
  }
};
const ortakYaz = (n: number) => {
  try {
    localStorage.setItem(ANAHTAR, String(n));
  } catch {
    /* tarayıcı deposu yoksa yalnız bu sekme sayılır */
  }
};

export default function OturumZamanlayici({ bostaDakika }: { bostaDakika: number }) {
  const bostaMs = bostaDakika * 60 * 1000;
  const sonHareket = useRef(Date.now());
  const sonUzatma = useRef(Date.now());
  const cikildi = useRef(false);
  const [kalanSn, setKalanSn] = useState<number | null>(null);

  useEffect(() => {
    sonHareket.current = Math.max(Date.now(), ortakOku());
    ortakYaz(sonHareket.current);

    const cikis = () => {
      if (cikildi.current) return;
      cikildi.current = true;
      fetch("/api/oturum/cikis", { method: "POST", keepalive: true })
        .catch(() => undefined)
        .finally(() => window.location.replace(GIRIS));
    };

    const uzat = () => {
      sonUzatma.current = Date.now();
      fetch("/api/oturum/canli", { method: "POST", cache: "no-store" })
        .then((r) => {
          if (r.status === 401) cikis();
        })
        .catch(() => undefined); // bağlantı yoksa bir sonraki denemede
    };

    const kontrol = () => {
      if (cikildi.current) return;
      const simdi = Date.now();
      sonHareket.current = Math.max(sonHareket.current, ortakOku());
      const bos = simdi - sonHareket.current;
      if (bos >= bostaMs) return cikis();
      setKalanSn(bos >= bostaMs - UYARI_MS ? Math.ceil((bostaMs - bos) / 1000) : null);
      // Son uzatmadan sonra hareket olduysa ve aralık dolduysa sunucudaki süre de yenilenir
      if (sonHareket.current > sonUzatma.current && simdi - sonUzatma.current >= UZATMA_ARALIGI_MS) uzat();
    };

    const hareket = () => {
      const simdi = Date.now();
      if (simdi - sonHareket.current < 1000) return;
      sonHareket.current = simdi;
      ortakYaz(simdi);
      setKalanSn((k) => (k === null ? k : null));
    };

    const olaylar = ["mousemove", "mousedown", "keydown", "wheel", "touchstart", "scroll"] as const;
    for (const o of olaylar) window.addEventListener(o, hareket, { passive: true, capture: true });
    const gorunur = () => {
      if (document.visibilityState === "visible") kontrol();
    };
    document.addEventListener("visibilitychange", gorunur);
    const zaman = window.setInterval(kontrol, KONTROL_MS);
    return () => {
      for (const o of olaylar) window.removeEventListener(o, hareket, { capture: true });
      document.removeEventListener("visibilitychange", gorunur);
      window.clearInterval(zaman);
    };
  }, [bostaMs]);

  // Uyarı açıkken geri sayım saniye saniye
  useEffect(() => {
    if (kalanSn === null) return;
    const t = window.setTimeout(() => setKalanSn((k) => (k === null ? k : Math.max(0, k - 1))), 1000);
    return () => window.clearTimeout(t);
  }, [kalanSn]);

  if (kalanSn === null) return null;
  const dk = Math.floor(kalanSn / 60);
  const sn = String(kalanSn % 60).padStart(2, "0");
  return (
    <div role="alertdialog" aria-live="assertive" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/30 px-4 print:hidden">
      <div className="bg-yuzey border border-hat rounded-lg shadow-lg p-6 max-w-sm w-full space-y-3 text-center">
        <p className="font-display font-medium text-metin">Oturumunuz kapanmak üzere</p>
        <p className="text-sm text-metin/70">
          {bostaDakika} dakikadır işlem yapılmadı. Güvenlik için{" "}
          <strong className="text-metin tabular-nums">
            {dk}:{sn}
          </strong>{" "}
          sonra çıkış yapılacak. Kaydetmediğiniz bir şey varsa şimdi kaydedin.
        </p>
        <button
          type="button"
          onClick={() => {
            sonHareket.current = Date.now();
            ortakYaz(sonHareket.current);
            setKalanSn(null);
          }}
          className="focus-ring bg-soguk text-white px-5 py-2 rounded-md text-sm font-medium hover:bg-soguk-dim"
        >
          Devam et
        </button>
      </div>
    </div>
  );
}
