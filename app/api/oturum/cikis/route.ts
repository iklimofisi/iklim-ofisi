import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

// Boşta kalma süresi dolunca tarayıcı buradan çıkış yapar (oturum silinir, çerez kalkar).
// Yalnız POST: bir bağlantı ya da resim isteğiyle kimse dışarıdan çıkış yaptıramaz.
export const dynamic = "force-dynamic";

export async function POST() {
  const token = cookies().get("oturum")?.value;
  if (token) await prisma.session.delete({ where: { token } }).catch(() => undefined);
  cookies().delete("oturum");
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
