-- ============================================================
-- Bağış ve Yardım Kampanyası Takip Sistemi
-- DDL + DML Script  |  BagisTakipDB
-- ============================================================

CREATE DATABASE BagisTakipDB;
GO
USE BagisTakipDB;
GO

-- ============================================================
-- DDL: Tablo Tanımları (3NF uyumlu)
-- ============================================================

-- 1. Adminler
CREATE TABLE Adminler (
    AdminID     INT IDENTITY(1,1) PRIMARY KEY,
    AdSoyad     VARCHAR(100) NOT NULL,
    Email       VARCHAR(100) NOT NULL UNIQUE,
    SifreHash   VARCHAR(255) NOT NULL
);

-- 2. Para Birimleri (ayrı normalizasyon tablosu — 3NF)
CREATE TABLE ParaBirimleri (
    BirimID INT IDENTITY(1,1) PRIMARY KEY,
    Kod     VARCHAR(3)   NOT NULL UNIQUE,
    Sembol  NVARCHAR(5)  NOT NULL
);

-- 3. Yardım / Kampanya Başlıkları
CREATE TABLE YardimBasliklari (
    YardimID          INT IDENTITY(1,1) PRIMARY KEY,
    Baslik            VARCHAR(150)   NOT NULL,
    Aciklama          TEXT,
    HedefMiktar       DECIMAL(18,2)  NOT NULL CHECK (HedefMiktar > 0),
    AktifMi           BIT            DEFAULT 1,
    OlusturanAdminID  INT            NOT NULL,
    OlusturulmaTarihi DATETIME       DEFAULT GETDATE(),
    CONSTRAINT FK_Yardim_Admin FOREIGN KEY (OlusturanAdminID)
        REFERENCES Adminler(AdminID)
);

-- 4. Bağışçılar
CREATE TABLE Bagiscilar (
    BagisciID    INT IDENTITY(1,1) PRIMARY KEY,
    Ad           VARCHAR(50)  NOT NULL,
    Soyad        VARCHAR(50)  NOT NULL,
    Email        VARCHAR(100) UNIQUE,
    KayitTarihi  DATETIME     DEFAULT GETDATE()
);

-- 5. Bağışlar (merkezi işlem tablosu)
CREATE TABLE Bagislar (
    BagisID     INT IDENTITY(1,1) PRIMARY KEY,
    YardimID    INT           NOT NULL,
    BagisciID   INT           NOT NULL,
    BirimID     INT           NOT NULL,
    Miktar      DECIMAL(18,2) NOT NULL CHECK (Miktar > 0),
    Aciklama    VARCHAR(250),
    BagisTarihi DATETIME      DEFAULT GETDATE(),
    CONSTRAINT FK_Bagis_Yardim  FOREIGN KEY (YardimID)  REFERENCES YardimBasliklari(YardimID),
    CONSTRAINT FK_Bagis_Bagisci FOREIGN KEY (BagisciID) REFERENCES Bagiscilar(BagisciID),
    CONSTRAINT FK_Bagis_Birim   FOREIGN KEY (BirimID)   REFERENCES ParaBirimleri(BirimID)
);
GO

-- ============================================================
-- DML: Başlangıç Verileri
-- ============================================================
INSERT INTO Adminler (AdSoyad, Email, SifreHash) VALUES
('Mustafa Enes Elbüz', 'elbuz@bagis.com',  '235037'),
('Mehmetacikyurek',    'mehmet@bagis.com', '235037');

INSERT INTO ParaBirimleri (Kod, Sembol) VALUES
('TRY', N'₺'),
('USD', '$'),
('EUR', N'€');

INSERT INTO YardimBasliklari (Baslik, Aciklama, HedefMiktar, AktifMi, OlusturanAdminID) VALUES
('Ogrencilere Burs Destegi',  'Aileden uzak yasayan ogrencilere burs destegi.',   70000.00, 1, 1),
('Elektrikli Arac Destegi',   'Universite elektrikli araç projesi destegi.',      150000.00, 1, 1),
('Hayvanlara Yem Destegi',    'Sokak hayvanlarına mama destegi.',                  20000.00, 1, 2);

