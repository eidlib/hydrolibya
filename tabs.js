/* HydroLibya - tabs, dams and field observations
   Compatible with the current index.html and revised app.js.
*/

let obsLogs = [];

const tabEscapeHTML = value =>
  String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);

function tabReadStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw);
  } catch (error) {
    console.error('HydroLibya storage read error:', error);
    return fallback;
  }
}

function tabWriteStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    console.error('HydroLibya storage error:', error);
    return false;
  }
}

/* -------------------------------------------------------
   Observation validation and loading
------------------------------------------------------- */

function validObservation(entry) {
  if (!entry || typeof entry !== 'object') return false;

  const depth = Number(entry.depth);
  const lat = Number(entry.lat);
  const lon = Number(entry.lon);

  return (
    Number.isFinite(depth) &&
    depth >= 0 &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    Number.isFinite(lon) &&
    lon >= -180 &&
    lon <= 180 &&
    typeof entry.place === 'string' &&
    typeof entry.note === 'string' &&
    typeof entry.status === 'string'
  );
}

function loadObservations() {
  const saved = tabReadStore('hydroObs', []);

  if (!Array.isArray(saved)) {
    obsLogs = [];
    return;
  }

  obsLogs = saved
    .filter(validObservation)
    .map(entry => ({
      time: String(entry.time || ''),
      lat: Number(entry.lat).toFixed(5),
      lon: Number(entry.lon).toFixed(5),
      place: entry.place,
      depth: Number(entry.depth),
      status: entry.status,
      note: entry.note
    }));
}

function saveObservationsToStorage() {
  return tabWriteStore('hydroObs', obsLogs);
}

/* -------------------------------------------------------
   Tabs
------------------------------------------------------- */

function showTab(name) {
  const validTabs = ['map', 'dams', 'log'];

  if (!validTabs.includes(name)) return;

  ['Map', 'Dams', 'Log'].forEach(key => {
    const isActive = key.toLowerCase() === name;

    const view = document.getElementById('v' + key);
    const tab = document.getElementById('t' + key);

    if (view) view.classList.toggle('act', isActive);
    if (tab) tab.classList.toggle('act', isActive);
  });

  if (name === 'map' && typeof map !== 'undefined' && map) {
    setTimeout(() => map.invalidateSize(), 150);
  }

  if (name === 'dams') renderDams();
  if (name === 'log') renderLogs();
}

/* -------------------------------------------------------
   Dam list
------------------------------------------------------- */

function renderDams() {
  const box = document.getElementById('damsList');

  if (!box) return;

  const dams = window.LIBYA_DAMS;
  const isArabic =
    typeof lang !== 'undefined' && lang === 'ar';

  if (!Array.isArray(dams) || !dams.length) {
    box.innerHTML = `
      <div style="text-align:center;color:#94a3b8;padding:16px">
        ${isArabic ? 'بيانات السدود غير متاحة' : 'Dam data unavailable'}
      </div>
    `;
    return;
  }

  box.innerHTML = dams.map((dam, index) => {
    const name = isArabic
      ? (dam.ar || dam.en || 'غير معروف')
      : (dam.en || dam.ar || 'Unknown');

    const capacity = Number(dam.cap);
    const hasCapacity =
      Number.isFinite(capacity) && capacity > 0;

    const curveNumber = Number(dam.cn);

    const capacityText = hasCapacity
      ? tabEscapeHTML(capacity)
      : '--';

    const cnText = Number.isFinite(curveNumber)
      ? tabEscapeHTML(curveNumber)
      : '--';

    const capacityUnit = dam.capUnit
      ? ` ${tabEscapeHTML(dam.capUnit)}`
      : '';

    return `
      <div class="card">
        <div>
          <div style="font-weight:700;color:#f8fafc;font-size:.85rem">
            ${tabEscapeHTML(name)}
          </div>

          <div style="font-size:.72rem;color:#94a3b8;margin-top:3px">
            ${isArabic ? 'السعة المسجلة:' : 'Reported capacity:'}
            <b style="color:#38bdf8">
              ${capacityText}${capacityUnit}
            </b>
          </div>

          <div style="font-size:.68rem;color:#fbbf24;margin-top:2px">
            ${isArabic
              ? 'وحدة السعة تحتاج إلى التحقق'
              : 'Capacity unit requires verification'}
          </div>

          <div style="font-size:.68rem;color:#94a3b8;margin-top:2px">
            ${isArabic ? 'رقم المنحنى المفترض:' : 'Assumed curve number:'}
            ${cnText}
          </div>
        </div>

        <button
          class="btn"
          onclick="jumpToDam(${index})">
          ${isArabic ? '📍 عرض' : '📍 Map'}
        </button>
      </div>
    `;
  }).join('');
}

