"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { teklifPaylasimOlustur, teklifPaylasimIptal, teklifMusteriKurKaydet } from "@/lib/actions";
import KurAlani from "@/components/KurAlani";
import { tlHesapla, dovizSembolu } from "@/lib/musteri-kur";
import type { TcmbKurlari } from "@/lib/kur";
import KaydetButonu from "@/components/KaydetButonu";
import { bildirimGoster } from "@/lib/bildirim";
import { onayIste, uyariGoster } from "@/lib/onay";
import { whatsappLinki, whatsappNumarasi } from "@/lib/gorusme";

// Teklif sayfasında "WhatsApp ile Gönder" bölümü.
// 1) Gizli link oluşturulur (bir kez). 2) Telefon ve mesaj kontrol edilir.
// 3) "WhatsApp'ta Aç" → WhatsApp hazır mesajla açılır, gönder'e basmak yeterli.
export default function TeklifWhatsapp({
  teklifId,
  link,
  telefon,
  hitapAd,
  teklifKodu,
  firma,
  goruntulenme,
  sonGoruntulenme,
  olusturma,
  paraBirimi = "TRY",
  dovizTutar = 0,
  ek = "",
  kurlar = null,
  kayitliKur = null,
  kayitliKaynak = null,
}: {
  teklifId: string;
  link: string | null;
  telefon: string;
  hitapAd: string;
  teklifKodu: string;
  firma: string;
  goruntulenme: number;
  sonGoruntulenme: string | null; // biçimlenmiş tarih
  olusturma: string | null;
  paraBirimi?: string;
  dovizTutar?: number; // müşteriye gösterilen genel toplam (teklifin para biriminde)
  ek?: string; // "+ KDV" ya da "(KDV dahil)"
  kurlar?: TcmbKurlari | null;
  kayitliKur?: number | null; // daha önce müşteriye bildirilen kur
  kayitliKaynak?: string | null;
}) {
  const router = useRouter();
  const dovizli = paraBirimi !== "TRY";
  const [tel, setTel] = useState(telefon);
  // Dövizli teklif: seçilen kurla TL karşılığı mesaja yazılır; gönderirken kur teklife kaydedilir (link ve PDF de gösterir)
  const [tlGoster, setTlGoster] = useState(dovizli);
  const [kurBilgi, setKurBilgi] = useState<{ kur: number | null; kaynak: string; yazi: string }>({ kur: null, kaynak: "", yazi: "" });
  const [bekliyor, setBekliyor] = useState(false);
  const tl = dovizli && tlGoster ? tlHesapla(dovizTutar, ek, paraBirimi, kurBilgi.kur, kurBilgi.kaynak, new Date()) : null;
  const toplamSatiri = tl
    ? `\nGenel toplam: ${dovizTutar.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${dovizSembolu(paraBirimi)} ${ek}\nTL karşılığı: ${tl.tutarMetni} (${tl.kurMetni})\n`
    : "";
  const otomatikMesaj = `Merhaba ${hitapAd},\n\n${firma} olarak hazırladığımız ${teklifKodu} numaralı fiyat teklifimizi aşağıdaki bağlantıdan inceleyebilir, uygun bulursanız aynı sayfadan onaylayabilirsiniz:\n${link ?? "[link]"}\n${toplamSatiri}\nSorularınız için bize her zaman ulaşabilirsiniz.\nİyi çalışmalar dileriz.`;
  const [elleMesaj, setElleMesaj] = useState<string | null>(null); // mesaj elle değiştirildiyse
  const mesaj = elleMesaj ?? otomatikMesaj;
  const setMesaj = (v: string) => setElleMesaj(v);
  const iptalOnaylandi = useRef(false); // "Linki iptal et" onaylandı mı

  if (!link) {
    return (
      <form action={teklifPaylasimOlustur} className="space-y-3">
        <input type="hidden" name="teklifId" value={teklifId} />
        <p className="text-sm text-metin/70">
          Müşteriye özel, tahmin edilemez bir link oluşturulur. Müşteri linke tıklayınca teklifin özetini görür, PDF&apos;ini
          açar / indirir ve <b>uygun bulursa adını yazıp teklifi aynı sayfadan onaylar</b>. Onay gelince teklif &quot;Onaylandı&quot; olur,
          görüşmelere düşer ve size e-posta gelir. Linki istediğiniz an iptal edebilirsiniz.
        </p>
        <p className="text-xs text-metin/50">
          Aynı onay linki, üstteki &quot;Müşteriye Mail Gönder&quot; ile giden e-postaya &quot;Teklifi İncele ve Onayla&quot; düğmesi olarak da eklenir.
        </p>
        <KaydetButonu
          basari={null}
          bekleme="Oluşturuluyor…"
          className="focus-ring bg-[#1fa855] text-white px-4 py-2 rounded-md text-sm font-medium hover:bg-[#178a45] transition-colors"
        >
          🔗 Müşteri linki oluştur
        </KaydetButonu>
      </form>
    );
  }

  const numara = whatsappNumarasi(tel);
  const kopyala = async () => {
    try {
      await navigator.clipboard.writeText(link);
      bildirimGoster("Link kopyalandı.");
    } catch {
      await uyariGoster("Link otomatik kopyalanamadı. Aşağıdaki linki seçip kopyalayın (Ctrl+C).", { baslik: "Teklif linki", kutuMetni: link });
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-medium text-metin/60 mb-1">Teklif linki</label>
        <div className="flex gap-2">
          <input readOnly value={link} onFocus={(e) => e.target.select()} className="focus-ring flex-1 min-w-0 border border-hat rounded-md px-3 py-2 text-xs font-mono bg-zemin" />
          <button type="button" onClick={kopyala} className="focus-ring shrink-0 text-xs border border-hat bg-white px-3 rounded-md hover:border-soguk">
            Kopyala
          </button>
          <a href={link} target="_blank" rel="noopener" className="focus-ring shrink-0 text-xs border border-hat bg-white px-3 rounded-md hover:border-soguk flex items-center">
            Önizle
          </a>
        </div>
        <p className="text-[11px] text-metin/50 mt-1">
          {olusturma && `Oluşturuldu: ${olusturma} · `}
          {goruntulenme > 0 ? (
            <span className="text-emerald-700 font-medium">
              👁 Müşteri {goruntulenme} kez açtı{sonGoruntulenme && ` (son: ${sonGoruntulenme})`}
            </span>
          ) : (
            "Müşteri henüz açmadı"
          )}
        </p>
      </div>

      <div className="grid sm:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-medium text-metin/60 mb-1">WhatsApp numarası</label>
          <input
            value={tel}
            onChange={(e) => setTel(e.target.value)}
            placeholder="0532 123 45 67"
            inputMode="tel"
            className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm bg-white"
          />
          <p className={`text-[11px] mt-1 ${numara ? "text-metin/50" : "text-sicak-dim"}`}>
            {numara ? `+${numara}` : tel.trim() ? "Numara tanınmadı" : "Boş bırakırsanız WhatsApp'ta kişiyi siz seçersiniz"}
          </p>
        </div>
        <div className="sm:col-span-2">
          <label className="block text-xs font-medium text-metin/60 mb-1">Mesaj</label>
          <textarea
            value={mesaj}
            onChange={(e) => setMesaj(e.target.value)}
            rows={dovizli ? 10 : 8}
            className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm bg-white"
          />
          {elleMesaj !== null && (
            <button type="button" onClick={() => setElleMesaj(null)} className="focus-ring text-[11px] text-soguk-dim hover:underline">
              Mesajı yeniden oluştur (kur değişikliği yansısın)
            </button>
          )}
        </div>
      </div>

      {dovizli && (
        <div className="bg-amber-50 border border-amber-200 rounded-md p-3 space-y-2">
          <label className="flex items-start gap-2 cursor-pointer text-sm">
            <input type="checkbox" checked={tlGoster} onChange={(e) => setTlGoster(e.target.checked)} className="mt-1 accent-teal-700" />
            <span>
              <b>Müşteriye TL karşılığını da göster</b>
              <span className="block text-[11px] text-metin/50">
                Teklif {paraBirimi}. Seçtiğin kurla TL karşılığı mesaja, linkteki onay sayfasına ve PDF&apos;e yazılır; kur gönderirken kaydedilir.
              </span>
            </span>
          </label>
          {tlGoster && (
            <KurAlani
              sabitPb={paraBirimi}
              kurlar={kurlar}
              name="musteriKurWhatsapp"
              baslangicKur={kayitliKaynak === "ELLE" ? kayitliKur : null}
              baslangicKaynak={kayitliKaynak}
              tutar={dovizTutar}
              baslik={`TL karşılığı hangi kurla hesaplansın? (1 ${paraBirimi} = ? TL)`}
              onKur={(kur, kaynak, yazi) => setKurBilgi({ kur, kaynak, yazi })}
            />
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {dovizli ? (
          <button
            type="button"
            disabled={bekliyor}
            onClick={async () => {
              if (tlGoster && !kurBilgi.kur) {
                bildirimGoster("TL karşılığı için kuru seçin ya da yazın (örn. 50,75).", { hata: true });
                return;
              }
              const hedef = whatsappLinki(tel, mesaj);
              // Pencere tıklama anında açılır (tarayıcı engellemesin); kur kaydedilince WhatsApp'a yönlenir
              const pencere = window.open("", "_blank");
              setBekliyor(true);
              try {
                const r = await teklifMusteriKurKaydet(teklifId, tlGoster ? kurBilgi.yazi : "", kurBilgi.kaynak);
                if (r?.hata) {
                  pencere?.close();
                  bildirimGoster(r.hata, { hata: true });
                  return;
                }
                if (pencere) {
                  pencere.opener = null;
                  pencere.location.href = hedef;
                } else window.location.href = hedef;
                router.refresh();
              } catch {
                pencere?.close();
                bildirimGoster("Kur kaydedilemedi; sayfayı yenileyip tekrar deneyin.", { hata: true });
              } finally {
                setBekliyor(false);
              }
            }}
            className="focus-ring inline-flex items-center gap-2 bg-[#1fa855] text-white px-5 py-2.5 rounded-md text-sm font-semibold hover:bg-[#178a45] transition-colors disabled:opacity-60"
          >
            {bekliyor ? "Hazırlanıyor…" : "💬 WhatsApp'ta Aç ve Gönder"}
          </button>
        ) : (
          <a
            href={whatsappLinki(tel, mesaj)}
            target="_blank"
            rel="noopener"
            className="focus-ring inline-flex items-center gap-2 bg-[#1fa855] text-white px-5 py-2.5 rounded-md text-sm font-semibold hover:bg-[#178a45] transition-colors"
          >
            💬 WhatsApp&apos;ta Aç ve Gönder
          </a>
        )}
        <form
          action={teklifPaylasimIptal}
          onSubmit={async (e) => {
            // Onaylandıktan sonraki ikinci gönderim: doğrudan geçsin
            if (iptalOnaylandi.current) {
              iptalOnaylandi.current = false;
              return;
            }
            e.preventDefault();
            const form = e.currentTarget;
            if (await onayIste("Müşteriye gönderdiğiniz eski link artık açılmaz.", { baslik: "Link iptal edilsin mi?", onayMetni: "Linki iptal et", tehlikeli: true })) {
              iptalOnaylandi.current = true;
              form.requestSubmit();
            }
          }}
        >
          <input type="hidden" name="teklifId" value={teklifId} />
          <KaydetButonu basari={null} bekleme="İptal ediliyor…" className="focus-ring text-xs text-red-700 hover:underline">
            Linki iptal et
          </KaydetButonu>
        </form>
      </div>
    </div>
  );
}
