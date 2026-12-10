"use client";

import { useMemo, useState } from "react";
import { tclTeklifPdfOku, tclSatinalmaKaydet } from "@/lib/tcl-teklif-actions";
import KaydetButonu from "@/components/KaydetButonu";
import type { TclSonuc } from "@/lib/tcl-teklif-ayikla";
import { pdfGoruntudenOku } from "@/lib/tarayici-ocr";

// -----------------------------------------------------------------------------
// TCL / VIESSMANN / BOSCH (NETİSA ve BOSCH MERKEZ) / MITSUBISHI HEAVY (FORM MHI) / SAMSUNG (ASYA İKLİMLENDİRME) TEKLİF PDF'İ YÜKLE
// → satınalma teklifi (biçim kendiliğinden tanınır; Viessmann ve Form MHI tekliflerindeki fiyatlar zaten net alıştır;
// Asya tekliflerinde "Toplam İskonto" varsa oranı alış iskontosu olarak kendiliğinden yazılır)
// Yazı katmanı olmayan PDF (ör. "Microsoft Print to PDF" ile basılmış Netisa teklifi)
// tarayıcıda görüntüden okunur (OCR); okunan metin kaydederken de gönderilir.
// PDF seçilince okunur ve önizlenir (ürün grupları, adet, birim fiyat, Net Tutar
// kontrolü). PDF'teki fiyatlar liste fiyatıdır; firmanın verdiği alış iskontosu
// yazılınca net alış fiyatları görünür. "Kaydet" ile satınalma teklifi oluşur;
// ardından teklif sayfasında kâr eklenip müşteri teklif formuna aktarılır.
// -----------------------------------------------------------------------------

const para = (n: number, pb: string) =>
  `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${pb === "EUR" ? "€" : pb === "TRY" ? "₺" : "$"}`;

