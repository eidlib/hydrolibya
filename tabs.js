let obsLogs = JSON.parse(localStorage.getItem('hydroObs') || '[]');

function showTab(name) {
  ['Map', 'Dams', 'Log'].forEach(k => {
    const isAct = k.toLowerCase() === name;
    const v = $('v' + k), t = $('t' + k);
    if (v) v.classList.toggle('act', isAct);
    if (t) t.classList.toggle('act', isAct);
  });
  if (name === 'map' && map) setTimeout(() => map.invalidateSize(), 150);
  if (name === 'dams') renderDams();
  if (name === 'log') renderLogs();
}

function renderDams() {
  const box = $('damsList');
  if (!box || !window.LIBYA_DAMS) return;
  const isAr = lang === 'ar';
  const dc = JSON.parse(localStorage.getItem('damVolCache') || '{}');
  box.innerHTML = window.LIBYA_DAMS.map((d, idx) => {
    const c = dc[d.en];
    const inf = c
      ? `<div style="font-size:.7rem;color:#34d399;margin-top:2px">${isAr ? 'الوارد (يوم/7أيام):' : 'Inflow (1d/7d):'} <b>${c.v1} / ${c.v7}</b> ${isAr ? 'مليون م³' : 'M m³'} (${c.p7}%)</div>`
      : '';
    return `
    <div class="card">
      <div>
        <div style="font-weight:700;color:#f8fafc;font-size:.85rem">${isAr ? d.ar : d.en}</div>
        <div style="font-size:.72rem;color:#94a3b8;margin-top:2px">
          ${isAr ? 'السعة:' : 'Cap:'} <b style="color:#38bdf8">${d.cap || '--'}</b> ${isAr ? 'مليون م³' : 'M m³'} | CN: ${d.cn}
        </div>${inf}
      </div>
      <button class="btn" onclick="jumpToDam(${idx})">
        ${isAr ? '📍 عرض' : '📍 Map'}
      </button>
    </div>`;
  }).join('');
}

function jumpToDam(idx) {
  const d = window.LIBYA_DAMS?.[idx];
  if (!d) return;
  showTab('map');
  $('regionSelect').value = 'custom';
  $('soilCN').value = String(d.cn);
  if (map) map.setView(L.latLng(d.lat, d.lon), 11);
  selectPt(d.lat, d.lon);
}

function saveObs() {
  const isAr = lang === 'ar';
  const place = $('obsPlace').value.trim() || `${cLat.toFixed(4)}, ${cLon.toFixed(4)}`;
  const depth = parseFloat($('obsDepth').value) || 0;
  const status = $('obsStatus').value;
  const note = $('obsNote').value.trim();
  const entry = {
    time: new Date().toISOString().slice(0, 16).replace('T', ' '),
    lat: cLat.toFixed(5),
    lon: cLon.toFixed(5),
    place,
    depth,
    status,
    note
  };
  obsLogs.unshift(entry);
  localStorage.setItem('hydroObs', JSON.stringify(obsLogs));
  $('obsPlace').value = '';
  $('obsDepth').value = '';
  $('obsNote').value = '';
  renderLogs();
  alert(isAr ? '✅ تم حفظ الرصد الميداني بنجاح' : '✅ Field observation saved');
}

function delObs(idx) {
  obsLogs.splice(idx, 1);
  localStorage.setItem('hydroObs', JSON.stringify(obsLogs));
  renderLogs();
}

function renderLogs() {
  const box = $('obsList');
  if (!box) return;
  const isAr = lang === 'ar';
  if (!obsLogs.length) {
    box.innerHTML = `<div style="text-align:center;color:#94a3b8;font-size:.78rem;padding:16px">${isAr ? 'لا توجد سجلات ميدانية بعد' : 'No field logs recorded yet'}</div>`;
    return;
  }
  box.innerHTML = obsLogs.map((o, i) => `
    <div class="card" style="align-items:flex-start">
      <div style="font-size:.75rem;line-height:1.4">
        <div style="font-weight:700;color:#38bdf8">${o.place} <span style="color:#94a3b8;font-weight:400">(${o.time})</span></div>
        <div>${isAr ? 'الحالة:' : 'Status:'} <b>${o.status}</b> | ${isAr ? 'العمق:' : 'Depth:'} <b>${o.depth} ${isAr ? 'م' : 'm'}</b></div>
        <div style="color:#94a3b8;font-size:.68rem">📍 ${o.lat}, ${o.lon}${o.note ? ' — ' + o.note : ''}</div>
      </div>
      <button class="btn" style="background:#7f1d1d;border-color:#ef4444;padding:3px 7px" onclick="delObs(${i})">✕</button>
    </div>
  `).join('');
}

function exportCsv() {
  const isAr = lang === 'ar';
  if (!obsLogs.length) return alert(isAr ? 'لا توجد بيانات للتصدير' : 'No logs to export');
  const hdr = ['Timestamp', 'Latitude', 'Longitude', 'Location', 'Depth_m', 'Status', 'Notes'];
  const rows = obsLogs.map(o => [o.time, o.lat, o.lon, `"${o.place.replace(/"/g, '""')}"`, o.depth, `"${o.status}"`, `"${o.note.replace(/"/g, '""')}"`].join(','));
  const csv = '\uFEFF' + [hdr.join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `hydrolibya_log_${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
}

renderDams();
renderLogs();
