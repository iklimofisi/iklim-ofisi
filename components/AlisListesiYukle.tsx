"use client";

// -----------------------------------------------------------------------------
// TEDARİKÇİ ALIŞ LİSTESİ (PDF) YÜKLE — fiyat listesi sayfasında (yalnız panel)
// PDF tarayıcıda okunur (pdf.js; büyük PDF'ler sunucuya gönderilemediği için dosya gönderilmez).
// Okunan ürün kodu / liste / alış satırları önizlenir; "Alış listesini kaydet" ile yalnız bu
// satırlar sunucuya gider (lib/alis-listesi-actions.ts).
// -----------------------------------------------------------------------------
import { useState } from "react";
import KaydetButonu from "@/components/KaydetButonu";
import { fiyatListesiAlisYukle } from "@/lib/alis-listesi-actions";
import { ocrKutuphaneleri } from "@/lib/tarayici-ocr";
import { alisListesiAyikla, type AlisPdfSayfa, type AlisSatiri } from "@/lib/alis-listesi-ayikla";
import { kodSadele, kardanSatis } from "@/lib/fiyat-alis";

type Parca = { str: string; transform: number[] };
type Sayfa = { getViewport: (o: { scale: number }) => { width: number; height: number }; getTextContent: () => Promise<{ items: Parca[] }> };
type Belge = { numPages: number; getPage: (n: number) => Promise<Sayfa>; destroy: () => Promise<void> };
type PdfJs = { getDocument: (o: { data: Uint8Array }) => { promise: Promise<Belge> } };

const EN_FAZLA_SAYFA = 40;

async function pdfOku(dosya: File): Promise<AlisSatiri[]> {
  const { pdfjs } = (await ocrKutuphaneleri()) as { pdfjs: PdfJs };
  const belge = await pdfjs.getDocument({ data: new Uint8Array(await dosya.arrayBuffer()) }).promise;
  try {
    const sayfalar: AlisPdfSayfa[] = [];
    for (let n = 1; n <= Math.min(belge.numPages, EN_FAZLA_SAYFA); n++) {
      const sayfa = await belge.getPage(n);
      const vp = sayfa.getViewport({ scale: 1 });
      const icerik = await sayfa.getTextContent();
      sayfalar.push({
        items: icerik.items
          .filter((i) => typeof i.str === "string")
          .map((i) => ({ s: i.str, x: Math.round(i.transform[4]), y: Math.round(vp.height - i.transform[5]) })),
      });
    }
    return alisListesiAyikla(sayfalar);
  } finally {
    await belge.destroy().catch(() => undefined);
  }
}

const para = (n: number, pb: string) =>
  `${n.toLocaleString("tr-TR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })} ${pb === "EUR" ? "€" : pb === "USD" ? "$" : "₺"}`;