INSERT INTO Bagiscilar (Ad, Soyad, Email) VALUES
('Ahmet', 'Yılmaz', 'ahmet.y@gmail.com'),
('Hale',  'Demir',  'hale.d@gmail.com');

INSERT INTO Bagislar (YardimID, BagisciID, BirimID, Miktar, Aciklama) VALUES
(1, 1, 1, 2500.00, 'Öğrencilere selamlar.'),
(2, 2, 2,  500.00, 'Projede başarılar.'),
(3, 1, 1, 1000.00, 'Hayvanlar aç kalmasın.');
GO

-- ============================================================
-- VIEW: Bağış Detay Raporu
-- ============================================================
CREATE VIEW vw_BagisDetayRaporu AS
SELECT
    b.BagisID,
    bag.Ad + ' ' + bag.Soyad  AS BagisciAdiSoyadi,
    y.Baslik                   AS YardimKampanyasi,
    b.Miktar,
    p.Kod                      AS ParaBirimi,
    p.Sembol                   AS ParaSembol,
    b.Aciklama                 AS BagisNotu,
    b.BagisTarihi
FROM Bagislar b
INNER JOIN Bagiscilar       bag ON b.BagisciID  = bag.BagisciID
INNER JOIN YardimBasliklari y   ON b.YardimID   = y.YardimID
INNER JOIN ParaBirimleri    p   ON b.BirimID    = p.BirimID;
GO

-- ============================================================
-- FUNCTION: Kampanyaya Toplam Bağış Hesapla
-- ============================================================
CREATE FUNCTION fn_ToplamToplanan (@YardimID INT)
RETURNS DECIMAL(18,2)
AS
BEGIN
    DECLARE @Toplam DECIMAL(18,2);
    SELECT @Toplam = ISNULL(SUM(Miktar), 0)
    FROM Bagislar
    WHERE YardimID = @YardimID;
    RETURN @Toplam;
END;
GO

-- ============================================================
-- TRIGGER: Pasif Kampanyaya Bağış Engeli
-- ============================================================
CREATE TRIGGER trg_AktiflikKontrol
ON Bagislar
AFTER INSERT
AS
BEGIN
    DECLARE @YardimDurumu BIT;
    SELECT @YardimDurumu = y.AktifMi
    FROM inserted i
    INNER JOIN YardimBasliklari y ON i.YardimID = y.YardimID;

    IF (@YardimDurumu = 0)
    BEGIN
        RAISERROR('Bu yardım kampanyası tamamlanmıştır, bağışlar kabul edilemez.', 16, 1);
        ROLLBACK TRANSACTION;
    END
END;
GO

-- ============================================================
-- STORED PROCEDURE: Yeni Bağış Ekle (SQL Injection korumalı)
-- ============================================================
CREATE PROCEDURE sp_YeniBagisEkle
    @p_YardimID  INT,
    @p_BagisciID INT,
    @p_BirimID   INT,
    @p_Miktar    DECIMAL(18,2),
    @p_Aciklama  VARCHAR(250)
AS
BEGIN
    SET NOCOUNT ON;
    INSERT INTO Bagislar (YardimID, BagisciID, BirimID, Miktar, Aciklama)
    VALUES (@p_YardimID, @p_BagisciID, @p_BirimID, @p_Miktar, @p_Aciklama);
    PRINT 'Bağış işlemi başarıyla tamamlanmıştır.';
END;
GO

-- ============================================================
-- Örnek Kullanımlar
-- ============================================================
SELECT * FROM vw_BagisDetayRaporu;

SELECT
    y.Baslik                    AS YardimKampanyasi,
    SUM(b.Miktar)               AS ToplamToplananPara,
    p.Kod                       AS ParaBirimi,
    dbo.fn_ToplamToplanan(y.YardimID) AS FonksiyonSonucu
FROM Bagislar b
INNER JOIN YardimBasliklari y ON b.YardimID = y.YardimID
INNER JOIN ParaBirimleri    p ON b.BirimID  = p.BirimID
GROUP BY y.Baslik, p.Kod, y.YardimID;

EXEC sp_YeniBagisEkle @p_YardimID=1, @p_BagisciID=1, @p_BirimID=1, @p_Miktar=500.00, @p_Aciklama='Test bağışı';
