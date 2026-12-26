
/* HydroLibya - revised application logic
   Upstream routing is intentionally not claimed until NEXT_DOWN
   or an independently verified drainage network is available.
*/

let lang = 'ar';
let map = null;
let marker = null;
let circle = null;
let basinLayer = null;
let activeBasin = null;
let preferredBasin = null;

let cLat = 32.8872;
let cLon = 13.1913;

let week = [];
let selDay = 0;
let elev = null;
let past5 = 0;

let lastP = 0;
let lastQ = 0;
let lastQp = 0;
let lastArea = 0;
let lastDam = null;
let lastLbl = '';

let dp = null;
let damPins = [];
let weatherRequestId = 0;

const $ = id => document.getElementById(id);

/* -------------------------------------------------------
   General helpers
------------------------------------------------------- */

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

function readStore(key, fallback = null) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch (error) {
    return fallback;
  }
}

function writeStore(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    return false;
  }
}

function removeLayer(layer) {
  if (map && layer && map.hasLayer(layer)) {
    map.removeLayer(layer);
  }
}

function getTranslations() {
  return lang === 'ar' ? window.T.ar : window.T.en;
}

/* -------------------------------------------------------
   Basin geometry
------------------------------------------------------- */

function ptInRing(x, y, ring) {
  if (!Array.isArray(ring) || ring.length < 4) return false;

  let inside = false;

  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];

    const intersects =
      ((yi > y) !== (yj > y)) &&
      (x < (xj - xi) * (y - yi) / (yj - yi) + xi);

    if (intersects) inside = !inside;
  }

  return inside;
}

function ptInGeom(lat, lon, geometry) {
  if (!geometry || !geometry.coordinates) return false;

  const polygons = geometry.type === 'Polygon'
    ? [geometry.coordinates]
    : geometry.type === 'MultiPolygon'
      ? geometry.coordinates
      : [];

  return polygons.some(polygon => {
    if (!polygon.length || !ptInRing(lon, lat, polygon[0])) {
      return false;
    }

    // A point inside a polygon hole is not inside the basin.
    for (let i = 1; i < polygon.length; i++) {
      if (ptInRing(lon, lat, polygon[i])) return false;
    }

    return true;
  });
}

function findBasinAtPoint(lat, lon) {
  if (!basinLayer) return null;

  let selected = null;
  let smallestArea = Infinity;

  basinLayer.eachLayer(layer => {
    const geometry = layer.feature?.geometry;

    if (!ptInGeom(lat, lon, geometry)) return;

    const area = Number(layer.feature?.properties?.area_km2);

    // If polygons overlap, prefer the smallest containing polygon.
    if (Number.isFinite(area) && area > 0) {
      if (area < smallestArea) {
        smallestArea = area;
        selected = layer;
      }
    } else if (!selected) {
      selected = layer;
    }
  });

  return selected;
}

function getBasinArea(layer) {
  if (!layer) return 0;

  const area = Number(layer.feature?.properties?.area_km2);

  return Number.isFinite(area) && area > 0 ? area : 0;
}

/* -------------------------------------------------------
   Map and dam labels
------------------------------------------------------- */

function updateDamLabels() {
  if (!map) return;

  const show = map.getZoom() >= 8;

  damPins.forEach(pin => {
    pin.marker.setTooltipContent(
      lang === 'ar' ? pin.d.ar : pin.d.en
    );

    if (show) {
      pin.marker.openTooltip();
    } else {
      pin.marker.closeTooltip();
    }
  });
}

function startMap() {
  if (map || typeof L === 'undefined') return;

  map = L.map('map').setView([27.5, 17.5], 5);

  L.tileLayer(
    'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    {
      attribution: '© OpenStreetMap',
      maxZoom: 19
    }
  ).addTo(map);

  setTimeout(() => map.invalidateSize(), 300);

  loadBasins();

  if (Array.isArray(window.LIBYA_DAMS)) {
    window.LIBYA_DAMS.forEach(dam => {
      const damMarker = L.circleMarker(
        [dam.lat, dam.lon],
        {
          radius: 8,
          color: '#38bdf8',
          fillColor: '#0284c7',
          fillOpacity: 0.95,
          weight: 2.5
        }
      ).addTo(map);

      damMarker.bindTooltip(
        lang === 'ar' ? dam.ar : dam.en,
        {
          permanent: true,
          direction: 'top',
          offset: L.point(0, -6),
          className: 'dam-lbl'
        }
      );

      damMarker.on('click', () => {
        $('regionSelect').value = 'custom';
        $('soilCN').value = String(dam.cn);

        map.setView([dam.lat, dam.lon], 11);
        selectPt(dam.lat, dam.lon);
      });

      damPins.push({
        marker: damMarker,
        d: dam
      });
    });
  }

  updateDamLabels();

  map.on('zoomend', updateDamLabels);

  map.on('click', event => {
    $('regionSelect').value = 'custom';

    // A normal map click does not assume a particular basin.
    selectPt(event.latlng.lat, event.latlng.lng);
  });
}

