const adminData = JSON.parse(sessionStorage.getItem('bagisAdmin') || 'null');
if (!adminData) window.location.href = 'login.html';

function fmtMoney(n) { return new Intl.NumberFormat('tr-TR').format(n || 0); }
function fmtDate(str) {
  if (!str) return '—';
  return new Date(str).toLocaleString('tr-TR', { day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit' });
}

document.getElementById('sidebarAdminName').textContent = adminData.AdSoyad;

document.querySelectorAll('[data-page]').forEach(btn => {
  btn.addEventListener('click', () => {
    const page = btn.dataset.page;
    document.querySelectorAll('.page-section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.sidebar-link').forEach(b => b.classList.remove('active'));
    document.getElementById('page' + capitalise(page)).classList.add('active');
    btn.classList.add('active');
    loadPage(page);
  });
});

function capitalise(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

document.getElementById('btnCikis').addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST' });
  sessionStorage.removeItem('bagisAdmin');
  window.location.href = 'login.html';
});

function loadPage(page) {
  switch (page) {
    case 'dashboard':    renderDashboard(); break;
    case 'kampanyalar':  renderKampanyalar(); break;
    case 'bagislar':     renderBagislar(); break;
    case 'bagiscilar':   renderBagiscilar(); break;
    case 'raporlar':     renderRaporlar(); break;
  }
}

async function fetchKampanyalar() {
  const res = await fetch('/api/kampanyalar'); return await res.json();
}
async function fetchRaporlar() {
  const res = await fetch('/api/admin/raporlar'); return await res.json();
}


async function renderDashboard() {
  const kampanyalar = await fetchKampanyalar();
  const rapor = await fetchRaporlar();
  
  const aktifKampanyaSayisi = kampanyalar.filter(k => k.AktifMi).length;
  const toplamBagisSayisi = rapor.length;
  const toplamPara = rapor.reduce((sum, r) => sum + r.Miktar, 0);
  const uniqueBagiscilar = new Set(rapor.map(r => r.BagisciAdiSoyadi)).size;

  document.getElementById('statsRow').innerHTML = `
    <div class="stat-card"><div class="stat-card-icon blue"></div><div><div class="stat-val">${aktifKampanyaSayisi}</div><div class="stat-lbl">Aktif Kampanya</div></div></div>
    <div class="stat-card"><div class="stat-card-icon green"></div><div><div class="stat-val">${toplamBagisSayisi}</div><div class="stat-lbl">Toplam Bağış</div></div></div>
    <div class="stat-card"><div class="stat-card-icon gold"></div><div><div class="stat-val">${uniqueBagiscilar}</div><div class="stat-lbl">Bağışçı Sayısı</div></div></div>
    <div class="stat-card"><div class="stat-card-icon purple"></div><div><div class="stat-val">₺${fmtMoney(toplamPara)}</div><div class="stat-lbl">Toplam Para</div></div></div>
  `;

  const tbl = document.getElementById('tblSonBagislar');
  if (rapor.length === 0) {
    tbl.innerHTML = '<tr class="empty-row"><td colspan="5">Henüz bağış yok.</td></tr>';
  } else {
    tbl.innerHTML = rapor.slice(0, 8).map(r => `
      <tr><td class="bold">#${r.BagisID}</td><td>${r.BagisciAdiSoyadi}</td><td>${r.YardimKampanyasi}</td>
      <td class="bold">${r.ParaSembol}${fmtMoney(r.Miktar)}</td><td>${fmtDate(r.BagisTarihi)}</td></tr>`).join('');
  }

  const tbl2 = document.getElementById('tblKampanyaDurumlar');
  tbl2.innerHTML = kampanyalar.map(k => {
    const pct = Math.min(100, k.Yuzde);
    const badge = k.Yuzde >= 100 ? '<span class="badge badge-gold">🎉 Tamamlandı</span>' : (k.AktifMi ? '<span class="badge badge-green">Aktif</span>' : '<span class="badge badge-red">Pasif</span>');
    return `<tr><td class="bold">${k.Baslik}</td><td>₺${fmtMoney(k.HedefMiktar)}</td>
    <td class="bold" style="color:var(--accent-green)">₺${fmtMoney(k.Toplanan)}</td>
    <td><div class="tbl-bar-wrap"><div class="tbl-bar"><div class="tbl-bar-fill" style="width:${pct}%"></div></div><span class="tbl-pct">${pct.toFixed(1)}%</span></div></td>
    <td>${badge}</td></tr>`;
  }).join('') || '<tr class="empty-row"><td colspan="5">Kampanya bulunamadı.</td></tr>';
}


async function renderKampanyalar() {
  const kampanyalar = await fetchKampanyalar();
  const tbl = document.getElementById('tblKampanyaList');
  tbl.innerHTML = kampanyalar.map(k => {
    const pct = Math.min(100, k.Yuzde);
    const badge = !k.AktifMi ? '<span class="badge badge-red">Pasif</span>' : (k.Yuzde >= 100 ? '<span class="badge badge-gold">Tamamlandı</span>' : '<span class="badge badge-green">Aktif</span>');
    return `<tr><td class="bold">#${k.YardimID}</td><td class="bold">${k.Baslik}</td><td>₺${fmtMoney(k.HedefMiktar)}</td>
    <td style="color:var(--accent-green)">₺${fmtMoney(k.Toplanan)}</td>
    <td><div class="tbl-bar-wrap"><div class="tbl-bar"><div class="tbl-bar-fill" style="width:${pct}%"></div></div><span class="tbl-pct">${pct.toFixed(1)}%</span></div></td>
    <td>${badge}</td>
    <td>
      <div style="display:flex;gap:6px;flex-wrap:wrap;">
        <button class="btn btn-warning btn-sm" onclick="toggleKampanya(${k.YardimID})">
          ${k.AktifMi ? '⏸ Pasife Al' : '▶ Aktifle'}
        </button>
        <button class="btn btn-danger btn-sm" onclick="silKampanya(${k.YardimID}, '${k.Baslik.replace(/'/g,"\\'")}')">🗑 Sil</button>
      </div>
    </td></tr>`;
  }).join('') || '<tr class="empty-row"><td colspan="7">Kampanya bulunamadı.</td></tr>';
}

window.toggleKampanya = async function(id) {
  try {
    await fetch(`/api/admin/kampanya/${id}/toggle`, { method: 'POST' });
    renderKampanyalar();
    renderDashboard();
  } catch (err) { alert('İşlem başarısız oldu.'); }
};

window.silKampanya = async function(id, baslik) {
  if (confirm(`"${baslik}" kampanyasını ve ona yapılmış TÜM BAĞIŞLARI silmek istediğinizden emin misiniz?`)) {
    try {
      await fetch(`/api/admin/kampanya/${id}`, { method: 'DELETE' });
      renderKampanyalar();
      renderDashboard();
    } catch (err) { alert('Silme işlemi başarısız oldu.'); }
  }
};

document.getElementById('yeniKampanyaForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  const Baslik = document.getElementById('kBaslik').value.trim();
  const Aciklama = document.getElementById('kAciklama').value.trim();
  const HedefMiktar = parseFloat(document.getElementById('kHedef').value);
  const alertOk = document.getElementById('kampanyaAlertBasari');
  const alertErr = document.getElementById('kampanyaAlertHata');

  alertOk.classList.remove('show'); alertErr.classList.remove('show');

  try {
    const res = await fetch('/api/admin/kampanya', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ Baslik, Aciklama, HedefMiktar })
    });
    const data = await res.json();
    if(data.success) {
      alertOk.classList.add('show');
      this.reset();
      renderKampanyalar();
      setTimeout(() => alertOk.classList.remove('show'), 3000);
    } else {
      alertErr.textContent = '❌ ' + data.error; alertErr.classList.add('show');
    }
  } catch(err) {
    alertErr.textContent = '❌ Sunucu hatası.'; alertErr.classList.add('show');
  }
});

