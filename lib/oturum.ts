import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { saltOkunurMu, gorebilir, yazabilir, ROL_ETIKET, type Bolum } from "@/lib/roller";

// OTURUM SÜRESİ (her kullanıcı için aynı)
//   • Boşta kalma: panelde BOSTA_KALMA_DK dakika fare / klavye / dokunma olmazsa çıkış yapılır.
//     Tarayıcıdaki sayaç (components/OturumZamanlayici.tsx) kullanıcı çalıştıkça birkaç dakikada bir
//     /api/oturum/canli ile oturumu uzatır; uzatılmayan oturum sunucuda da kendiliğinden düşer.
//   • En uzun oturum: girişten OTURUM_EN_UZUN_SAAT saat sonra, kullanılsa da yeniden giriş istenir.
export const BOSTA_KALMA_DK = 60;
export const OTURUM_EN_UZUN_SAAT = 12;
// Sunucudaki süre sayaçtan biraz uzun: tarayıcı en geç 5 dakikada bir uzattığı için arada düşmesin
export const SUNUCU_BOSTA_MS = (BOSTA_KALMA_DK + 5) * 60 * 1000;
export const oturumSonu = (baslangic: Date) => new Date(baslangic.getTime() + OTURUM_EN_UZUN_SAAT * 60 * 60 * 1000);

async function gecerliOturum() {
  const token = cookies().get("oturum")?.value;
  if (!token) return null;

  const oturum = await prisma.session.findUnique({
    where: { token },
    include: { kullanici: true },
  });

  const simdi = new Date();
  if (!oturum || oturum.expiresAt < simdi || oturumSonu(oturum.createdAt) < simdi) return null;
  return oturum;
}

export async function suankiKullanici() {
  return (await gecerliOturum())?.kullanici ?? null;
}

// Kullanıcı panelde çalışıyor: oturumun boşta kalma süresi yeniden başlar (en uzun oturum sınırını aşmaz).
// Oturum geçersizse false.
export async function oturumuUzat(): Promise<boolean> {
  const oturum = await gecerliOturum();
  if (!oturum) return false;
  const yeni = new Date(Math.min(Date.now() + SUNUCU_BOSTA_MS, oturumSonu(oturum.createdAt).getTime()));
  await prisma.session.update({ where: { token: oturum.token }, data: { expiresAt: yeni } }).catch(() => undefined);
  return true;
}

// Panel işlemleri için: giriş yapılmamışsa (veya oturum süresi dolmuşsa)
// hiçbir işlem yapılmaz, kullanıcı giriş sayfasına yönlendirilir.
export async function girisZorunlu() {
  const kullanici = await suankiKullanici();
  if (!kullanici) redirect("/panel/giris");
  return kullanici;
}

// Kayıt değiştiren her sunucu işlemi için: giriş zorunlu; "Yönetici (izleme)" hesabı
// hiçbir kaydı değiştiremez. Bölüm verilirse kullanıcının o bölümde yazma yetkisi aranır.
export async function islemZorunlu(bolum?: Bolum) {
  const kullanici = await girisZorunlu();
  if (saltOkunurMu(kullanici.rol)) throw new Error("Bu hesap yalnız görüntüleme yetkisine sahip; kayıt değiştiremez.");
  if (bolum && !yazabilir(kullanici.rol, bolum))
    throw new Error(`Bu işlem için yetkiniz yok (${ROL_ETIKET[kullanici.rol] ?? kullanici.rol}).`);
  return kullanici;
}

// İndirme adresleri (api) için: giriş + verilen bölümlerden birini görme yetkisi; yoksa null
export async function apiYetkisi(...bolumler: Bolum[]) {
  const kullanici = await suankiKullanici();
  if (!kullanici) return null;
  if (bolumler.length && !bolumler.some((b) => gorebilir(kullanici.rol, b))) return null;
  return kullanici;
}

// Panel sayfaları için: kullanıcının bölümü görme yetkisi yoksa Özet'e döner.
export async function sayfaYetkisi(bolum: Bolum) {
  const kullanici = await girisZorunlu();
  if (!gorebilir(kullanici.rol, bolum)) redirect("/panel?yetki=yok");
  return kullanici;
}