async function loadBasins() {
  try {
    const response = await fetch('basins.geojson');

    if (!response.ok) {
      throw new Error('Basin data unavailable');
    }

    const geojson = await response.json();

    if (
      !geojson ||
      !Array.isArray(geojson.features)
    ) {
      throw new Error('Invalid GeoJSON');
    }

    if (basinLayer) {
      removeLayer(basinLayer);
    }

    basinLayer = L.geoJSON(geojson, {
      style: {
        color: '#0284c7',
        weight: 1.2,
        fillColor: '#0284c7',
        fillOpacity: 0.06
      }
    }).addTo(map);

    basinLayer.on('click', event => {
      L.DomEvent.stopPropagation(event);

      $('regionSelect').value = 'custom';

      selectPt(
        event.latlng.lat,
        event.latlng.lng,
        event.layer
      );
    });

    if (cLat !== null && cLon !== null) {
      if (week.length) calc(false);
    }

  } catch (error) {
    console.error('HydroLibya basin loading:', error);
  }
}

/* -------------------------------------------------------
   Language
------------------------------------------------------- */

function applyLang() {
  const t = getTranslations();

  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';

  const brand = document.querySelector('.brand');

  if (brand) {
    brand.innerHTML =
      `${escapeHTML(t.title)}
      <span id="subBrand"
      style="font-size:.7rem;color:#94a3b8">
      ${escapeHTML(t.sub)}
      </span>`;
  }

  const labels = {
    netStatus: navigator.onLine
      ? t.on
      : (lang === 'ar' ? 'غير متصل' : 'Offline'),
    langBtn: t.bl,
    installBtn: t.inst,
    lblRegion: t.lr,
    lblRain: t.lrn,
    lblRunoff: t.lq,
    lblElev: t.le,
    lblAmc: t.la,
    lblWeek: t.lw,
    lblSoil: t.ls,
    lblManual: t.lm,
    btnLocate: t.loc,
    btnShare: t.shr,
    tMap: t.tMap,
    tDams: t.tDams,
    tLog: t.tLog,
    lblObsLoc: t.lOl,
    lblObsLvl: t.lOd,
    lblObsSt: t.lOs,
    lblObsNote: t.lOn,
    btnSaveLog: t.bSv,
    btnExportCsv: t.bEx
  };

  Object.entries(labels).forEach(([id, value]) => {
    const element = $(id);
    if (element) element.innerText = value;
  });

  if ($('manualRain')) $('manualRain').placeholder = t.ph;
  if ($('obsPlace')) $('obsPlace').placeholder = t.pOl;
  if ($('obsNote')) $('obsNote').placeholder = t.pOn;

  if ($('obsStatus') && Array.isArray(t.sts)) {
    const status = $('obsStatus');
    const previous = status.value || 'Dry';

    status.innerHTML = t.sts.map(item =>
      `<option value="${escapeHTML(item[0])}">
      ${escapeHTML(item[1])}</option>`
    ).join('');

    status.value = previous;
  }

  if ($('regionSelect') && Array.isArray(t.regs)) {
    const region = $('regionSelect');
    const previous = region.value || '27.5,17.5,5,74';

    region.innerHTML = t.regs.map(item =>
      `<option value="${escapeHTML(item[0])}"
      ${item[2] ? 'hidden' : ''}>
      ${escapeHTML(item[1])}</option>`
    ).join('');

    region.value = previous;
  }

  if ($('soilCN') && Array.isArray(t.soils)) {
    const soil = $('soilCN');
    const previous = soil.value || '74';

    soil.innerHTML = t.soils.map(item =>
      `<option value="${escapeHTML(item[0])}">
      ${escapeHTML(item[1])}</option>`
    ).join('');

    soil.value = previous;
  }

  if ($('elevVal')) {
    $('elevVal').innerText =
      elev !== null ? `${Math.round(elev)} ${t.mu}` : `-- ${t.mu}`;
  }

  if (typeof renderDams === 'function') renderDams();
  if (typeof renderLogs === 'function') renderLogs();

  updateDamLabels();

  if (week.length) {
    renderWeek();
    calc(false);
  } else {
    if ($('rainVal')) $('rainVal').innerText = `-- ${t.u}`;
    if ($('runoffVal')) $('runoffVal').innerText = `-- ${t.u}`;
    if ($('riskBanner')) $('riskBanner').innerText = t.pr;
  }
}

