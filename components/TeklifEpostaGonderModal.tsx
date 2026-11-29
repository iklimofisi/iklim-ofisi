"use client";

import { useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { teklifMusteriyeEpostaGonder } from "@/lib/actions";
import KaydetButonu from "@/components/KaydetButonu";
import KurAlani from "@/components/KurAlani";
import type { TcmbKurlari } from "@/lib/kur";

// Gönderim bitince pencereyi kapatır; sonuç (gönderildi / gönderilemedi)
// sağ üstte bildirim olarak görünür.
function BitinceKapat({ kapat }: { kapat: () => void }) {
  const { pending } = useFormStatus();
  const onceki = useRef(false);
  useEffect(() => {
    if (onceki.current && !pending) kapat();
    onceki.current = pending;
  }, [pending, kapat]);
  return null;
}

export default function TeklifEpostaGonderModal({
  teklifId,
  aliciEmail,
  hitapAd,
  teklifNo,
  hazirlayanAd,
  hazirlayanEmail,
  paraBirimi = "TRY",
  dovizTutar = 0,
  kurlar = null,
  kayitliKur = null,
  kayitliKaynak = null,
}: {
  teklifId: string;
  aliciEmail: string;
  hitapAd: string;
  teklifNo: number;
  hazirlayanAd: string;
  hazirlayanEmail: string;
  paraBirimi?: string;
  dovizTutar?: number; // müşteriye gösterilen genel toplam (teklifin para biriminde)
  kurlar?: TcmbKurlari | null;
  kayitliKur?: number | null; // daha önce müşteriye bildirilen kur
  kayitliKaynak?: string | null;
}) {
  const [acik, setAcik] = useState(false);
  const dovizli = paraBirimi !== "TRY";
  const [tlGoster, setTlGoster] = useState(true);

  return (
    <>
      <button
        type="button"
        onClick={() => setAcik(true)}
        className="focus-ring text-sm font-semibold bg-soguk text-white px-4 py-2 rounded-md hover:bg-soguk-dim transition-colors flex items-center gap-1.5 shadow-sm"
      >
        ✉️ Müşteriye Mail Gönder
      </button>

      {acik && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 print:hidden">
          {/* Küçük ekranda pencere ekrana sığmazsa kendi içinde kayar (gönder düğmesi her zaman erişilir) */}
          <div className="bg-white border border-slate-200 rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Teklifi Müşteriye E-Posta İle Gönder</h3>
                <p className="text-xs text-slate-500">TKL-{String(teklifNo).padStart(4, "0")} numaralı teklif iletilecektir.</p>
              </div>
              <button onClick={() => setAcik(false)} className="text-slate-400 hover:text-slate-700 font-bold text-lg">✕</button>
            </div>

            <form action={teklifMusteriyeEpostaGonder} className="space-y-4 text-xs">
              <input type="hidden" name="teklifId" value={teklifId} />
              <BitinceKapat kapat={() => setAcik(false)} />

              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-1">
                <p className="text-[11px] font-bold text-slate-500 uppercase">Gönderen (Oturum Açan Personel)</p>
                <p className="font-bold text-slate-900">{hazirlayanAd} <span className="text-slate-500 font-normal">({hazirlayanEmail})</span></p>
                <p className="text-[10px] text-teal-700 font-medium">ℹ️ Müşteri yanıtla (reply) yaptığında doğrudan senin e-postana düşecektir.</p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Müşteri / Alıcı E-Posta Adresi *</label>
                <input
                  name="aliciEmail"
                  type="email"
                  required
                  defaultValue={aliciEmail}
                  placeholder="ornek@musteri.com"
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm bg-white font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">E-Posta Konusu</label>
                <input
                  name="epostaKonu"
                  required
                  defaultValue={`İklim Ofisi - Fiyat Teklifi (TKL-${String(teklifNo).padStart(4, "0")})`}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Ek Not / Açıklama (Opsiyonel)</label>
                <textarea
                  name="ekNot"
                  rows={3}
                  placeholder={`Sayın ${hitapAd}, görüşmemize istinaden teklifimiz ektedir...`}
                  className="w-full border border-slate-200 rounded-md px-3 py-2 text-sm bg-white"
                />
              </div>

              {dovizli && (
                <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 space-y-2">
                  <input type="hidden" name="tlGosterAlani" value="1" />
                  <label className="flex items-start gap-2 cursor-pointer">
                    <input type="checkbox" name="tlGoster" value="1" checked={tlGoster} onChange={(e) => setTlGoster(e.target.checked)} className="mt-0.5 accent-teal-700" />
                    <span>
                      <span className="block font-bold text-slate-800">Müşteriye TL karşılığını da göster</span>
                      <span className="text-[11px] text-slate-500">
                        Teklif {paraBirimi}. Seçtiğin kurla genel toplamın TL karşılığı e-postada, PDF&apos;te ve onay sayfasında yazar.
                      </span>
                    </span>
                  </label>
                  {tlGoster && (
                    <KurAlani
                      sabitPb={paraBirimi}
                      kurlar={kurlar}
                      name="musteriKur"
                      baslangicKur={kayitliKaynak === "ELLE" ? kayitliKur : null}
                      baslangicKaynak={kayitliKaynak}
                      tutar={dovizTutar}
                      baslik={`TL karşılığı hangi kurla hesaplansın? (1 ${paraBirimi} = ? TL)`}
                    />
                  )}
                </div>
              )}

              <label className="flex items-start gap-2 bg-teal-50 border border-teal-200 rounded-lg p-3 cursor-pointer">
                <input type="checkbox" name="onayLinki" value="1" defaultChecked className="mt-0.5 accent-teal-700" />
                <span>
                  <span className="block font-bold text-slate-800">E-postaya &quot;Teklifi İncele ve Onayla&quot; düğmesi ekle</span>
                  <span className="text-[11px] text-slate-500">
                    WhatsApp&apos;taki müşteri linkinin aynısı (yoksa oluşturulur). Müşteri adını yazıp onaylayınca teklif &quot;Onaylandı&quot; olur ve sana
                    e-posta gelir.
                  </span>
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setAcik(false)}
                  className="px-4 py-2 border border-slate-200 rounded-md font-semibold text-slate-600 hover:bg-slate-50"
                >
                  İptal
                </button>
                <KaydetButonu basari={null} bekleme="Gönderiliyor…"
                  className="px-5 py-2 bg-teal-700 hover:bg-teal-800 text-white font-bold rounded-md shadow-sm"
                >
                  ✉️ E-Postayı Şimdi Gönder
                </KaydetButonu>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}