export default function TclTeklifYukle({
  tedarikciler,
  konular = [],
  sabitKonu,
  teklifeAktar = false,
}: {
  tedarikciler: { id: string; ad: string }[];
  konular?: string[];
  sabitKonu?: string; // proje kartındaki "bu projeye ekle" penceresinde konu sabittir
  // Yeni Teklif sayfasında: kâr % da sorulur; kaydedince doğrudan dolu teklif formu açılır
  teklifeAktar?: boolean;
}) {
  const [okunuyor, setOkunuyor] = useState(false);
  const [durum, setDurum] = useState(""); // OCR ilerlemesi
  const [ocrMetni, setOcrMetni] = useState(""); // görüntüden okunan metin (kaydederken sunucuya gider)
  const [sonuc, setSonuc] = useState<TclSonuc | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [baslik, setBaslik] = useState(sabitKonu ?? "");
  // Tedarikçi PDF'in biçimine göre seçilir; bulunamazsa boş kalır (yanlışlıkla TCL'ye kaydedilmesin)
  const [tedarikciId, setTedarikciId] = useState("");
  const [tedarikciYok, setTedarikciYok] = useState(""); // PDF'in firması tedarikçilerde bulunamadıysa adı
  const [tedarikciNot, setTedarikciNot] = useState(""); // tedarikçi nasıl seçildi (Bosch merkez teklifi bayi adına yazılır)
  const [tedarikciElle, setTedarikciElle] = useState(false); // kullanıcı tedarikçiyi kendisi seçtiyse PDF'e göre değiştirilmez
  const [iskontoMetin, setIskontoMetin] = useState("");
  const iskN = (() => {
    const n = Number(iskontoMetin.trim().replace("%", "").replace(",", "."));
    return iskontoMetin.trim() && Number.isFinite(n) && n > 0 && n < 100 ? n : 0;
  })();
  const iskontoHatali = iskontoMetin.trim() !== "" && iskN === 0;
  const net = (n: number) => Math.round(n * (1 - iskN / 100) * 100) / 100;

  async function oku(dosya: File | undefined) {
    setSonuc(null);
    setHata(null);
    setOcrMetni("");
    setDurum("");
    if (!dosya) return;
    // Sunucu (Vercel) 4,5 MB'tan büyük isteği hiç kabul etmez; sessizce düşmesin diye önceden uyarılır
    if (dosya.size > 4.2 * 1024 * 1024) {
      setHata(
        `PDF ${(dosya.size / 1024 / 1024).toLocaleString("tr-TR", { maximumFractionDigits: 1 })} MB; en fazla 4,2 MB yüklenebiliyor. ` +
          "PDF'i küçültüp (ör. ilovepdf.com → Sıkıştır) ya da yalnız fiyat sayfalarını kaydedip tekrar deneyin."
      );
      return;
    }
    setOkunuyor(true);
    try {
      const fd = new FormData();
      fd.append("pdf", dosya);
      let r = await tclTeklifPdfOku(fd);
      // PDF'te yazı katmanı yok: sayfalar tarayıcıda görüntüden okunur, metin sunucuya tekrar gönderilir
      if (!r.basarili && r.metinsiz) {
        const metin = await pdfGoruntudenOku(dosya, setDurum);
        setDurum("Okunan metin işleniyor…");
        fd.append("ocrMetni", metin);
        r = await tclTeklifPdfOku(fd);
        if (r.basarili) setOcrMetni(metin);
      }
      if (r.basarili) {
        setSonuc(r.sonuc);
        // PDF hangi firmanınsa o tedarikçi seçili gelir (kullanıcı kendisi seçmediyse)
        if (!tedarikciElle) {
          setTedarikciNot("");
          const desen =
            r.sonuc.firma === "BOSCH_MERKEZ"
              ? /bosch\s*termo|^bosch/i
              : r.sonuc.firma === "ASYA"
              ? /asya|samsung/i
              : r.sonuc.firma === "IMECH"
              ? /i\s*-?\s*mech|mitsubishi\s*electric/i
              : r.sonuc.firma === "VIESSMANN"
              ? /viessmann/i
              : r.sonuc.firma === "BOSCH"
                ? /bosch|net[iİı]sa/i
                : r.sonuc.firma === "MHI"
                  ? /mhi|mitsubishi\s*heavy|form\s*(mhi|klima|group)/i
                  : /tcl/i;
          let t = tedarikciler.find((x) => desen.test(x.ad));
          // Bosch merkez teklifi bir bayi adına yazılır ("FİRMA : KAYA İKLİMLENDİRME …"): Bosch tedarikçisi yoksa o bayi seçilir
          const muhatapIlk = (r.sonuc.muhatap ?? "").trim().split(/\s+/)[0]?.toLocaleUpperCase("tr-TR") ?? "";
          if (!t && r.sonuc.firma === "BOSCH_MERKEZ" && muhatapIlk.length >= 3) {
            t = tedarikciler.find((x) => x.ad.trim().toLocaleUpperCase("tr-TR").split(/\s+/)[0] === muhatapIlk);
            if (t) setTedarikciNot(`Teklif ${r.sonuc.muhatap} adına yazılmış; tedarikçi olarak ${t.ad} seçildi.`);
          }
          setTedarikciId(t?.id ?? "");
          setTedarikciYok(
            t
              ? ""
              : r.sonuc.firma === "BOSCH_MERKEZ"
                ? "Bosch Termoteknik"
                : r.sonuc.firma === "IMECH"
                ? "İ-Mech (Mitsubishi Electric)"
                : r.sonuc.firma === "ASYA"
                  ? "Asya İklimlendirme (Samsung)"
                  : r.sonuc.firma === "VIESSMANN"
                    ? "Viessmann"
                    : r.sonuc.firma === "BOSCH"
                      ? "Bosch / Netisa"
                      : r.sonuc.firma === "MHI"
                        ? "Form MHI"
                        : "TCL"
          );
        }
        if (!sabitKonu && !baslik.trim() && r.sonuc.projeAdi) setBaslik(r.sonuc.projeAdi);
        // PDF'te toplam iskonto varsa (Asya / Samsung) alış iskontosu kendiliğinden yazılır (değiştirilebilir)
        if (r.sonuc.iskontoYuzde && r.sonuc.iskontoYuzde > 0 && r.sonuc.iskontoYuzde < 100)
          setIskontoMetin(String(r.sonuc.iskontoYuzde).replace(".", ","));
      } else setHata(r.hata);
    } catch (e) {
      setHata(e instanceof Error ? e.message : "PDF okunamadı.");
    } finally {
      setOkunuyor(false);
      setDurum("");
    }
  }

  const gruplar = useMemo(() => {
    const m = new Map<string, TclSonuc["kalemler"]>();
    for (const k of sonuc?.kalemler ?? []) {
      if (!m.has(k.bolum)) m.set(k.bolum, []);
      m.get(k.bolum)!.push(k);
    }
    return [...m.entries()];
  }, [sonuc]);

  const pb = sonuc?.paraBirimi ?? "USD";
  // Viessmann ve Form MHI tekliflerindeki fiyatlar net alıştır (liste fiyatı değil)
  // Asya (Samsung) teklifinde iskonto satırı yoksa fiyatlar nettir; iskonto varsa liste fiyatıdır
  const netAlisli = sonuc?.firma === "VIESSMANN" || sonuc?.firma === "MHI" || sonuc?.firma === "IMECH" || sonuc?.firma === "BOSCH_MERKEZ" || (sonuc?.firma === "ASYA" && !sonuc.iskontoYuzde);
  const tutuyor = sonuc && !sonuc.fiyatsiz && sonuc.netTutar != null ? Math.abs(sonuc.netTutar - sonuc.kalemToplami) <= 1 : null;
  const kutu = "focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm bg-white";

  return (
    <form action={tclSatinalmaKaydet} className="space-y-3">
      {teklifeAktar && <input type="hidden" name="sonra" value="teklif" />}
      {ocrMetni && <input type="hidden" name="ocrMetni" value={ocrMetni} />}
      <div className={`grid gap-3 ${teklifeAktar ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
        <div>
          <label className="block text-xs font-medium text-metin/60 mb-1">TCL / Viessmann / Bosch / MHI / Samsung / Mitsubishi Electric teklif PDF&apos;i *</label>
          <input
            name="pdf"
            type="file"
            accept="application/pdf,.pdf"
            required
            disabled={okunuyor}
            onChange={(e) => oku(e.target.files?.[0])}
            className="focus-ring w-full text-xs border border-hat rounded p-1.5 bg-white"
          />
        </div>
        {sabitKonu ? (
          <input type="hidden" name="baslik" value={sabitKonu} />
        ) : (
          <div>
            <label className="block text-xs font-medium text-metin/60 mb-1">Proje / satınalma konusu *</label>
            <input
              name="baslik"
              required
              value={baslik}
              onChange={(e) => setBaslik(e.target.value)}
              list="tcl-konular"
              placeholder="PDF'teki proje adı gelir; mevcut projeyi de seçebilirsiniz"
              className={kutu}
            />
            <datalist id="tcl-konular">
              {konular.map((k) => (
                <option key={k} value={k} />
              ))}
            </datalist>
          </div>
        )}
        <div>
          <label className="block text-xs font-medium text-metin/60 mb-1">Tedarikçi *</label>
          <select
            name="tedarikciId"
            required
            value={tedarikciId}
            onChange={(e) => {
              setTedarikciId(e.target.value);
              setTedarikciElle(true);
              setTedarikciYok("");
              setTedarikciNot("");
            }}
            className={kutu}
          >
            <option value="">— Tedarikçi seçin —</option>
            {tedarikciler.map((t) => (
              <option key={t.id} value={t.id}>
                {t.ad}
              </option>
            ))}
          </select>
          {tedarikciYok && (
            <p className="text-[10px] text-sicak-dim mt-0.5">
              {tedarikciYok} tedarikçilerde yok: listeden seçin ya da önce Satınalma → Tedarikçiler&apos;den ekleyin.
            </p>
          )}
          {tedarikciNot && <p className="text-[10px] text-metin/55 mt-0.5">{tedarikciNot} Değiştirebilirsiniz.</p>}
        </div>
        <div>
          <label className="block text-xs font-medium text-metin/60 mb-1">Alış iskontosu (%)</label>
          <input
            name="alisIskontoYuzde"
            inputMode="decimal"
            value={iskontoMetin}
            onChange={(e) => setIskontoMetin(e.target.value)}
            placeholder="örn. 35"
            className={`${kutu} ${iskontoHatali ? "border-sicak/60" : ""}`}
          />
          <p className="text-[10px] text-metin/45 mt-0.5">
            {sonuc?.firma === "ASYA" && sonuc.iskontoYuzde
              ? `PDF'teki toplam iskonto (%${sonuc.iskontoYuzde.toLocaleString("tr-TR")}) yazıldı; liste fiyatlarından düşülür.`
              : netAlisli && sonuc
              ? `${sonuc.firma === "MHI" ? "Form MHI" : sonuc.firma === "ASYA" ? "Asya (Samsung)" : sonuc.firma === "IMECH" ? "İ-Mech (Mitsubishi Electric)" : sonuc.firma === "BOSCH_MERKEZ" ? "Bosch merkez teklifindeki" : "Viessmann"} fiyatları zaten net alış; iskonto yoksa boş bırakın.`
              : "PDF'teki liste fiyatlarından düşülür; sonradan değiştirilebilir."}
          </p>
        </div>
        {teklifeAktar && (
          <div>
            <label className="block text-xs font-medium text-metin/60 mb-1">Kâr (%) *</label>
            <input name="marj" type="number" step="0.1" min="0" required defaultValue={15} className={kutu} />
            <p className="text-[10px] text-metin/45 mt-0.5">Net alış fiyatının üstüne eklenir.</p>
          </div>
        )}
      </div>
      {iskontoHatali && <p className="text-xs text-sicak-dim">İskonto 0 ile 100 arasında bir yüzde olmalı (örn. 35 ya da 37,5).</p>}

      {okunuyor && <p className="text-sm text-soguk-dim">{durum || "PDF okunuyor…"}</p>}
      {hata && <p className="text-sm bg-sicak-light border border-sicak/40 text-sicak-dim rounded-md px-3 py-2">⚠ {hata}</p>}

      {sonuc && (
        <div className="border border-hat rounded-md bg-white">
          <div className="px-3 py-2 border-b border-hat flex flex-wrap items-center justify-between gap-2 text-xs">
            <span>
              {sonuc.firma === "VIESSMANN" && <span className="mr-1.5 px-1.5 py-0.5 rounded bg-sicak/15 text-sicak-dim font-semibold">Viessmann</span>}
              {sonuc.firma === "BOSCH" && <span className="mr-1.5 px-1.5 py-0.5 rounded bg-sicak/15 text-sicak-dim font-semibold">Bosch · Netisa</span>}
              {sonuc.firma === "MHI" && <span className="mr-1.5 px-1.5 py-0.5 rounded bg-sicak/15 text-sicak-dim font-semibold">Mitsubishi Heavy · Form MHI</span>}
              {sonuc.firma === "ASYA" && <span className="mr-1.5 px-1.5 py-0.5 rounded bg-sicak/15 text-sicak-dim font-semibold">Samsung · Asya İklimlendirme</span>}
              {sonuc.firma === "IMECH" && <span className="mr-1.5 px-1.5 py-0.5 rounded bg-sicak/15 text-sicak-dim font-semibold">Mitsubishi Electric · İ-Mech</span>}
              {sonuc.firma === "BOSCH_MERKEZ" && <span className="mr-1.5 px-1.5 py-0.5 rounded bg-sicak/15 text-sicak-dim font-semibold">Bosch · Merkez teklifi</span>}
              <strong className="text-metin">{sonuc.projeAdi || "Proje adı okunamadı"}</strong>
              <span className="text-metin/50"> · {sonuc.tarih || "tarih yok"} · {sonuc.kalemler.length} kalem · {pb}</span>
            </span>
            <span className="font-mono">
              {sonuc.fiyatsiz ? (
                <span className="text-amber-800">
                  Birim fiyatsız teklif · {sonuc.firma === "BOSCH" ? "Toplam bedel" : "Net Tutar"} {sonuc.netTutar != null ? para(sonuc.netTutar, pb) : "—"}
                </span>
              ) : (
                <>
                  {netAlisli ? "Net alış toplamı" : "Liste toplamı"} <strong>{para(sonuc.kalemToplami, pb)}</strong>
                  {sonuc.netTutar != null && (
                    <span className={tutuyor ? "text-emerald-700" : "text-sicak-dim"}>
                      {" "}
                      · PDF {sonuc.firma === "VIESSMANN" ? "Pozisyonlar toplamı" : sonuc.firma === "MHI" ? "Genel toplam" : sonuc.firma === "ASYA" ? "Toplam tutar" : sonuc.firma === "IMECH" ? "Toplam" : sonuc.firma === "BOSCH_MERKEZ" ? "Net özel fiyat" : "Net Tutar"} {para(sonuc.netTutar, pb)} {tutuyor ? "✓" : "⚠"}
                    </span>
                  )}
                </>
              )}
              {iskN > 0 && (
                <span className="block text-right text-soguk-dim">
                  %{iskN.toLocaleString("tr-TR")} iskontolu net alış:{" "}
                  <strong>{para(net(sonuc.fiyatsiz ? sonuc.netTutar ?? 0 : sonuc.kalemToplami), pb)}</strong>
                </span>
              )}
            </span>
          </div>
          <div className="max-h-80 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="text-[10px] uppercase tracking-wider text-metin/50 bg-zemin sticky top-0">
                <tr>
                  <th className="text-left px-3 py-1.5">Ürün</th>
                  <th className="text-right px-2 py-1.5">Adet</th>
                  <th className="text-right px-2 py-1.5">{netAlisli ? "Birim fiyat" : "Liste fiyatı"}</th>
                  {iskN > 0 && <th className="text-right px-2 py-1.5 text-soguk-dim">Net alış</th>}
                  <th className="text-right px-3 py-1.5">{iskN > 0 ? "Net tutar" : "Tutar"}</th>
                </tr>
              </thead>
              {gruplar.map(([bolum, kalemler]) => (
                <tbody key={bolum}>
                  <tr className="bg-soguk-light/50">
                    <td colSpan={iskN > 0 ? 5 : 4} className="px-3 py-1 font-semibold text-soguk-dim">
                      {bolum}
                    </td>
                  </tr>
                  {kalemler.map((k, i) => (
                    <tr key={i} className="border-t border-hat/60">
                      <td className="px-3 py-1">
                        <span className="font-mono text-metin">{k.kod}</span> <span className="text-metin/70">{k.aciklama}</span>
                      </td>
                      <td className="px-2 py-1 text-right font-mono">{k.adet}</td>
                      <td className="px-2 py-1 text-right font-mono">{k.birimFiyat > 0 ? para(k.birimFiyat, pb) : "—"}</td>
                      {iskN > 0 && (
                        <td className="px-2 py-1 text-right font-mono text-soguk-dim">{k.birimFiyat > 0 ? para(net(k.birimFiyat), pb) : "—"}</td>
                      )}
                      <td className="px-3 py-1 text-right font-mono">
                        {k.birimFiyat > 0 ? para(iskN > 0 ? net(k.birimFiyat) * k.adet : k.tutar, pb) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
          {(sonuc.notlar.length > 0 || sonuc.uyarilar.length > 0) && (
            <div className="px-3 py-2 border-t border-hat text-[11px] space-y-0.5">
              {sonuc.notlar.map((n, i) => (
                <p key={`n${i}`} className="text-metin/60">
                  Tedarikçi notu: {n}
                </p>
              ))}
              {sonuc.uyarilar.map((u, i) => (
                <p key={`u${i}`} className="text-amber-800">
                  ⚠ {u}
                </p>
              ))}
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <KaydetButonu basari={null} bekleme={teklifeAktar ? "Hazırlanıyor…" : "Kaydediliyor…"}>
          {teklifeAktar ? "Teklif formunu doldur →" : "Satınalma teklifi olarak kaydet →"}
        </KaydetButonu>
        <p className="text-[11px] text-metin/50">
          {teklifeAktar
            ? "Teklif satınalma tarafına da kaydedilir (PDF maliyet dosyası olarak saklanır); ardından bu sayfa kalemler dolu olarak açılır."
            : "Kaydedince teklif sayfası açılır; orada kâr oranını yazıp müşteri teklif formuna aktarırsınız. PDF maliyet dosyası olarak saklanır."}
        </p>
      </div>
    </form>
  );
}