function toggleLang() {
  lang = lang === 'ar' ? 'en' : 'ar';
  applyLang();
}

/* -------------------------------------------------------
   Location and region selection
------------------------------------------------------- */

function jumpToRegion() {
  const value = $('regionSelect').value;

  if (value === 'gps' || value === 'custom') return;

  const parts = value.split(',');

  const lat = parseFloat(parts[0]);
  const lon = parseFloat(parts[1]);
  const zoom = parseInt(parts[2], 10);

  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    !Number.isFinite(zoom)
  ) return;

  $('soilCN').value = parts[3];

  if (map) map.setView([lat, lon], zoom);

  if (zoom > 5) selectPt(lat, lon);
}

function selectPt(lat, lon, basin = null) {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lon) ||
    lat < -90 || lat > 90 ||
    lon < -180 || lon > 180
  ) return;

  cLat = lat;
  cLon = lon;

  lastDam = null;
  preferredBasin = basin;

  if (window.LIBYA_DAMS && typeof L !== 'undefined') {
    let nearestDistance = 1000;

    const point = L.latLng(lat, lon);

    window.LIBYA_DAMS.forEach(dam => {
      const distance = point.distanceTo(
        L.latLng(dam.lat, dam.lon)
      );

      if (distance < nearestDistance) {
        nearestDistance = distance;
        lastDam = dam;
      }
    });
  }

  if (map) {
    if (!marker) {
      marker = L.marker([lat, lon]).addTo(map);
    } else {
      marker.setLatLng([lat, lon]);
    }
  }

  fetchRain(lat, lon);
}

/* -------------------------------------------------------
   Weather forecast
------------------------------------------------------- */