/* -------------------------------------------------------
   Select a dam on the map
------------------------------------------------------- */

function jumpToDam(index) {
  if (!Number.isInteger(index)) return;

  const dams = window.LIBYA_DAMS;
  if (!Array.isArray(dams)) return;

  const dam = dams[index];
  if (!dam) return;

  const lat = Number(dam.lat);
  const lon = Number(dam.lon);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 ||
    lat > 90 ||
    lon < -180 ||
    lon > 180
  ) return;

  showTab('map');

  const regionSelect = document.getElementById('regionSelect');
  const soilSelect = document.getElementById('soilCN');

  if (regionSelect) regionSelect.value = 'custom';

  if (
    soilSelect &&
    dam.cn !== undefined &&
    dam.cn !== null
  ) {
    soilSelect.value = String(dam.cn);
  }

  if (typeof map !== 'undefined' && map) {
    map.setView(L.latLng(lat, lon), 11);
  }

  if (typeof selectPt === 'function') {
    selectPt(lat, lon);
  }
}

/* -------------------------------------------------------
   Field observation validation
------------------------------------------------------- */

function validateObservation() {
  const isArabic =
    typeof lang !== 'undefined' && lang === 'ar';

  const placeInput = document.getElementById('obsPlace');
  const depthInput = document.getElementById('obsDepth');
  const statusInput = document.getElementById('obsStatus');
  const noteInput = document.getElementById('obsNote');

  if (!placeInput || !depthInput || !statusInput || !noteInput) {
    return null;
  }

  const place = placeInput.value.trim();
  const depthText = depthInput.value.trim();
  const depth = Number(depthText);
  const status = statusInput.value;
  const note = noteInput.value.trim();

  if (!depthText || !Number.isFinite(depth) || depth < 0) {
    alert(
      isArabic
        ? 'يرجى إدخال عمق صحيح لا يقل عن صفر.'
        : 'Please enter a valid depth of zero or greater.'
    );

    depthInput.focus();
    return null;
  }

  const allowedStatuses = ['Dry', 'Flowing', 'Flooding', 'Full'];

  if (!allowedStatuses.includes(status)) {
    alert(
      isArabic
        ? 'يرجى اختيار حالة صحيحة.'
        : 'Please select a valid observation status.'
    );

    statusInput.focus();
    return null;
  }

  const lat = Number(cLat);
  const lon = Number(cLon);

  if (
    !Number.isFinite(lat) ||
    lat < -90 ||
    lat > 90 ||
    !Number.isFinite(lon) ||
    lon < -180 ||
    lon > 180
  ) {
    alert(
      isArabic
        ? 'إحداثيات الموقع غير متاحة.'
        : 'Location coordinates are unavailable.'
    );

    return null;
  }

  return {
    time: new Date().toISOString(),
    lat: lat.toFixed(5),
    lon: lon.toFixed(5),
    place: place || `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    depth,
    status,
    note
  };
}

/* -------------------------------------------------------
   Save field observation
------------------------------------------------------- */

function saveObs() {
  const isArabic =
    typeof lang !== 'undefined' && lang === 'ar';

  const entry = validateObservation();

  if (!entry) return;

  obsLogs.unshift(entry);

  if (!saveObservationsToStorage()) {
    obsLogs.shift();

    alert(
      isArabic
        ? 'تعذر حفظ البيانات. تحقق من مساحة التخزين.'
        : 'Unable to save the observation. Check available storage.'
    );

    return;
  }

  document.getElementById('obsPlace').value = '';
  document.getElementById('obsDepth').value = '';
  document.getElementById('obsNote').value = '';

  renderLogs();

  alert(
    isArabic
      ? 'تم حفظ الرصد الميداني بنجاح'
      : 'Field observation saved successfully'
  );
}

/* -------------------------------------------------------
   Delete field observation
------------------------------------------------------- */

function delObs(index) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= obsLogs.length
  ) return;

  const isArabic =
    typeof lang !== 'undefined' && lang === 'ar';

  const confirmed = confirm(
    isArabic
      ? 'هل تريد حذف هذا الرصد الميداني؟'
      : 'Do you want to delete this field observation?'
  );

  if (!confirmed) return;

  const deleted = obsLogs.splice(index, 1)[0];

  if (!saveObservationsToStorage()) {
    obsLogs.splice(index, 0, deleted);

    alert(
      isArabic
        ? 'تعذر حفظ التغييرات.'
        : 'Unable to save the changes.'
    );

    return;
  }

  renderLogs();
}

/* -------------------------------------------------------
   Display field observations
------------------------------------------------------- */

function renderLogs() {
  const box = document.getElementById('obsList');

  if (!box) return;

  const isArabic =
    typeof lang !== 'undefined' && lang === 'ar';

  if (!obsLogs.length) {
    box.innerHTML = `
      <div style="text-align:center;color:#94a3b8;
                  font-size:.78rem;padding:16px">
        ${isArabic
          ? 'لا توجد سجلات ميدانية بعد'
          : 'No field observations recorded yet'}
      </div>
    `;
    return;
  }

  box.innerHTML = obsLogs.map((observation, index) => {
    const parsedTime = Date.parse(observation.time);

    const time = Number.isFinite(parsedTime)
      ? new Date(parsedTime).toLocaleString(
          isArabic ? 'ar-LY' : 'en-GB'
        )
      : '--';

    return `
      <div class="card" style="align-items:flex-start">
        <div style="font-size:.75rem;line-height:1.5;min-width:0;overflow-wrap:anywhere">

          <div style="font-weight:700;color:#38bdf8">
            ${tabEscapeHTML(observation.place)}

            <span style="color:#94a3b8;font-weight:400">
              (${tabEscapeHTML(time)})
            </span>
          </div>

          <div>
            ${isArabic ? 'الحالة:' : 'Status:'}
            <b>${tabEscapeHTML(observation.status)}</b>

            |

            ${isArabic ? 'العمق:' : 'Depth:'}
            <b>${Number(observation.depth).toFixed(2)}
            ${isArabic ? 'م' : 'm'}</b>
          </div>

          <div style="color:#94a3b8;font-size:.68rem">
            📍 ${tabEscapeHTML(observation.lat)},
            ${tabEscapeHTML(observation.lon)}
            ${observation.note
              ? ' — ' + tabEscapeHTML(observation.note)
              : ''}
          </div>
        </div>

        <button
          class="btn"
          style="background:#7f1d1d;border-color:#ef4444;padding:3px 7px"
          onclick="delObs(${index})"
          aria-label="${isArabic ? 'حذف الرصد' : 'Delete observation'}">
          ✕
        </button>
      </div>
    `;
  }).join('');
}

/* -------------------------------------------------------
   CSV export
------------------------------------------------------- */

function csvSafeText(value) {
  let text = String(value ?? '');

  if (/^[\s]*[=+\-@]/.test(text)) {
    text = "'" + text;
  }

  return '"' + text.replace(/"/g, '""') + '"';
}

function csvNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? String(number) : '';
}

function exportCsv() {
  const isArabic =
    typeof lang !== 'undefined' && lang === 'ar';

  if (!obsLogs.length) {
    alert(
      isArabic
        ? 'لا توجد بيانات للتصدير'
        : 'No observations to export'
    );
    return;
  }

  try {
    const headers = [
      'Timestamp',
      'Latitude',
      'Longitude',
      'Location',
      'Depth_m',
      'Status',
      'Notes'
    ];

    const rows = obsLogs.map(observation => [
      csvSafeText(observation.time),
      csvNumber(observation.lat),
      csvNumber(observation.lon),
      csvSafeText(observation.place),
      csvNumber(observation.depth),
      csvSafeText(observation.status),
      csvSafeText(observation.note)
    ].join(','));

    const csv =
      '\uFEFF' +
      [headers.join(','), ...rows].join('\r\n');

    const blob = new Blob(
      [csv],
      { type: 'text/csv;charset=utf-8;' }
    );

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');

    link.href = url;
    link.download =
      `hydrolibya_log_${new Date().toISOString().slice(0, 10)}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

  } catch (error) {
    console.error('HydroLibya CSV export error:', error);

    alert(
      isArabic
        ? 'تعذر تصدير الملف.'
        : 'Unable to export the CSV file.'
    );
  }
}

/* -------------------------------------------------------
   Initialisation
------------------------------------------------------- */

loadObservations();

/*
   Do not call renderDams() or renderLogs() here.
   app.js loads after this file and initialises the shared
   application variables. Rendering can then be triggered
   by applyLang() or showTab().
*/
