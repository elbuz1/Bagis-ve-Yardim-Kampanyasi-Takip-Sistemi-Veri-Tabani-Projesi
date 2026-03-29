document.addEventListener('DOMContentLoaded', async () => {
  const urlParams = new URLSearchParams(window.location.search);
  const kampanyaId = urlParams.get('id');

  const selectKampanya = document.getElementById('bagisKampanya');
  const kampanyaSecimGrup = document.getElementById('kampanyaSecimGrup');
  const infoBox = document.getElementById('kampanyaInfoBox');
  const bagisMiktar = document.getElementById('bagisMiktar');

  try {
      const kampanyalar = await DB.getKampanyalar();

      if (selectKampanya) {
          kampanyalar.forEach(k => {
              if (k.AktifMi) {
                  const opt = document.createElement('option');
                  opt.value = k.YardimID;
                  opt.textContent = k.Baslik;
                  selectKampanya.appendChild(opt);
              }
          });
      }

      if (kampanyaId) {
          const seciliKampanya = kampanyalar.find(k => k.YardimID == kampanyaId);

          if (seciliKampanya) {
              selectKampanya.value = kampanyaId;
              if(kampanyaSecimGrup) kampanyaSecimGrup.style.display = 'none';

              if(document.getElementById('kampanyaAd')) document.getElementById('kampanyaAd').textContent = seciliKampanya.Baslik;
              if(document.getElementById('infoToplanan')) document.getElementById('infoToplanan').textContent = '₺' + seciliKampanya.Toplanan.toLocaleString('tr-TR');
              if(document.getElementById('infoHedef')) document.getElementById('infoHedef').textContent = '₺' + seciliKampanya.HedefMiktar.toLocaleString('tr-TR');

              const yuzde = Math.min(100, seciliKampanya.Yuzde || 0);
              if(document.getElementById('infoYuzde')) document.getElementById('infoYuzde').textContent = '%' + yuzde.toFixed(1);

              setTimeout(() => {
                  if(document.getElementById('miniProgressFill')) document.getElementById('miniProgressFill').style.width = yuzde + '%';
              }, 300);

              if(infoBox) infoBox.style.display = 'block';
          } else {
              if(kampanyaSecimGrup) kampanyaSecimGrup.style.display = 'block';
          }
      } else {
          if(kampanyaSecimGrup) kampanyaSecimGrup.style.display = 'block';
      }

  } catch (err) {
      console.error("Kampanyalar yüklenirken hata oluştu:", err);
  }

  document.querySelectorAll('.quick-btn').forEach(btn => {
      btn.addEventListener('click', function() {
          if(bagisMiktar) {
              bagisMiktar.value = this.getAttribute('data-amount');
              bagisMiktar.dispatchEvent(new Event('input'));
          }
      });
  });

  const bagisForm = document.getElementById('bagisForm');
  if(bagisForm) {
      bagisForm.addEventListener('submit', function(e) {
          e.preventDefault();

          const yardimID = document.getElementById('bagisKampanya').value;
          const Ad       = document.getElementById('bagisAd').value.trim();
          const Soyad    = document.getElementById('bagisSoyad').value.trim();
          const Email    = document.getElementById('bagisEmail') ? document.getElementById('bagisEmail').value.trim() : '';
          const Tel      = document.getElementById('bagisTel') ? document.getElementById('bagisTel').value.trim() : '';
          const Miktar   = parseFloat(document.getElementById('bagisMiktar').value);
          const BirimID  = document.getElementById('bagisBirim') ? parseInt(document.getElementById('bagisBirim').value) : 1;
          const Not      = document.getElementById('bagisNot') ? document.getElementById('bagisNot').value.trim() : '';

          if (!Ad || !Soyad || !yardimID || !Miktar || Miktar <= 0) {
              alert('Lütfen ad, soyad, kampanya ve miktar gibi zorunlu alanları doldurun.');
              return;
          }

          const Aciklama = [Not, Tel ? `Tel: ${Tel}` : ''].filter(Boolean).join(' | ');

          window.geciciBagisVerisi = {
              YardimID: yardimID, Ad, Soyad, Email: Email || null, BirimID, Miktar, Aciklama
          };


          const modal = document.getElementById('odemeModal');
          if(modal) modal.style.display = 'flex';
      });
  }
});