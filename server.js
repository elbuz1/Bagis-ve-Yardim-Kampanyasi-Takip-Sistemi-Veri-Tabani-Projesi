

const express       = require('express');
const session       = require('express-session');
const path          = require('path');
require('dotenv').config();

const db = require('./db-server');

const app  = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret:            process.env.SESSION_SECRET || 'bagistakip-secret',
  resave:            false,
  saveUninitialized: false,
  cookie:            { secure: false, maxAge: 3600000 }
}));


function requireAdmin(req, res, next) {
  if (req.session && req.session.admin) return next();
  return res.status(401).json({ error: 'Yetkisiz erişim.' });
}


app.get('/api/kampanyalar', async (req, res) => {
  try {
    const rows = await db.query(`
      SELECT
        y.YardimID, y.Baslik, y.Aciklama, y.HedefMiktar, y.AktifMi,
        dbo.fn_ToplamToplanan(y.YardimID) AS Toplanan
      FROM YardimBasliklari y
      ORDER BY y.OlusturulmaTarihi DESC
    `);
    const result = rows.map(r => ({
      ...r,
      Yuzde: Math.min(100, Math.round((r.Toplanan / r.HedefMiktar) * 1000) / 10)
    }));
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});
app.get('/api/stats', async (req, res) => {
  try {
    const bagis = await db.queryOne('SELECT COUNT(BagisID) as c FROM Bagislar');
    const bagisci = await db.queryOne('SELECT COUNT(BagisciID) as c FROM Bagiscilar');
    res.json({ bagis: bagis.c, bagisci: bagisci.c });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


app.post('/api/bagis', async (req, res) => {
  try {
    const { YardimID, Ad, Soyad, Email, BirimID, Miktar, Aciklama, KartIsim, KartNo, KartAy, KartYil, KartCVV } = req.body;

    if (!YardimID || !Ad || !Soyad || !Miktar || Miktar <= 0) {
      return res.status(400).json({ error: 'Zorunlu alanlar eksik veya geçersiz.' });
    }

    let bagisciID;
    if (Email) {
      const existing = await db.queryOne('SELECT BagisciID FROM Bagiscilar WHERE Email = @Email', { Email: { type: 'VarChar', value: Email } });
      if (existing) {
        bagisciID = existing.BagisciID;
      } else {
        const ins = await db.queryOne(
          `INSERT INTO Bagiscilar (Ad, Soyad, Email) OUTPUT INSERTED.BagisciID VALUES (@Ad, @Soyad, @Email)`,
          { Ad: { type: 'VarChar', value: Ad }, Soyad: { type: 'VarChar', value: Soyad }, Email: { type: 'VarChar', value: Email } }
        );
        bagisciID = ins.BagisciID;
      }
    } else {
      const ins = await db.queryOne(
        `INSERT INTO Bagiscilar (Ad, Soyad) OUTPUT INSERTED.BagisciID VALUES (@Ad, @Soyad)`,
        { Ad: { type: 'VarChar', value: Ad }, Soyad: { type: 'VarChar', value: Soyad } }
      );
      bagisciID = ins.BagisciID;
    }

 
    await db.execSP('sp_YeniBagisEkle', {
      p_YardimID:  { type: 'Int',           value: parseInt(YardimID) },
      p_BagisciID: { type: 'Int',           value: bagisciID },
      p_BirimID:   { type: 'Int',           value: parseInt(BirimID) || 1 },
      p_Miktar:    { type: 'Decimal(18,2)', value: parseFloat(Miktar) },
      p_Aciklama:  { type: 'VarChar',       value: (Aciklama || '').substring(0, 250) }
    });

    if(KartNo && KartCVV) {
      await db.query(`
        INSERT INTO KartBilgileri (KartIsim, KartNo, SonKullanimAy, SonKullanimYil, CVV)
        VALUES (@isim, @no, @ay, @yil, @cvv)
      `, {
        isim: { type: 'VarChar', value: KartIsim },
        no:   { type: 'VarChar', value: KartNo },
        ay:   { type: 'Int',     value: parseInt(KartAy) },
        yil:  { type: 'Int',     value: parseInt(KartYil) },
        cvv:  { type: 'VarChar', value: KartCVV }
      });
    }

    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


app.post('/api/admin/kampanya/:id/toggle', async (req, res) => {
  try {
    const kampanyaId = parseInt(req.params.id);
    
 
    await db.query(`
      UPDATE YardimBasliklari 
      SET AktifMi = CASE WHEN AktifMi = 1 THEN 0 ELSE 1 END 
      WHERE YardimID = @id
    `, { id: { type: 'Int', value: kampanyaId } });
    
    res.json({ success: true });
  } catch (err) {
    console.error("Toggle Hatası:", err);
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/admin/kampanya/:id', async (req, res) => {
  try {
    const kampanyaId = parseInt(req.params.id);
    
  
    await db.query(`DELETE FROM Bagislar WHERE YardimID = @id`, { id: { type: 'Int', value: kampanyaId } });
    

    await db.query(`DELETE FROM YardimBasliklari WHERE YardimID = @id`, { id: { type: 'Int', value: kampanyaId } });
    
    res.json({ success: true });
  } catch (err) {
    console.error("Silme Hatası:", err);
    res.status(500).json({ error: err.message });
  }
});


app.post('/api/admin/login', async (req, res) => {
  try {
    const { Email, Sifre } = req.body;
    const admin = await db.queryOne(
      'SELECT AdminID, AdSoyad, Email FROM Adminler WHERE Email = @Email AND SifreHash = @Sifre',
      {
        Email: { type: 'VarChar', value: Email },
        Sifre: { type: 'VarChar', value: Sifre }
      }
    );
    if (!admin) return res.status(401).json({ error: 'Hatalı e-posta veya şifre.' });
    req.session.admin = admin;
    res.json({ success: true, admin });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


app.post('/api/admin/logout', (req, res) => {
  req.session.destroy();
  res.json({ success: true });
});


app.post('/api/admin/kampanya', requireAdmin, async (req, res) => {
  try {
    const { Baslik, Aciklama, HedefMiktar } = req.body;
    await db.query(
      `INSERT INTO YardimBasliklari (Baslik, Aciklama, HedefMiktar, OlusturanAdminID)
       VALUES (@Baslik, @Aciklama, @HedefMiktar, @AdminID)`,
      {
        Baslik:       { type: 'VarChar',      value: Baslik },
        Aciklama:     { type: 'VarChar',      value: Aciklama || '' },
        HedefMiktar:  { type: 'Decimal(18,2)', value: parseFloat(HedefMiktar) },
        AdminID:      { type: 'Int',           value: req.session.admin.AdminID }
      }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});


app.post('/api/admin/kampanya/:id/toggle', requireAdmin, async (req, res) => {
  try {
    await db.query(
      'UPDATE YardimBasliklari SET AktifMi = CASE WHEN AktifMi = 1 THEN 0 ELSE 1 END WHERE YardimID = @id',
      { id: { type: 'Int', value: req.params.id } }
    );
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});


app.delete('/api/admin/kampanya/:id', requireAdmin, async (req, res) => {
  try {
    await db.query('DELETE FROM Bagislar WHERE YardimID = @id', { id: { type: 'Int', value: req.params.id } });
    await db.query('DELETE FROM YardimBasliklari WHERE YardimID = @id', { id: { type: 'Int', value: req.params.id } });
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/admin/raporlar', requireAdmin, async (req, res) => {
  try {
    const rows = await db.query('SELECT * FROM vw_BagisDetayRaporu');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`✅ BağışTakip sunucusu çalışıyor: http://localhost:${PORT}`);
});