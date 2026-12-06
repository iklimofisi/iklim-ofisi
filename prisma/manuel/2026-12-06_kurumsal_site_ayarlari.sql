-- KURUMSAL SİTE AYARLARI (Panel → Ayarlar → Kurumsal site)
-- Yalnızca YENİ SÜTUN ekler; mevcut hiçbir veriyi silmez veya değiştirmez.
-- Tekrar çalıştırılırsa zarar vermez (IF NOT EXISTS).
-- Neon SQL Editor'de, kodu yayına almadan (push) ÖNCE çalıştırın.

ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "markaNotu" TEXT;
ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "markaNotuEn" TEXT;
ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "markaNotuDe" TEXT;
ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "markaNotuBelgede" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "instagram" TEXT;
ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "linkedin" TEXT;
ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "facebook" TEXT;
ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "youtube" TEXT;
ALTER TABLE "SirketAyarlari" ADD COLUMN IF NOT EXISTS "hakkimizda" TEXT;

-- Kontrol (9 satır görünmeli):
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'SirketAyarlari'
  AND column_name IN ('markaNotu','markaNotuEn','markaNotuDe','markaNotuBelgede','instagram','linkedin','facebook','youtube','hakkimizda')
ORDER BY column_name;
