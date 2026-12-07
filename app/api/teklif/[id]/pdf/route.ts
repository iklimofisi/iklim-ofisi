import { NextRequest } from "next/server";
import { apiYetkisi } from "@/lib/oturum";
import { belgeTeklifi } from "@/lib/teklif-paylasim";
import { teklifPdfOlustur } from "@/lib/pdf-olustur";
import { getSirketAyarlari } from "@/lib/sirket";
import { ilkHazirlanmaTarihi } from "@/lib/teklif-hesap";
import { teklifBelgeKodu, teklifDosyaAdi, pdfDosyaBasligi } from "@/lib/teklif-dosya-adi";

// Panel: teklifin PDF'i (müşteriye e-postayla giden PDF ile aynı).
// Teklif listesindeki "Önizle" penceresi ve "PDF indir" bunu kullanır.
// Yalnızca giriş yapmış kullanıcılar açabilir. ?indir=1 → dosya olarak indirir.
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  if (!(await apiYetkisi("teklif", "siparis"))) return new Response("Yetkisiz", { status: 401 });

  const teklif = await belgeTeklifi(params.id);
  if (!teklif) return new Response("Teklif bulunamadı", { status: 404 });

  const sirket = await getSirketAyarlari();
  const pdf = await teklifPdfOlustur(teklif, sirket);
  // Dosya adı teklifin adıyla: "İklim Ofisi - <teklif adı> - IKL-2026-00042.pdf"
  const ad = teklifDosyaAdi(teklif.baslik, teklifBelgeKodu(teklif.teklifNo, ilkHazirlanmaTarihi(teklif)));
  const indir = req.nextUrl.searchParams.get("indir") === "1";

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": pdfDosyaBasligi(ad, indir),
      "Cache-Control": "private, no-store",
    },
  });
}