async function fetchRain(lat, lon) {
  const requestId = ++weatherRequestId;
  const t = getTranslations();

  $('riskBanner').innerText =
    `${t.an} (${lat.toFixed(2)}, ${lon.toFixed(2)})...`;

  try {
    const url =
      'https://api.open-meteo.com/v1/forecast' +
      `?latitude=${encodeURIComponent(lat)}` +
      `&longitude=${encodeURIComponent(lon)}` +
      '&daily=precipitation_sum' +
      '&hourly=precipitation' +
      '&past_days=5' +
      '&forecast_days=7' +
      '&timezone=Africa%2FTripoli';

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Weather API error: ${response.status}`);
    }

    const data = await response.json();

    if (requestId !== weatherRequestId) return;

    if (
      !data.daily ||
      !Array.isArray(data.daily.time) ||
      !Array.isArray(data.daily.precipitation_sum)
    ) {
      throw new Error('Invalid weather response');
    }

    elev = Number.isFinite(data.elevation)
      ? data.elevation
      : null;

    if ($('elevVal')) {
      $('elevVal').innerText =
        elev !== null ? `${Math.round(elev)} ${t.mu}` : `-- ${t.mu}`;
    }

    const dailyRain = data.daily.precipitation_sum;
    const dailyDates = data.daily.time;
    const hourlyRain = Array.isArray(data.hourly?.precipitation)
      ? data.hourly.precipitation
      : [];

    past5 = dailyRain
      .slice(0, 5)
      .reduce((sum, value) => sum + (Number(value) || 0), 0);

    week = [];

    for (let i = 5; i < dailyDates.length; i++) {
      let peak = 0;

      for (let h = i * 24; h < (i + 1) * 24; h++) {
        peak = Math.max(
          peak,
          Number(hourlyRain[h]) || 0
        );
      }

      week.push({
        date: dailyDates[i],
        rain: Math.max(0, Number(dailyRain[i]) || 0),
        peakHr: peak
      });
    }

    selDay = 0;

    if ($('manualRain')) $('manualRain').value = '';

    writeStore('lastWeek', {
      week,
      past5,
      elev,
      savedAt: Date.now()
    });

    renderWeek();
    calc(false);

  } catch (error) {
    if (requestId !== weatherRequestId) return;

    console.warn('HydroLibya weather:', error);

    const saved = readStore('lastWeek');

    if (
      saved &&
      Array.isArray(saved.week) &&
      saved.week.length
    ) {
      week = saved.week;
      past5 = Number(saved.past5) || 0;
      elev = Number.isFinite(saved.elev) ? saved.elev : null;

      selDay = 0;

      renderWeek();
      calc(false, true);

    } else {
      week = [];
      past5 = 0;
      elev = null;

      $('rainVal').innerText = `-- ${t.u}`;
      $('runoffVal').innerText = `-- ${t.u}`;
      $('riskBanner').innerText =
        lang === 'ar'
          ? 'بيانات الطقس غير متاحة حالياً'
          : 'Weather data is currently unavailable';
    }

    $('elevVal').innerText =
      elev !== null ? `${Math.round(elev)} ${t.mu}` : `-- ${t.mu}`;
  }
}

/* -------------------------------------------------------
   Hydrological calculations
------------------------------------------------------- */

function effectiveCN(baseCN) {
  const t = getTranslations();

  const base = Math.min(100, Math.max(1, Number(baseCN) || 74));

  let adjusted;

  if (past5 < 12) {
    adjusted = Math.round(
      (4.2 * base) / (10 - 0.058 * base)
    );

    $('amcVal').innerText = `AMC I (${past5.toFixed(0)}mm)`;

  } else if (past5 > 35) {
    adjusted = Math.round(
      (23 * base) / (10 + 0.13 * base)
    );

    $('amcVal').innerText = `AMC III (${past5.toFixed(0)}mm)`;

  } else {
    adjusted = base;

    $('amcVal').innerText = `AMC II (${past5.toFixed(0)}mm)`;
  }

  return Math.min(100, Math.max(1, adjusted));
}

function qVal(precipitation, curveNumber) {
  const P = Number(precipitation);
  const CN = Number(curveNumber);

  if (
    !Number.isFinite(P) ||
    !Number.isFinite(CN) ||
    P <= 0 ||
    CN <= 0 ||
    CN > 100
  ) return 0;

  const S = (25400 / CN) - 254;

  // Existing HydroLibya assumption: initial abstraction ratio = 0.05.
  // This parameter requires local calibration.
  const initialAbstraction = 0.05 * S;

  if (P <= initialAbstraction) return 0;

  const runoff =
    Math.pow(P - initialAbstraction, 2) /
    (P - initialAbstraction + S);

  return Number.isFinite(runoff) ? runoff : 0;
}

/* -------------------------------------------------------
   Forecast display
------------------------------------------------------- */

function renderWeek() {
  if (!$('weekRow') || !week.length) return;

  const CN = effectiveCN(+$('soilCN').value);
  const locale = lang === 'ar' ? 'ar-LY' : 'en-GB';

  $('weekRow').innerHTML = week.map((day, index) => {
    const date = new Date(day.date + 'T00:00:00');

    const dayName = date.toLocaleDateString(
      locale,
      { weekday: 'short' }
    );

    const rain = Number(day.rain) || 0;
    const peak = Number(day.peakHr) || 0;
    const runoff = qVal(rain, CN);

    const colour =
      runoff >= 20 || peak >= 25
        ? '#fca5a5'
        : runoff >= 5 || peak >= 12
          ? '#fcd34d'
          : '#34d399';

    return `
      <div class="day ${index === selDay ? 'act' : ''}"
           onclick="pickDay(${index})">
        <div class="dn">${escapeHTML(dayName)} ${escapeHTML(day.date.slice(8))}</div>
        <div class="dr">${rain.toFixed(1)}</div>
        <div class="dq" style="color:${colour}">
          Q:${runoff.toFixed(1)}
        </div>
      </div>
    `;
  }).join('');
}

function pickDay(index) {
  if (!Number.isInteger(index) || index < 0 || index >= week.length) {
    return;
  }

  selDay = index;

  $('manualRain').value = '';

  renderWeek();
  calc(false);
}

/* -------------------------------------------------------
   Runoff and map display
------------------------------------------------------- */

function calc(manual = false, cached = false) {
  const t = getTranslations();

  const manualValue = parseFloat($('manualRain').value);
  const currentDay = week[selDay];

  const simulation = manual && Number.isFinite(manualValue);
  const hasRainData = simulation || !!currentDay;

  if (!hasRainData) {
    $('rainVal').innerText = `-- ${t.u}`;
    $('runoffVal').innerText = `-- ${t.u}`;

    return;
  }

  const precipitation = simulation
    ? Math.max(0, manualValue)
    : Number(currentDay.rain) || 0;

  const peakHourly = simulation
    ? precipitation / 3
    : Number(currentDay.peakHr) || 0;

  $('rainVal').innerText =
    `${precipitation.toFixed(1)} ${t.u} ` +
    `(${peakHourly.toFixed(1)}/h)` +
    (simulation ? ` ${t.sim}` : cached ? ` ${t.cch}` : '');

  const effectiveCurveNumber = effectiveCN(+$('soilCN').value);
  const runoff = qVal(precipitation, effectiveCurveNumber);

  lastP = precipitation;
  lastQ = runoff;

  $('runoffVal').innerText = `${runoff.toFixed(1)} ${t.u}`;

  if (week.length) renderWeek();

  let colour = '#10b981';
  let label = t.low;

  if (runoff >= 20 || peakHourly >= 25) {
    colour = '#ef4444';
    label = t.high;

    $('riskBanner').style.background = '#7f1d1d';
    $('riskBanner').style.color = '#fca5a5';

  } else if (runoff >= 5 || peakHourly >= 12) {
    colour = '#f59e0b';
    label = t.med;

    $('riskBanner').style.background = '#78350f';
    $('riskBanner').style.color = '#fcd34d';

  } else {
    $('riskBanner').style.background = '#064e3b';
    $('riskBanner').style.color = '#34d399';
  }

  const damTitle = lastDam
    ? (lang === 'ar' ? lastDam.ar : lastDam.en)
    : '';

  if (map) {
    if (activeBasin) {
      basinLayer?.resetStyle(activeBasin);
    }

    activeBasin = preferredBasin || findBasinAtPoint(cLat, cLon);

    if (activeBasin) {
      activeBasin.setStyle({
        color: colour,
        weight: 3,
        fillColor: colour,
        fillOpacity: 0.38
      });
    }

    // No nearest-centroid fallback:
    // an unrelated basin must not be assigned to the selected point.
    lastArea = getBasinArea(activeBasin);

    // Peak discharge is deliberately not estimated here.
    // The previous empirical formula was not sufficiently supported.
    lastQp = 0;

    if (activeBasin) {
      if (circle) {
        removeLayer(circle);
        circle = null;
      }
    } else {
      const radius = Math.min(
        8000,
        Math.max(800, runoff * 50)
      );

      if (!circle) {
        circle = L.circle(
          [cLat, cLon],
          {
            color: colour,
            fillColor: colour,
            fillOpacity: 0.35,
            radius
          }
        ).addTo(map);
      } else {
        circle.setLatLng([cLat, cLon]);
        circle.setStyle({
          color: colour,
          fillColor: colour
        });
        circle.setRadius(radius);
      }
    }

    const basinTitle = lastArea
      ? (lang === 'ar' ? 'حوض تصريف طبيعي' : 'Natural Sub-basin')
      : '';

    const title = damTitle || basinTitle;

    const areaText = lastArea
      ? (lang === 'ar'
          ? `<br><b>مساحة الحوض:</b> ${Math.round(lastArea)} كم²`
          : `<br><b>Basin area:</b> ${Math.round(lastArea)} km²`)
      : '';

    const popup = `
      <div dir="${lang === 'ar' ? 'rtl' : 'ltr'}"
           style="text-align:${lang === 'ar' ? 'right' : 'left'}">
        ${title ? `<b>${escapeHTML(title)}</b><br>` : ''}
        <b>${escapeHTML(t.prn)}</b>
        ${precipitation.toFixed(1)} ${escapeHTML(t.u)}
        (${peakHourly.toFixed(1)}/h)
        <br>
        <b>${escapeHTML(t.pq)}</b>
        ${runoff.toFixed(1)} ${escapeHTML(t.u)}
        (CN=${effectiveCurveNumber})
        ${areaText}
        <br>
        <span style="color:${colour}">
          ${escapeHTML(label)}
        </span>
        <br>
        <small>
          ${lang === 'ar'
            ? 'تقدير أولي للجريان السطحي، وليس تنبؤاً مؤكداً بالفيضانات.'
            : 'Preliminary runoff estimate, not a confirmed flood prediction.'}
        </small>
      </div>
    `;

    if (!marker) {
      marker = L.marker([cLat, cLon]).addTo(map);
    }

    marker.setLatLng([cLat, cLon]);
    marker.bindPopup(popup).openPopup();
  }

  const bannerTitle = damTitle ||
    (lastArea
      ? (lang === 'ar' ? 'حوض تصريف طبيعي' : 'Natural Sub-basin')
      : '');

  lastLbl = label;

  $('riskBanner').innerText =
    bannerTitle ? `${bannerTitle}: ${label}` : label;
}

/* -------------------------------------------------------
   Sharing
------------------------------------------------------- */

function shareAlert() {
  const isArabic = lang === 'ar';
  const t = getTranslations();

  let locationName = lastDam
    ? (isArabic ? lastDam.ar : lastDam.en)
    : '';

  if (!locationName && Array.isArray(t.regs)) {
    let bestDistance = Infinity;

    t.regs.forEach(region => {
      if (!region[2]) {
        const point = region[0].split(',');

        const distance = Math.hypot(
          cLat - Number(point[0]),
          cLon - Number(point[1])
        );

        if (distance < bestDistance) {
          bestDistance = distance;
          locationName = region[1];
        }
      }
    });
  }

  const mapUrl =
    `https://maps.google.com/?q=${cLat.toFixed(5)},${cLon.toFixed(5)}`;

  const basinText = lastArea
    ? (isArabic
        ? `\n🏞️ مساحة الحوض: ${Math.round(lastArea)} كم²`
        : `\n🏞️ Basin area: ${Math.round(lastArea)} km²`)
    : '';

  const message = isArabic
    ? `⚠️ تنبيه هيدروليبيا${locationName ? ' — ' + locationName : ''}
📍 ${cLat.toFixed(4)}, ${cLon.toFixed(4)}
🗺️ ${mapUrl}
🌧️ المطر: ${lastP.toFixed(1)} ملم
🌊 الجريان التقديري: ${lastQ.toFixed(1)} ملم${basinText}
📊 ${lastLbl}
تنبيه: التقديرات أولية ولا تمثل إنذاراً رسمياً.`
    : `⚠️ HydroLibya Alert${locationName ? ' — ' + locationName : ''}
📍 ${cLat.toFixed(4)}, ${cLon.toFixed(4)}
🗺️ ${mapUrl}
🌧️ Rainfall: ${lastP.toFixed(1)} mm
🌊 Estimated runoff: ${lastQ.toFixed(1)} mm${basinText}
📊 ${lastLbl}
Note: These are preliminary estimates, not an official warning.`;

  if (navigator.share) {
    navigator.share({
      title: 'HydroLibya',
      text: message
    }).catch(() => {});
  } else if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(message)
      .then(() => alert(message))
      .catch(() => alert(message));
  } else {
    alert(message);
  }
}