document.getElementById('btnKampanyaYenile').addEventListener('click', renderKampanyalar);


async function renderBagislar() {
  const rapor = await fetchRaporlar();
  const tbl = document.getElementById('tblBagislar');
  if (rapor.length === 0) { tbl.innerHTML = '<tr class="empty-row"><td colspan="7">Henüz bağış yok.</td></tr>'; return; }
  tbl.innerHTML = rapor.map(r => `<tr><td class="bold">#${r.BagisID}</td><td>${r.BagisciAdiSoyadi}</td><td>${r.YardimKampanyasi}</td>
  <td class="bold" style="color:var(--accent-green)">${r.ParaSembol}${fmtMoney(r.Miktar)}</td><td>${r.ParaBirimi}</td>
  <td style="color:var(--text-second)">${r.BagisNotu || '—'}</td><td>${fmtDate(r.BagisTarihi)}</td></tr>`).join('');
}
document.getElementById('btnBagisYenile').addEventListener('click', renderBagislar);


async function renderBagiscilar() {
  const rapor = await fetchRaporlar();
  const tbl = document.getElementById('tblBagiscilar');
  
  const bagiscilarMap = {};
  rapor.forEach(r => {
    if(!bagiscilarMap[r.BagisciAdiSoyadi]) {
      bagiscilarMap[r.BagisciAdiSoyadi] = { ad: r.BagisciAdiSoyadi, miktar: 0, tarih: r.BagisTarihi };
    }
    bagiscilarMap[r.BagisciAdiSoyadi].miktar += r.Miktar;
  });
  const bList = Object.values(bagiscilarMap);

  if (bList.length === 0) { tbl.innerHTML = '<tr class="empty-row"><td colspan="5">Henüz bağışçı yok.</td></tr>'; return; }
  tbl.innerHTML = bList.map((b, i) => `<tr><td class="bold">#${i+1}</td><td class="bold">${b.ad}</td><td>—</td>
  <td>${fmtDate(b.tarih)}</td><td style="color:var(--accent-green)">₺${fmtMoney(b.miktar)}</td></tr>`).join('');
}


async function renderRaporlar() {
  const kampanyalar = await fetchKampanyalar();
  const rapor = await fetchRaporlar();
  const tbl = document.getElementById('tblRaporlar');

  tbl.innerHTML = kampanyalar.map(k => {
    const bagislar = rapor.filter(r => r.YardimKampanyasi === k.Baslik);
    const pct = Math.min(100, k.Yuzde);
    const durum = k.Yuzde >= 100 ? '<span class="badge badge-gold">🎉 Tamamlandı</span>' : (k.AktifMi ? '<span class="badge badge-green">Devam Ediyor</span>' : '<span class="badge badge-red">Pasif</span>');
    return `<tr><td class="bold">${k.Baslik}</td><td>₺${fmtMoney(k.HedefMiktar)}</td>
    <td style="color:var(--accent-green)">₺${fmtMoney(k.Toplanan)}</td>
    <td><div class="tbl-bar-wrap"><div class="tbl-bar"><div class="tbl-bar-fill" style="width:${pct}%"></div></div><span class="tbl-pct">${pct.toFixed(1)}%</span></div></td>
    <td class="bold">${bagislar.length}</td><td>${durum}</td></tr>`;
  }).join('') || '<tr class="empty-row"><td colspan="6">Veri bulunamadı.</td></tr>';
}


renderDashboard();