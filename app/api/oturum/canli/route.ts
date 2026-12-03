import { NextResponse } from "next/server";
import { oturumuUzat } from "@/lib/oturum";

// Panelde çalışan kullanıcının oturumunu uzatır (components/OturumZamanlayici.tsx birkaç dakikada bir çağırır).
// Oturum düşmüşse 401: tarayıcı giriş sayfasına gider.
export const dynamic = "force-dynamic";

export async function POST() {
  if (!(await oturumuUzat())) return NextResponse.json({ ok: false }, { status: 401 });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