/* -------------------------------------------------------
   GPS
------------------------------------------------------- */

function locateUser() {
  if (!('geolocation' in navigator)) {
    alert(getTranslations().gps);
    return;
  }

  navigator.geolocation.getCurrentPosition(
    position => {
      const lat = position.coords.latitude;
      const lon = position.coords.longitude;

      $('regionSelect').value = 'gps';

      if (map) map.setView([lat, lon], 12);

      selectPt(lat, lon);
    },
    () => alert(getTranslations().gps),
    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 60000
    }
  );
}

/* -------------------------------------------------------
   Application initialisation
------------------------------------------------------- */

applyLang();

const mapTimer = setInterval(() => {
  if (typeof L !== 'undefined') {
    startMap();
    clearInterval(mapTimer);
  }
}, 150);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js')
      .catch(error => console.warn('Service worker:', error));
  });
}

window.addEventListener('online', () => {
  const status = $('netStatus');
  if (status) status.innerText = getTranslations().on;
});

window.addEventListener('offline', () => {
  const status = $('netStatus');
  if (status) {
    status.innerText =
      lang === 'ar' ? 'غير متصل' : 'Offline';
  }
});

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  dp = event;

  if ($('installBtn')) {
    $('installBtn').style.display = 'block';
  }
});

if ($('installBtn')) {
  $('installBtn').addEventListener('click', async () => {
    if (!dp) return;

    dp.prompt();

    await dp.userChoice;

    dp = null;
    $('installBtn').style.display = 'none';
  });
}
