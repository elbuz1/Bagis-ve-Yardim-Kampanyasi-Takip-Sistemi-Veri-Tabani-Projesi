# Bağış ve Yardım Kampanyası Takip Sistemi

Web tabanlı bağış ve yardım kampanyası yönetim sistemi.  
**Kurs Proje Konuları:** ER Diyagramı, İlişkisel Şema, Normalizasyon (3NF), DDL/DML, View, SP, Trigger, Function, SQL Injection Önlemi.

---

## 🗂️ Proje Yapısı

```
├── public/
│   ├── index.html       — Anasayfa (kampanyalar + progress bar)
│   ├── bagis.html       — Bağış formu
│   ├── style.css        — Premium dark-theme CSS
│   ├── app.js           — Anasayfa mantığı
│   ├── bagis.js         — Bağış formu mantığı
│   ├── db.js            — LocalStorage DB simülasyonu (SP/View/Trigger/Function)
│   └── admin/
│       ├── login.html   — Admin girişi
│       ├── panel.html   — Admin paneli
│       ├── admin.css    — Admin stilleri
│       └── admin.js     — Admin mantığı
├── database/
│   ├── setup.sql        — DDL + DML + View + SP + Trigger + Function
│   └── queries.sql      — Temel + İleri SQL sorguları
├── server.js            — Node.js backend (Node.js kurulunca kullanılır)
├── db-server.js         — SQL Server bağlantısı
├── .env.example         — Ortam değişkenleri şablonu
└── README.md
```

---

## 🚀 Kullanım (Sunucusuz)

`public/index.html` dosyasını doğrudan tarayıcıda açın.  
Tüm veriler `localStorage`'a kaydedilir.

## 🚀 Kullanım (Node.js + SQL Server)

```bash
# 1. Bağımlılıkları yükle
npm install

# 2. .env.example dosyasını .env olarak kopyala ve düzenle
copy .env.example .env

# 3. SSMS'de setup.sql scriptini çalıştır

# 4. Sunucuyu başlat
npm start

# 5. Tarayıcıda aç
http://localhost:3000
```

---

## 📊 ER Diyagramı

```
Adminler ──────────────────────────────────────────────────┐
(AdminID PK, AdSoyad, Email UK, SifreHash)                  │
                                                             │ OlusturanAdminID FK
YardimBasliklari ─────────────────────────────────────────┐│
(YardimID PK, Baslik, Aciklama, HedefMiktar, AktifMi,      ││
 OlusturanAdminID FK→Adminler, OlusturulmaTarihi)          ││
                    │                                       ││
    YardimID FK     │                                       ││
                    ▼                                       ││
Bagislar ─────────────────────────────────────────────────┘│
(BagisID PK, YardimID FK, BagisciID FK, BirimID FK,        │
 Miktar, Aciklama, BagisTarihi)                            │
    │                       │                              │
BagisciID FK          BirimID FK                          │
    │                       │                              │
    ▼                       ▼                              │
Bagiscilar           ParaBirimleri                        ─┘
(BagisciID PK,       (BirimID PK,
 Ad, Soyad,           Kod UK,
 Email UK,            Sembol)
 KayitTarihi)
```

---

## 📐 İlişkisel Şema + Kısıtlar

| Tablo | PK | UK | FK | CHECK |
|---|---|---|---|---|
| Adminler | AdminID | Email | — | — |
| ParaBirimleri | BirimID | Kod | — | — |
| YardimBasliklari | YardimID | — | OlusturanAdminID→Adminler | HedefMiktar > 0 |
| Bagiscilar | BagisciID | Email | — | — |
| Bagislar | BagisID | — | YardimID, BagisciID, BirimID | Miktar > 0 |

---

## 📏 Normalizasyon — 3NF

**1NF:** Tüm sütunlar atomik değer taşır, tekrarlayan grup yok.  
**2NF:** Her tablo tek bir PK'ya sahip; kısmi bağımlılık yok.  
**3NF:** Para birimi bilgisi (`ParaBirimleri`), kampanya bilgisi (`YardimBasliklari`) ve admin bilgisi (`Adminler`) ayrı tablolara taşındı — geçişli bağımlılık yok.

---

## 🛡️ SQL Injection Önlemi

- **Frontend (db.js):** Tüm kullanıcı girdileri JS nesnesi olarak işlenir, string birleştirme yapılmaz.
- **Backend (server.js):** `mssql` paketi `request.input()` ile parameterized query kullanır.
- **SP:** `sp_YeniBagisEkle` stored procedure'ü tüm bağışları parametreli alır.

```javascript
// Güvenli örnek (server.js)
const request = pool.request();
request.input('Miktar', sql.Decimal(18,2), miktar); // Parameterized
const result = await request.execute('sp_YeniBagisEkle');
```

---

## 🔑 Veritabanı Nesneleri

| Nesne | Ad | Açıklama |
|---|---|---|
| VIEW | `vw_BagisDetayRaporu` | JOIN'li bağış detay raporu |
| FUNCTION | `fn_ToplamToplanan(@YardimID)` | Kampanya toplam bağışı |
| TRIGGER | `trg_AktiflikKontrol` | Pasif kampanyaya bağışı engeller |
| SP | `sp_YeniBagisEkle` | SQL injection güvenli bağış ekleme |

---

## 👤 Admin Bilgileri (Test)

| E-posta | Şifre |
|---|---|
| elbuz@bagis.com | 235037 |
| mehmet@bagis.com | 235037 |
