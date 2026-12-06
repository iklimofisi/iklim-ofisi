-- FİYAT LİSTESİ: bayi alış fiyatına zam % (ör. Niva hava perdeleri +30)
-- Yalnızca YENİ SÜTUN ekler; mevcut hiçbir veriyi silmez veya değiştirmez.
-- Tekrar çalıştırılırsa zarar vermez (IF NOT EXISTS).
-- Neon SQL Editor'de, kodu yayına almadan (push) ÖNCE çalıştırın.

ALTER TABLE "FiyatListesi" ADD COLUMN IF NOT EXISTS "alisZamYuzde" DOUBLE PRECISION;

-- Kontrol (1 satır görünmeli):
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'FiyatListesi' AND column_name = 'alisZamYuzde';
