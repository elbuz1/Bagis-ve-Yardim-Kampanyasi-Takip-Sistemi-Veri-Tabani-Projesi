function formatMoney(amount) {
  return new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(amount);
}

function renderKampanyaCard(k) {
  const isCompleted = k.Yuzde >= 100;
  const clampedPct  = Math.min(100, k.Yuzde);
  const completedBanner = isCompleted ? `<div class="completed-banner">🎉 Kampanya Tamamlandı!</div>` : '';
  const bagisBtnHtml = isCompleted ? `<button class="btn-bagis" disabled>💚 Hedef Doldu</button>` : `<a href="bagis.html?id=${k.YardimID}" class="btn-bagis">💚 Bağış Yap</a>`;
  const badgeHtml = isCompleted ? `<div class="card-badge tamamlandi"><span class="dot"></span>Tamamlandı</div>` : `<div class="card-badge aktif"><span class="dot"></span>Aktif</div>`;
  
  return `
    <article class="campaign-card ${isCompleted ? 'completed' : ''}">
      ${badgeHtml}
      <h3 class="card-title">${k.Baslik}</h3>
      <p class="card-desc">${k.Aciklama || 'Açıklama bulunmuyor.'}</p>
      <div class="progress-info">
        <div class="progress-amounts">
          <span class="progress-toplanan">₺${formatMoney(k.Toplanan)}</span>
          <span class="progress-hedef">Hedef: ₺${formatMoney(k.HedefMiktar)}</span>
        </div>
        <span class="progress-percent">${clampedPct < 100 ? clampedPct.toFixed(1) : '100'}%</span>
      </div>
      <div class="progress-bar-track">
        <div class="progress-bar-fill" style="width: 0%" data-target="${clampedPct}"></div>
      </div>
      ${completedBanner}
      <div class="card-actions">${bagisBtnHtml}</div>
    </article>
  `;
}

function animateBars() {
  document.querySelectorAll('.progress-bar-fill[data-target]').forEach(bar => {
    setTimeout(() => { bar.style.width = bar.getAttribute('data-target') + '%'; }, 200);
  });
}

function updateStats(stats) {
  document.getElementById('statKampanya').textContent = stats.kampanya;
  document.getElementById('statBagis').textContent = stats.bagis;
  document.getElementById('statBagisci').textContent = stats.bagisci;
}

async function render() {
  const grid = document.getElementById('kampanyalarGrid');
  if (!grid) return;

  try {
    const kampanyalar = await DB.getKampanyalar();
    const stats       = await DB.getStats();

    const sayac = document.getElementById('kampanyaSayac');
    if (sayac) sayac.textContent = `${kampanyalar.length} kampanya`;

    if (kampanyalar.length === 0) {
      grid.innerHTML = `<div class="empty-state"><h3>Henüz kampanya yok</h3></div>`;
      return;
    }

    grid.innerHTML = kampanyalar.map(renderKampanyaCard).join('');
    animateBars();
    updateStats(stats);
  } catch (err) {
    grid.innerHTML = `<div class="empty-state"><h3>Bağlantı Hatası</h3><p>SQL Server'a ulaşılamıyor.</p></div>`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  setTimeout(render, 300);
});