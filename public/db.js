const DB = (() => {
  async function getKampanyalar() {
    const res = await fetch('/api/kampanyalar');
    return await res.json();
  }
  async function getKampanya(id) {
    const kamps = await getKampanyalar();
    return kamps.find(k => k.YardimID == id);
  }
  async function sp_YeniBagisEkle(data) {
    const res = await fetch('/api/bagis', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'Bağış işlemi başarısız.');
    return result;
  }
  function getParaBirimleri() {
    return [ { BirimID: 1, Kod: 'TRY', Sembol: '₺' } ];
  }
  async function getStats() {
    const kamps = await getKampanyalar();
    const res = await fetch('/api/stats');
    const dbStats = await res.json();
    return {
      kampanya: kamps.filter(k => k.AktifMi).length,
      bagis: dbStats.bagis,
      bagisci: dbStats.bagisci,
      toplamPara: kamps.reduce((sum, k) => sum + k.Toplanan, 0)
    };
  }
  return { getKampanyalar, getKampanya, sp_YeniBagisEkle, getParaBirimleri, getStats };
})();



window.geciciBagisVerisi = null; 

function odemeKapat() {
  document.getElementById('odemeModal').style.display = 'none';
  document.getElementById('odemeFormAlan').style.display = 'block';
  document.getElementById('odemeYukleniyor').style.display = 'none';
}

document.addEventListener('DOMContentLoaded', () => {
  const suAn = new Date();
  const mevcutYil = suAn.getFullYear();
  const mevcutAy = suAn.getMonth() + 1;
  const yilSelect = document.getElementById('kartYil');
  const aySelect = document.getElementById('kartAy');

  if(yilSelect && aySelect) {
    for(let i = 0; i < 10; i++) {
      let opt = document.createElement('option');
      opt.value = mevcutYil + i; opt.innerHTML = mevcutYil + i;
      yilSelect.appendChild(opt);
    }
    function aylariDoldur() {
      aySelect.innerHTML = '';
      let secilenYil = parseInt(yilSelect.value);
      let baslangicAyi = (secilenYil === mevcutYil) ? mevcutAy : 1;
      for(let i = baslangicAyi; i <= 12; i++) {
        let opt = document.createElement('option');
        let ayMetin = i < 10 ? '0' + i : i;
        opt.value = i; opt.innerHTML = ayMetin;
        aySelect.appendChild(opt);
      }
    }
    yilSelect.addEventListener('change', aylariDoldur);
    aylariDoldur();
  }


  const btnOdemeOnayla = document.getElementById('btnOdemeOnayla');
  if(btnOdemeOnayla) {
    btnOdemeOnayla.addEventListener('click', async function() {
      const kIsim = document.getElementById('kartIsim').value;
      const kNo = document.getElementById('kartNo').value.replace(/\s/g, ''); 
      const kAy = document.getElementById('kartAy').value;
      const kYil = document.getElementById('kartYil').value;
      const kCvv = document.getElementById('kartCVV').value;

      if(kNo.length !== 16 || kCvv.length !== 3 || kIsim.trim() === "") {
          alert("Lütfen kart bilgilerini eksiksiz ve 16 hane olacak şekilde girin.");
          return;
      }

      if(!window.geciciBagisVerisi) {
          alert("Bağış verileri bulunamadı, lütfen formu tekrar doldurun.");
          return;
      }

      window.geciciBagisVerisi.KartIsim = kIsim;
      window.geciciBagisVerisi.KartNo = kNo;
      window.geciciBagisVerisi.KartAy = parseInt(kAy);
      window.geciciBagisVerisi.KartYil = parseInt(kYil);
      window.geciciBagisVerisi.KartCVV = kCvv;

      document.getElementById('odemeFormAlan').style.display = 'none';
      document.getElementById('odemeYukleniyor').style.display = 'block';

      setTimeout(async () => {
        try {
          await DB.sp_YeniBagisEkle(window.geciciBagisVerisi);
          
          document.getElementById('odemeYukleniyor').style.display = 'none';
          const basariliEkran = document.getElementById('odemeBasarili');
          
          if(basariliEkran) {
              basariliEkran.style.display = 'block';
              document.getElementById('dekontAdSoyad').textContent = window.geciciBagisVerisi.Ad + ' ' + window.geciciBagisVerisi.Soyad;
              document.getElementById('dekontKampanya').textContent = document.getElementById('kampanyaAd') ? document.getElementById('kampanyaAd').textContent : 'Yardım Kampanyası';
              const bugun = new Date();
              document.getElementById('dekontTarih').textContent = bugun.toLocaleDateString('tr-TR') + ' ' + bugun.toLocaleTimeString('tr-TR');
              document.getElementById('dekontKartNo').textContent = '**** **** **** ' + kNo.slice(-4);
              document.getElementById('dekontMiktar').textContent = '₺ ' + window.geciciBagisVerisi.Miktar;
              document.getElementById('dekontRef').textContent = 'REF-' + Math.floor(100000 + Math.random() * 900000);
          } else {
              alert("Ödemeniz başarıyla alındı. Bağışınız için teşekkür ederiz!");
              window.location.reload();
          }
        } catch (err) {
          alert("Hata: " + err.message);
          odemeKapat();
        }
      }, 2500);
    });
  }
});