-- FİYAT LİSTESİ MÜŞTERİ LİNKİNE ÖZEL İSKONTO
-- Her linkin kendi iskontosu olur: listenin iskontosu sonradan değişse de gönderilmiş linkler etkilenmez.
-- 1) Yeni sütun eklenir (hiçbir veri silinmez).
-- 2) Şu an var olan linklere, bugün gördükleri fiyat bozulmasın diye listenin ŞU ANKİ iskontosu yazılır
--    (yalnız iskontosu henüz boş olan linklere; tekrar çalıştırılırsa hiçbir şeyi değiştirmez).
-- Neon SQL Editor'de, kodu yayına almadan (push) ÖNCE çalıştırın.

ALTER TABLE "FiyatListesiPaylasim" ADD COLUMN IF NOT EXISTS "iskontoYuzde" DOUBLE PRECISION;

UPDATE "FiyatListesiPaylasim" p
SET "iskontoYuzde" = f."iskontoYuzde"
FROM "FiyatListesi" f
WHERE f.id = p."listeId" AND p."iskontoYuzde" IS NULL;

-- Kontrol: her linkin iskontosu
SELECT f.baslik, p.alici, p."iskontoYuzde", p."iptalTarihi" IS NOT NULL AS iptal
FROM "FiyatListesiPaylasim" p JOIN "FiyatListesi" f ON f.id = p."listeId"
ORDER BY f.baslik, p."createdAt";
