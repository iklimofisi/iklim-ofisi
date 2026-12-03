import { prisma } from "@/lib/prisma";
import { GERCEK_MUSTERI } from "@/lib/musterisiz";
import { notFound } from "next/navigation";
import { teklifGuncelle } from "@/lib/actions";
import TeklifKalemleri, { type FiyatRevizyonu } from "@/components/TeklifKalemleri";
import { getTcmbKurlari } from "@/lib/kur";
import MusteriYetkiliSecici from "@/components/MusteriYetkiliSecici";
import Link from "next/link";
import SablonSecici from "@/components/SablonSecici";
import MontajSecimi from "@/components/MontajSecimi";
import { montajKalemleri } from "@/lib/montaj";
import { ozelNotlariOku } from "@/lib/sablon";
import KaydetButonu from "@/components/KaydetButonu";
import { gizliFiyatBolumleri, toplamiGorunenBolumler } from "@/lib/teklif-hesap";
import { sayfaYetkisi } from "@/lib/oturum";

export const dynamic = "force-dynamic";

export default async function TeklifDuzenle({
  params,
  searchParams,
}: {
  params: { id: string };
  searchParams?: { hata?: string; adet?: string };
}) {
  await sayfaYetkisi("teklif");
  const [teklif, musteriler, sablonlar, markalar, urunler, projeler, kurlar] = await Promise.all([
    prisma.teklif.findUnique({
      where: { id: params.id },
      include: {
        kalemler: { include: { _count: { select: { sevkiyatlar: true, teslimler: true } } }, orderBy: [{ sira: "asc" }, { id: "asc" }] },
        sablonlar: true,
        // "Eski fiyatlara dön" için son revizyonlar (her kayıtta önceki hâl saklanır)
        revizyonlar: { orderBy: { revizyonNo: "desc" }, take: 12, select: { revizyonNo: true, tarih: true, veriJson: true } },
      },
    }),
    prisma.musteri.findMany({ where: GERCEK_MUSTERI,
      orderBy: { ad: "asc" },
      include: { yetkililer: { orderBy: { ad: "asc" }, select: { id: true, ad: true, unvan: true } } },
    }),
    prisma.teklifSablon.findMany({ orderBy: { sira: "asc" } }),
    prisma.marka.findMany({ orderBy: { ad: "asc" } }),
    prisma.urun.findMany({ orderBy: { ad: "asc" } }),
    prisma.proje.findMany({ orderBy: { ad: "asc" } }),
    getTcmbKurlari(), // para birimi değişince fiyat çevirme için (alınamazsa null)
  ]);

  if (!teklif) notFound();

  const seciliSablonIdleri = new Set(teklif.sablonlar.map((s) => s.id));
  // Kayıtlı revizyonların kalem fiyatları (okunamayan / kalemsiz revizyon atlanır)
  const fiyatRevizyonlari: FiyatRevizyonu[] = teklif.revizyonlar.flatMap((r) => {
    try {
      const v = JSON.parse(r.veriJson) as { paraBirimi?: string; kalemler?: Record<string, unknown>[] };
      const sayi = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? x : Number(x) || 0);
      const kalemler = (Array.isArray(v.kalemler) ? v.kalemler : []).map((k) => ({
        bolum: String(k.bolum ?? ""),
        aciklama: String(k.aciklama ?? ""),
        adet: sayi(k.adet),
        birimFiyat: sayi(k.birimFiyat),
        iskontoYuzde: sayi(k.iskontoYuzde),
      }));
      if (!kalemler.length) return [];
      const toplam = Math.round(kalemler.reduce((a, k) => a + k.adet * k.birimFiyat * (1 - k.iskontoYuzde / 100), 0) * 100) / 100;
      return [
        {
          ad: `Rev. ${r.revizyonNo}`,
          tarih: new Intl.DateTimeFormat("tr-TR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "Europe/Istanbul" }).format(r.tarih),
          toplam,
          paraBirimi: String(v.paraBirimi || "TRY"),
          kalemler: kalemler.map((k) => ({ bolum: k.bolum, aciklama: k.aciklama, birimFiyat: k.birimFiyat, iskontoYuzde: k.iskontoYuzde })),
        },
      ];
    } catch {
      return [];
    }
  });
  const kayitliKalemSayisi = teklif.kalemler.filter((k) => k._count.sevkiyatlar + k._count.teslimler > 0).length;

  return (
    <div>
      <Link href={`/panel/teklifler/${teklif.id}`} className="focus-ring text-sm text-metin/60 hover:text-metin mb-6 inline-block">
        ← Teklife dön
      </Link>

      <p className="font-mono text-xs tracking-widest text-soguk-dim uppercase mb-2">
        Düzenleniyor · Şu an Rev. {teklif.revizyonNo}
      </p>
      <h1 className="font-display text-2xl font-semibold text-metin mb-8">Teklifi Düzenle</h1>

      <p className="text-sm text-metin/60 mb-6 bg-soguk-light text-soguk-dim rounded-md px-4 py-3">
        Kaydettiğinde bu teklif Rev. {teklif.revizyonNo + 1} olacak, önceki hali
        otomatik olarak teklif detayındaki revizyon geçmişine kaydedilecek.
      </p>

      {searchParams?.hata === "sevkiyatli-kalem" && (
        <div className="bg-sicak-light text-sicak-dim border border-sicak/30 rounded-md px-4 py-3 mb-6 text-sm">
          <p className="font-semibold">Değişiklikler kaydedilmedi.</p>
          <p className="text-xs mt-1">
            Formdan kaldırdığınız {searchParams.adet ?? ""} kalemin sevkiyat veya teslim kaydı var. Bu kayıtları korumak için
            bu kalemler silinemez. Kalemi silmek yerine adet/fiyat bilgisini güncelleyebilirsiniz.
            (Excel&apos;den kalem yükleme de mevcut kalemleri değiştirdiği için bu uyarıya yol açar.)
          </p>
        </div>
      )}

      {kayitliKalemSayisi > 0 && (
        <p className="text-xs text-metin/60 mb-6 bg-amber-50 border border-amber-200 text-amber-900 rounded-md px-4 py-3">
          Bu teklifte sevkiyat/teslim kaydı olan {kayitliKalemSayisi} kalem var. Bu kalemleri düzenleyebilirsiniz; kayıtları
          korunur. Ancak bu kalemler silinemez.
        </p>
      )}

      <form action={teklifGuncelle} className="bg-yuzey border border-hat rounded-lg p-5">
        <input type="hidden" name="teklifId" value={teklif.id} />

        <label className="block text-xs font-medium text-metin/60 mb-1">Teklif / Proje Adı</label>
        <input
          name="baslik"
          required
          defaultValue={teklif.baslik}
          className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm mb-5"
        />

        <div className="grid sm:grid-cols-3 gap-3 mb-5">
          <MusteriYetkiliSecici
            musteriler={musteriler.map((m) => ({ id: m.id, ad: m.ad, yetkiliAdi: m.yetkiliAdi, yetkililer: m.yetkililer }))}
            varsayilanMusteriId={teklif.musteriId}
            varsayilanYetkiliId={teklif.yetkiliId ?? ""}
            varsayilanMuhatap={teklif.muhatap ?? ""}
          />
          <div>
            <label className="block text-xs font-medium text-metin/60 mb-1">Proje (opsiyonel)</label>
            <select name="projeId" defaultValue={teklif.projeId ?? ""} className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm">
              <option value="">— Proje bağlantısı yok —</option>
              {projeler.map((p) => (
                <option key={p.id} value={p.id}>{p.ad}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid sm:grid-cols-4 gap-3 mb-5">
          <div>
            <label className="block text-xs font-medium text-metin/60 mb-1">Para Birimi</label>
            <select name="paraBirimi" defaultValue={teklif.paraBirimi} className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm">
              <option value="TRY">₺ TRY</option>
              <option value="USD">$ USD</option>
              <option value="EUR">€ EUR</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-metin/60 mb-1">KDV Durumu</label>
            <select name="kdvDurumu" defaultValue={teklif.kdvDahil ? "dahil" : "haric"} className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm">
              <option value="haric">Fiyatlara KDV Hariç</option>
              <option value="dahil">Fiyatlara KDV Dahil</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-metin/60 mb-1">KDV Oranı (%)</label>
            <input
              name="kdvOrani"
              type="number"
              defaultValue={teklif.kdvOrani}
              className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-metin/60 mb-1">Geçerlilik (gün)</label>
            <input
              name="gecerlilikGunu"
              type="number"
              defaultValue={teklif.gecerlilikGunu}
              className="focus-ring w-full border border-hat rounded-md px-3 py-2 text-sm"
            />
          </div>
        </div>

        <TeklifKalemleri
          kurlar={kurlar}
          fiyatRevizyonlari={fiyatRevizyonlari}
          gizliFiyatBolumleri={[...gizliFiyatBolumleri(teklif.fiyatGizliBolumler)]}
          toplamiGorunenBolumleri={[...toplamiGorunenBolumler(teklif.fiyatGizliBolumler)]}
          markalar={markalar.map((m) => ({ id: m.id, ad: m.ad }))}
          urunler={urunler.map((u) => ({
            id: u.id,
            kod: u.kod,
            ad: u.ad,
            markaId: u.markaId,
            birimFiyat: u.listeFiyati,
            paraBirimi: u.paraBirimi,
            birim: u.birim,
          }))}
          baslangic={teklif.kalemler.map((k, i) => ({
            key: i,
            id: k.id, // Mevcut kalem kimliği: sevkiyat/teslim kayıtları bu kaleme bağlı kalır
            bolum: (k as any).bolum || "Genel Kalemler", // Bölüm Desteği
            aciklama: k.aciklama,
            adet: k.adet,
            birim: k.birim,
            birimFiyat: String(k.birimFiyat ?? 0), // Ondalıklı fiyat için String tutuluyor
            iskontoYuzde: String(k.iskontoYuzde ?? 0),
            markaId: k.markaId,
          }))}
        />

        {/* BİRİM FİYAT VE KALEM TOPLAMI GİZLEME DÜZELTMESİ */}
        <label className="flex items-center gap-2 text-sm text-metin/80 my-4 bg-soguk-light/30 p-3 rounded-md border border-hat">
          <input 
            type="checkbox" 
            name="birimFiyatGoster" 
            value="hayir" 
            defaultChecked={!teklif.birimFiyatGoster} 
            className="accent-soguk" 
          />
          <span className="font-medium text-metin">
            PDF Çıktısında Tüm Kalem Fiyatlarını Gizle
          </span>
          <span className="text-xs text-metin/60">
            (Aktif edilirse müşteri hiçbir kalemin birim veya toplam fiyatını göremez, sadece en altta Dip Toplam gösterilir.)
          </span>
        </label>

        <MontajSecimi kalemler={montajKalemleri(urunler)} kurlar={kurlar} />

        <SablonSecici sablonlar={sablonlar} seciliIdler={[...seciliSablonIdleri]} ozelNotlar={ozelNotlariOku(teklif.ozelNotlar)} />

        <div className="flex items-center justify-end border-t border-hat pt-4">
          <KaydetButonu
            basari={null}
            className="focus-ring bg-soguk text-white px-5 py-2 rounded-md text-sm font-medium hover:bg-soguk-dim transition-colors"
          >
            Değişiklikleri Kaydet
          </KaydetButonu>
        </div>
      </form>
    </div>
  );
}