export default function AlisListesiYukle({
  listeId,
  paraBirimi,
  fiyatBaslik,
  satisBaslik,
  karKullanilir,
  varsayilanKar,
  listeKodlari,
}: {
  listeId: string;
  paraBirimi: string;
  fiyatBaslik: string;
  satisBaslik: string;
  karKullanilir: boolean;
  varsayilanKar: number | null;
  listeKodlari: string[];
}) {
  const [dosya, setDosya] = useState("");
  const [satirlar, setSatirlar] = useState<AlisSatiri[]>([]);
  const [durum, setDurum] = useState<{ metin: string; hata?: boolean } | null>(null);
  const [kar, setKar] = useState(varsayilanKar !== null ? String(varsayilanKar).replace(".", ",") : "");
  const [listeGuncelle, setListeGuncelle] = useState(true);

  const kodlar = new Set(listeKodlari.map(kodSadele));
  const eslesen = satirlar.filter((s) => kodlar.has(kodSadele(s.kod)));
  const listedeYok = satirlar.filter((s) => !kodlar.has(kodSadele(s.kod)));
  const karSayi = Number(kar.replace("%", "").replace(",", ".").trim());
  const karY = karKullanilir && kar.trim() !== "" && Number.isFinite(karSayi) && karSayi >= 0 && karSayi <= 1000 ? karSayi : null;

  const sec = async (f: File | undefined) => {
    setSatirlar([]);
    setDosya(f?.name ?? "");
    if (!f) return setDurum(null);
    if (!/\.pdf$/i.test(f.name) && f.type !== "application/pdf") return setDurum({ metin: "Lütfen PDF dosyası seçin.", hata: true });
    setDurum({ metin: "PDF okunuyor…" });
    try {
      const s = await pdfOku(f);
      setSatirlar(s);
      setDurum(
        s.length
          ? { metin: `${s.length} ürün okundu. Kontrol edip “Alış listesini kaydet”e basın.` }
          : { metin: "PDF'te ürün kodu ve fiyat satırı bulunamadı (taranmış görüntü olabilir). Hiçbir şey değişmedi.", hata: true }
      );
    } catch (e) {
      setDurum({ metin: `PDF okunamadı: ${e instanceof Error ? e.message : String(e)}`, hata: true });
    }
  };

  return (
    <form action={fiyatListesiAlisYukle} className="space-y-3">
      <input type="hidden" name="listeId" value={listeId} />
      <input type="hidden" name="dosya" value={dosya} />
      <input type="hidden" name="satirlar" value={JSON.stringify(satirlar)} />
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium text-metin/60 mb-1">Alış listesi PDF&apos;i (ör. Niva bayi alış listesi)</label>
          <input type="file" accept="application/pdf,.pdf" onChange={(e) => sec(e.target.files?.[0])} className="text-sm" />
        </div>
        {karKullanilir && (
          <div className="w-56">
            <label className="block text-xs font-medium text-metin/60 mb-1">Kârım % ({satisBaslik} = alış + kâr)</label>
            <input
              name="satisKarYuzde"
              inputMode="decimal"
              value={kar}
              onChange={(e) => setKar(e.target.value)}
              placeholder="örn. 15 — boş: satış değişmez"
              className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm"
            />
          </div>
        )}
      </div>
      <label className="flex items-start gap-2 text-xs text-metin/70">
        <input type="checkbox" name="listeGuncelle" checked={listeGuncelle} onChange={(e) => setListeGuncelle(e.target.checked)} className="mt-0.5" />
        <span>{fiyatBaslik} sütununu da PDF&apos;teki liste fiyatlarıyla güncelle</span>
      </label>

      {durum && <p className={`text-xs ${durum.hata ? "text-sicak-dim font-medium" : "text-metin/70"}`}>{durum.metin}</p>}

      {satirlar.length > 0 && (
        <div className="border border-hat rounded-md">
          <p className="px-3 py-2 text-xs text-metin/70 border-b border-hat">
            <b>{satirlar.length}</b> ürün okundu · listede eşleşen <b>{eslesen.length}</b>
            {listedeYok.length > 0 && (
              <>
                {" "}
                · listede olmayan <b>{listedeYok.length}</b>: <span className="font-mono">{listedeYok.map((s) => s.kod).join(", ")}</span>
              </>
            )}
          </p>
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-yuzey">
                <tr className="text-left text-metin/50">
                  <th className="py-1.5 px-3 font-medium">Kod</th>
                  <th className="py-1.5 px-2 font-medium text-right">{fiyatBaslik}</th>
                  <th className="py-1.5 px-2 font-medium text-right">Alış</th>
                  {karY !== null && <th className="py-1.5 px-3 font-medium text-right">{satisBaslik} (+%{karY.toLocaleString("tr-TR")})</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-hat/60">
                {satirlar.map((s) => (
                  <tr key={s.kod} className={kodlar.has(kodSadele(s.kod)) ? "" : "text-metin/40"}>
                    <td className="py-1 px-3 font-mono">{s.kod}</td>
                    <td className="py-1 px-2 text-right font-mono">{s.liste !== null ? para(s.liste, paraBirimi) : "—"}</td>
                    <td className="py-1 px-2 text-right font-mono">{para(s.alis, paraBirimi)}</td>
                    {karY !== null && <td className="py-1 px-3 text-right font-mono">{para(kardanSatis(s.alis, karY, paraBirimi), paraBirimi)}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {satirlar.length > 0 && (
        <KaydetButonu basari={null} bekleme="Kaydediliyor…">
          Alış listesini kaydet
        </KaydetButonu>
      )}
      <p className="text-[11px] text-metin/50">
        PDF bilgisayarınızda okunur; sunucuya yalnız ürün kodu ve fiyatlar gider. Ürünler ürün koduna göre eşleşir; ürün eklenmez, silinmez.
        Alış fiyatları yalnız panelde görünür, PDF&apos;e ve müşteri linkine girmez.
        {karKullanilir && ` Kârı sonradan listeyi düzenle bölümündeki “Satış = alış + kârım %” kutusundan anında değiştirebilirsiniz.`}
      </p>
    </form>
  );
}
