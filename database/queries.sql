USE BagisTakipDB;
GO

-- ============================================================
-- TEMEL SQL SORGULARI
-- ============================================================

-- 1. Tüm aktif kampanyaları listele
SELECT YardimID, Baslik, Aciklama, HedefMiktar, OlusturulmaTarihi
FROM YardimBasliklari
WHERE AktifMi = 1
ORDER BY OlusturulmaTarihi DESC;

-- 2. Belirli bir kampanyanın tüm bağışlarını getir
SELECT b.BagisID, bag.Ad, bag.Soyad, b.Miktar, p.Sembol, b.BagisTarihi
FROM Bagislar b
INNER JOIN Bagiscilar    bag ON b.BagisciID = bag.BagisciID
INNER JOIN ParaBirimleri p   ON b.BirimID   = p.BirimID
WHERE b.YardimID = 1
ORDER BY b.BagisTarihi DESC;

-- 3. Tüm bağışçıları listele
SELECT BagisciID, Ad, Soyad, Email, KayitTarihi
FROM Bagiscilar
ORDER BY KayitTarihi DESC;

-- 4. Para birimlerini listele
SELECT * FROM ParaBirimleri;

-- 5. Belirli bir bağışçının tüm bağışları
SELECT y.Baslik, b.Miktar, p.Sembol, b.BagisTarihi
FROM Bagislar b
INNER JOIN YardimBasliklari y ON b.YardimID = y.YardimID
INNER JOIN ParaBirimleri    p ON b.BirimID  = p.BirimID
WHERE b.BagisciID = 1;

-- ============================================================
-- İLERİ SQL SORGULARI
-- ============================================================

-- 6. Her kampanya için toplam bağış miktarı ve yüzde doluluk
SELECT
    y.YardimID,
    y.Baslik,
    y.HedefMiktar,
    ISNULL(SUM(b.Miktar), 0) AS ToplamToplanan,
    CAST(ISNULL(SUM(b.Miktar), 0) * 100.0 / y.HedefMiktar AS DECIMAL(5,2)) AS DolulukYuzdesi,
    p.Sembol
FROM YardimBasliklari y
LEFT JOIN Bagislar b       ON y.YardimID = b.YardimID
LEFT JOIN ParaBirimleri p  ON b.BirimID  = p.BirimID
WHERE y.AktifMi = 1
GROUP BY y.YardimID, y.Baslik, y.HedefMiktar, p.Sembol;

-- 7. En çok bağış yapan bağışçı (TOP 5)
SELECT TOP 5
    bag.Ad + ' ' + bag.Soyad AS BagisciAdi,
    COUNT(b.BagisID)          AS ToplamBagisSayisi,
    SUM(b.Miktar)             AS ToplamMiktar
FROM Bagiscilar bag
INNER JOIN Bagislar b ON bag.BagisciID = b.BagisciID
GROUP BY bag.BagisciID, bag.Ad, bag.Soyad
ORDER BY SUM(b.Miktar) DESC;

-- 8. Hedefine ulaşan kampanyalar (subquery kullanımı)
SELECT y.Baslik, y.HedefMiktar,
    (SELECT ISNULL(SUM(Miktar),0) FROM Bagislar WHERE YardimID = y.YardimID) AS Toplanan
FROM YardimBasliklari y
WHERE (SELECT ISNULL(SUM(Miktar),0) FROM Bagislar WHERE YardimID = y.YardimID) >= y.HedefMiktar;

-- 9. View'dan tüm raporu getir
SELECT * FROM vw_BagisDetayRaporu;

-- 10. Function ile her kampanyanın toplamı (tek satırda)
SELECT
    y.Baslik,
    y.HedefMiktar,
    dbo.fn_ToplamToplanan(y.YardimID) AS Toplanan,
    CASE
        WHEN dbo.fn_ToplamToplanan(y.YardimID) >= y.HedefMiktar THEN 'TAMAMLANDI'
        ELSE 'DEVAM EDİYOR'
    END AS Durum
FROM YardimBasliklari y;

-- 11. Aylık bağış raporu (gruplama + tarih fonksiyonu)
SELECT
    YEAR(b.BagisTarihi)  AS Yil,
    MONTH(b.BagisTarihi) AS Ay,
    COUNT(*)             AS BagisSayisi,
    SUM(b.Miktar)        AS ToplamMiktar
FROM Bagislar b
GROUP BY YEAR(b.BagisTarihi), MONTH(b.BagisTarihi)
ORDER BY Yil DESC, Ay DESC;

-- 12. Bağış yapmamış bağışçılar (LEFT JOIN + NULL kontrolü)
SELECT bag.BagisciID, bag.Ad, bag.Soyad, bag.Email
FROM Bagiscilar bag
LEFT JOIN Bagislar b ON bag.BagisciID = b.BagisciID
WHERE b.BagisID IS NULL;

-- 13. SP kullanımı — güvenli bağış ekleme
EXEC sp_YeniBagisEkle
    @p_YardimID  = 1,
    @p_BagisciID = 2,
    @p_BirimID   = 1,
    @p_Miktar    = 1500.00,
    @p_Aciklama  = N'Hayırlı olsun.';

-- ============================================================
-- GÜVENLİK: SQL Injection Önlemi
-- ============================================================
-- Tüm kullanıcı girdileri Stored Procedure parametreleri
-- veya Node.js mssql kütüphanesi ile parameterized query
-- olarak gönderilir. Örnek:
--
--   request.input('p_Miktar', sql.Decimal(18,2), miktar);
--   request.execute('sp_YeniBagisEkle');
--
-- Böylece giriş değerleri hiçbir zaman doğrudan SQL string'ine
-- eklenmez; injection saldırısı imkânsız hâle gelir.
