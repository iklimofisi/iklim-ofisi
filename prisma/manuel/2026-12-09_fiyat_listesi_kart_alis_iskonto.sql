-- Fiyat listesi: 3. fiyatın (ör. Kredi Kartı) kendi alış iskontosu (nakit ve kart alış iskontosu farklı olan listeler, ör. Rota).
-- Yalnız ekleme yapar; mevcut veriye dokunmaz. Boş = genel alış iskontosu kullanılır (eski listeler aynı çalışır).
ALTER TABLE "FiyatListesi" ADD COLUMN IF NOT EXISTS "kartAlisIskontoYuzde" DOUBLE PRECISION;
