-- 2026-11-28 · Dövizli teklifte müşteriye bildirilen TL karşılığının kuru
-- Yalnız sütun EKLER; hiçbir kayıt silinmez ya da değişmez. Push ETMEDEN ÖNCE Neon SQL Editor içinde çalıştırın.
-- Birden çok kez çalıştırmak zararsızdır.

ALTER TABLE "Teklif" ADD COLUMN IF NOT EXISTS "musteriKur" DOUBLE PRECISION;
ALTER TABLE "Teklif" ADD COLUMN IF NOT EXISTS "musteriKurKaynagi" TEXT;
ALTER TABLE "Teklif" ADD COLUMN IF NOT EXISTS "musteriKurTarihi" TIMESTAMP(3);
