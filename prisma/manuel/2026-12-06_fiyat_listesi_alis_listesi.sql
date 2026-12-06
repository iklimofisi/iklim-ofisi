-- FİYAT LİSTESİ: panelden yüklenen tedarikçi alış listesi + "satış = alış + kâr %"
-- Yalnızca YENİ SÜTUN ekler; mevcut hiçbir veriyi silmez veya değiştirmez.
-- Tekrar çalıştırılırsa zarar vermez (IF NOT EXISTS).
-- Neon SQL Editor'de, kodu yayına almadan (push) ÖNCE çalıştırın.

ALTER TABLE "FiyatListesi" ADD COLUMN IF NOT EXISTS "alisListesi" TEXT;
ALTER TABLE "FiyatListesi" ADD COLUMN IF NOT EXISTS "satisKarYuzde" DOUBLE PRECISION;

-- Kontrol (2 satır görünmeli):
SELECT column_name, data_type FROM information_schema.columns
WHERE table_name = 'FiyatListesi' AND column_name IN ('alisListesi', 'satisKarYuzde')
ORDER BY column_name;
