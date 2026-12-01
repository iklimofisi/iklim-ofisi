import { durumFiltresi } from "@/lib/teklif-durum";
import { musteriEtiketi } from "@/lib/musterisiz";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { apiYetkisi } from "@/lib/oturum";
import { csvOlustur, csvYaniti } from "@/lib/csv";
import { teklifToplamlari } from "@/lib/teklif-hesap";

const durumEtiket: Record<string, string> = {
  BEKLEMEDE: "Beklemede",
  ONAYLANDI: "Onaylandı",
  REDDEDILDI: "Reddedildi",
};

// Türkiye saatine göre gün (UTC'de bir önceki güne kaymasın)
const trGun = (d: Date) => new Date(d.getTime() + 3 * 3600 * 1000).toISOString().slice(0, 10);

export async function GET(req: NextRequest) {
  const kullanici = await apiYetkisi("teklif");
  if (!kullanici) return new Response("Yetkisiz", { status: 401 });

  const sp = req.nextUrl.searchParams;
  // Teklifler sayfasıyla aynı: arşivlenen teklifler yalnız "Arşiv" görünümünden aktarılır
  const arsiv = sp.get("arsiv") === "1";
  const musteri = sp.get("musteri");
  const proje = sp.get("proje");
  const no = sp.get("no");
  const durum = sp.get("durum");
  const hazirlayan = sp.get("hazirlayan");
  const baslangic = sp.get("baslangic");
  const bitis = sp.get("bitis");
  const min = sp.get("min") ? Number(sp.get("min")) : null;
  const max = sp.get("max") ? Number(sp.get("max")) : null;

  const teklifler = await prisma.teklif.findMany({
    where: {
      arsivTarihi: arsiv ? { not: null } : null,
      ...(musteri ? { musteriId: musteri } : {}),
      ...(proje ? { baslik: { contains: proje, mode: "insensitive" } } : {}),
      ...(no ? { teklifNo: Number(no) || -1 } : {}),
      ...durumFiltresi(durum),
      ...(hazirlayan ? { olusturanKullaniciId: hazirlayan } : {}),
      ...(baslangic || bitis
        ? {
            tarih: {
              ...(baslangic ? { gte: new Date(baslangic) } : {}),
              ...(bitis ? { lte: new Date(bitis + "T23:59:59") } : {}),
            },
          }
        : {}),
    },
    include: { musteri: true, kalemler: true },
    orderBy: { tarih: "desc" },
  });

  const satirlar = teklifler
    .map((t) => {
      // Listede gösterilenle aynı tutar: iskonto sonrası, KDV hariç
      const toplam = teklifToplamlari(t).araToplam;
      return { t, toplam };
    })
    .filter(({ toplam }) => (min === null || toplam >= min) && (max === null || toplam <= max))
    .map(({ t, toplam }) => [
      `TKL-${String(t.teklifNo).padStart(4, "0")}`,
      t.baslik,
      musteriEtiketi(t.musteriId, t.musteri.ad, t.muhatap),
      trGun(t.tarih),
      durumEtiket[t.durum] ?? t.durum,
      t.paraBirimi,
      toplam.toFixed(2),
    ]);

  const csv = csvOlustur(
    ["Teklif No", "Proje Adı", "Müşteri", "Tarih", "Durum", "Para Birimi", "Toplam Tutar (KDV hariç)"],
    satirlar
  );

  return csvYaniti(`teklifler-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
