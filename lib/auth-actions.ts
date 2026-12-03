"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { girisKaydet } from "@/lib/islem-kaydi";
import { SUNUCU_BOSTA_MS, oturumSonu } from "@/lib/oturum";

export async function girisYap(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const sifre = String(formData.get("sifre") ?? "");

  const kullanici = email ? await prisma.kullanici.findUnique({ where: { email } }) : null;
  const dogruMu = kullanici ? await bcrypt.compare(sifre, kullanici.sifreHash) : false;

  if (!kullanici || !dogruMu) {
    await girisKaydet(kullanici, email, false);
    // Şifre denemelerini yavaşlatmak için kısa bekleme
    await new Promise((r) => setTimeout(r, 800));
    redirect("/panel/giris?hata=1");
  }

  await girisKaydet(kullanici, email, true);

  // Oturum boşta kalınca düşer (bkz. lib/oturum.ts); çerez en uzun oturum süresi kadar yaşar
  const simdi = new Date();
  const expiresAt = new Date(simdi.getTime() + SUNUCU_BOSTA_MS);
  const oturum = await prisma.session.create({
    data: { kullaniciId: kullanici.id, expiresAt, createdAt: simdi },
  });

  cookies().set("oturum", oturum.token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: oturumSonu(simdi),
  });

  redirect("/panel");
}

export async function cikisYap() {
  const token = cookies().get("oturum")?.value;
  if (token) {
    await prisma.session.delete({ where: { token } }).catch(() => {});
  }
  cookies().delete("oturum");
  redirect("/panel/giris");
}
