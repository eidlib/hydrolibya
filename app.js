let lang='ar',map=null,marker=null,circle=null,basinLayer=null,activeBasin=null,cLat=32.8872,cLon=13.1913,week=[],selDay=0,elev=null,past5=0,lastP=0,lastQ=0,lastQp=0,lastArea=0,lastDam=null,lastLbl='',dp=null,damPins=[];
const $=id=>document.getElementById(id);
function ptInRing(x,y,r){let inside=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const xi=r.at(i).at(0),yi=r.at(i).at(1),xj=r.at(j).at(0),yj=r.at(j).at(1);if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))inside=!inside;}return inside;}
function ptInGeom(lat,lon,g){if(!g)return false;const ps=g.type==='Polygon'?[g.coordinates]:(g.type==='MultiPolygon'?g.coordinates:[]);return ps.some(p=>ptInRing(lon,lat,p.at(0)));}
function updateDamLabels(){if(!map)return;const s=map.getZoom()>=8;damPins.forEach(p=>{p.m.setTooltipContent(lang==='ar'?p.d.ar:p.d.en);s?p.m.openTooltip():p.m.closeTooltip();});}
function applyLang(){
  const t=lang==='ar'?window.T.ar:window.T.en;document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.querySelector('.brand').innerHTML=`${t.title} <span id="subBrand" style="font-size:.7rem;color:#94a3b8">${t.sub}</span>`;
  $('netStatus').innerText=t.on;$('langBtn').innerText=t.bl;$('installBtn').innerText=t.inst;$('lblRegion').innerText=t.lr;$('lblRain').innerText=t.lrn;$('lblRunoff').innerText=t.lq;$('lblElev').innerText=t.le;$('lblAmc').innerText=t.la;$('lblWeek').innerText=t.lw;$('lblSoil').innerText=t.ls;$('lblManual').innerText=t.lm;$('manualRain').placeholder=t.ph;$('btnLocate').innerText=t.loc;$('btnShare').innerText=t.shr;if ($('tMap')) {
  $('tMap').innerText = t.tMap; $('tDams').innerText = t.tDams; $('tLog').innerText = t.tLog;
  $('lblObsLoc').innerText = t.lOl; $('obsPlace').placeholder = t.pOl;
  $('lblObsLvl').innerText = t.lOd; $('lblObsSt').innerText = t.lOs;
  $('lblObsNote').innerText = t.lOn; $('obsNote').placeholder = t.pOn; $('btnSaveLog').innerText = t.bSv;$('btnExportCsv').innerText = t.bEx;
  const st = $('obsStatus'), pst = st.value || 'Dry';
  st.innerHTML = t.sts.map(s => `<option value="${s[0]}">${s[1]}</option>`).join('');
  st.value = pst;
  if (typeof renderDams === 'function') renderDams();
  if (typeof renderLogs === 'function') renderLogs();
}
  const rs=$('regionSelect'),pr=rs.value||'27.5,17.5,5,74';rs.innerHTML=t.regs.map(r=>`<option value="${r.at(0)}" ${r.at(2)?'hidden':''}>${r.at(1)}</option>`).join('');rs.value=pr;
  const ss=$('soilCN'),ps=ss.value||'74';ss.innerHTML=t.soils.map(s=>`<option value="${s.at(0)}">${s.at(1)}</option>`).join('');ss.value=ps;
  $('elevVal').innerText=elev!==null?`${Math.round(elev)} ${t.mu}`:`-- ${t.mu}`;updateDamLabels();
  const m=parseFloat($('manualRain').value);if(week.length||!isNaN(m)){if(week.length)renderWeek();calc(!isNaN(m));}else{$('rainVal').innerText=`-- ${t.u}`;$('runoffVal').innerText=`-- ${t.u}`;$('riskBanner').innerText=t.pr;}
}
function toggleLang(){lang=lang==='ar'?'en':'ar';applyLang();}
function startMap(){
  if(map||typeof L==='undefined')return;map=L.map('map').setView(L.latLng(27.5,17.5),5);
  L.tileLayer('https://{s}.'+['tile','openstreetmap','org'].join('.')+'/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);
  setTimeout(()=>map.invalidateSize(),300);
  fetch('basins.geojson').then(r=>r.ok?r.json():null).then(gj=>{if(gj){basinLayer=L.geoJSON(gj,{style:{color:'#0284c7',weight:1.2,fillColor:'#0284c7',fillOpacity:.06}}).addTo(map);basinLayer.on('click',e=>{L.DomEvent.stopPropagation(e);$('regionSelect').value='custom';selectPt(e.latlng.lat,e.latlng.lng);});if(week.length)calc(!isNaN(parseFloat($('manualRain').value)));}}).catch(()=>{});
  if(window.LIBYA_DAMS)window.LIBYA_DAMS.forEach(d=>{const m=L.circleMarker(L.latLng(d.lat,d.lon),{radius:8,color:'#38bdf8',fillColor:'#0284c7',fillOpacity:.95,weight:2.5}).addTo(map);m.bindTooltip(lang==='ar'?d.ar:d.en,{permanent:true,direction:'top',offset:L.point(0,-6),className:'dam-lbl'});m.on('click',()=>{$('regionSelect').value='custom';$('soilCN').value=String(d.cn);map.setView(L.latLng(d.lat,d.lon),11);selectPt(d.lat,d.lon);});damPins.push({m,d});});
  updateDamLabels();map.on('zoomend',updateDamLabels);map.on('click',e=>{$('regionSelect').value='custom';selectPt(e.latlng.lat,e.latlng.lng);});
}
function jumpToRegion(){const v=$('regionSelect').value;if(v==='gps'||v==='custom')return;const p=v.split(','),lat=parseFloat(p.at(0)),lon=parseFloat(p.at(1)),z=parseInt(p.at(2));$('soilCN').value=p.at(3);if(map)map.setView(L.latLng(lat,lon),z);if(z>5)selectPt(lat,lon);}
function selectPt(lat, lon) {
  cLat = lat;
  cLon = lon;
  lastDam = null;
  if (window.LIBYA_DAMS && typeof L !== 'undefined') {
    let best = 1000, pt = L.latLng(lat, lon);
    window.LIBYA_DAMS.forEach(d => {
      const dist = pt.distanceTo(L.latLng(d.lat, d.lon));
      if (dist < best) { best = dist; lastDam = d; }
    });
  }
  if (map && typeof L !== 'undefined') {
    if (!marker) marker = L.marker(L.latLng(lat, lon)).addTo(map);
    else marker.setLatLng(L.latLng(lat, lon));
  }
  fetchRain(lat, lon);
}
async function fetchRain(lat,lon){
  const t=lang==='ar'?window.T.ar:window.T.en;$('riskBanner').innerText=`${t.an} (${lat.toFixed(2)}, ${lon.toFixed(2)})...`;
  try{
    const res=await fetch('https://'+['api','open-meteo','com'].join('.')+'/v1/forecast?latitude='+lat+'&longitude='+lon+'&daily=precipitation_sum&hourly=precipitation&past_days=5&forecast_days=7&timezone=Africa%2FTripoli');
    const d=await res.json();elev=typeof d.elevation==='number'?d.elevation:null;$('elevVal').innerText=elev!==null?`${Math.round(elev)} ${t.mu}`:`-- ${t.mu}`;
    const allP=d.daily.precipitation_sum,allT=d.daily.time,hrP=d.hourly?.precipitation||[];past5=0;for(let i=0;i<5;i++)past5+=(allP.at(i)||0);
    week=[];for(let i=5;i<allT.length;i++){let pk=0;for(let h=i*24;h<(i+1)*24;h++)if((hrP.at(h)||0)>pk)pk=hrP.at(h);week.push({date:allT.at(i),rain:allP.at(i)||0,peakHr:pk});}
    selDay=0;$('manualRain').value='';localStorage.setItem('lastWeek',JSON.stringify({week,past5,elev}));renderWeek();calc(false);
  }catch(e){const sv=JSON.parse(localStorage.getItem('lastWeek')||'null');week=sv&&sv.week?sv.week:[{date:new Date().toISOString().slice(0,10),rain:0,peakHr:0}];past5=sv?sv.past5:0;elev=sv?sv.elev:null;$('elevVal').innerText=elev!==null?`${Math.round(elev)} ${t.mu}`:`-- ${t.mu}`;selDay=0;renderWeek();calc(false,true);}
}
function effectiveCN(b){if(past5<12){$('amcVal').innerText=`AMC I (${past5.toFixed(0)}mm)`;return Math.round((4.2*b)/(10-0.058*b));}if(past5>35){$('amcVal').innerText=`AMC III (${past5.toFixed(0)}mm)`;return Math.round((23*b)/(10+0.13*b));}$('amcVal').innerText=`AMC II (${past5.toFixed(0)}mm)`;return b;}
function qVal(P,CN){const S=(25400/CN)-254,Ia=0.05*S;return P>Ia?Math.pow(P-Ia,2)/(P-Ia+S):0;}
function renderWeek(){const CN=effectiveCN(+$('soilCN').value),loc=lang==='ar'?'ar-LY':'en-US';$('weekRow').innerHTML=week.map((d,i)=>{const dn=new Date(d.date+'T00:00:00').toLocaleDateString(loc,{weekday:'short'}),q=qVal(d.rain,CN),qc=(q>=20||(d.peakHr||0)>=25)?'#fca5a5':((q>=5||(d.peakHr||0)>=12)?'#fcd34d':'#34d399');return `<div class="day ${i===selDay?'act':''}" onclick="pickDay(${i})"><div class="dn">${dn} ${d.date.slice(8)}</div><div class="dr">${d.rain.toFixed(1)}</div><div class="dq" style="color:${qc}">Q:${q.toFixed(1)}</div></div>`;}).join('');}
function pickDay(i){selDay=i;$('manualRain').value='';renderWeek();calc(false);}
function calc(man=false,cch=false){
  const t=lang==='ar'?window.T.ar:window.T.en,m=parseFloat($('manualRain').value),cur=week.at(selDay),isSim=man&&!isNaN(m),P=isSim?m:(cur?cur.rain:0),pkHr=isSim?(m/3):(cur?.peakHr||0);
  $('rainVal').innerText=`${P.toFixed(1)} ${t.u} (${pkHr.toFixed(1)}/h)${isSim?' '+t.sim:(cch?' '+t.cch:'')}`;
  const effCN=effectiveCN(+$('soilCN').value),Q=qVal(P,effCN);lastP=P;lastQ=Q;$('runoffVal').innerText=`${Q.toFixed(1)} ${t.u}`;if(week.length)renderWeek();
  const b=$('riskBanner');let col='#10b981',lbl=t.low;if(Q>=20||pkHr>=25){b.style.background='#7f1d1d';b.style.color='#fca5a5';col='#ef4444';lbl=t.high;}else if(Q>=5||pkHr>=12){b.style.background='#78350f';b.style.color='#fcd34d';col='#f59e0b';lbl=t.med;}else{b.style.background='#064e3b';b.style.color='#34d399';}
  const title=lastDam?(lang==='ar'?lastDam.ar:lastDam.en):(activeBasin?(lang==='ar'?'حوض تصريف طبيعي':'Natural Sub-basin'):'');
  lastLbl=lbl;b.innerText=title?`${title}: ${lbl}`:lbl;
  if(map){
    if(!marker)marker=L.marker(L.latLng(cLat,cLon)).addTo(map);if(activeBasin){basinLayer?.resetStyle(activeBasin);activeBasin=null;}
    if(basinLayer){let near=null,minD=18000,pt=L.latLng(cLat,cLon);basinLayer.eachLayer(l=>{if(ptInGeom(cLat,cLon,l.feature?.geometry))activeBasin=l;else{const d=pt.distanceTo(l.getBounds().getCenter());if(d<minD){minD=d;near=l;}}});if(!activeBasin&&near)activeBasin=near;if(activeBasin)activeBasin.setStyle({color:col,weight:3,fillColor:col,fillOpacity:.38});}
    lastArea=activeBasin?.feature?.properties?.area_km2||0;const tp=Math.max(1.5,0.6*Math.sqrt(lastArea||100));lastQp=lastArea?(0.208*lastArea*Q)/tp:0;const cap=lastDam?.cap||0,sum7Q=week.reduce((s,d)=>s+qVal(d.rain,effCN),0),vol1=(lastArea*Q)/1000,vol7=(lastArea*sum7Q)/1000,pct7=cap>0?Math.round((vol7/cap)*100):0;if(lastDam){const dc=JSON.parse(localStorage.getItem('damVolCache')||'{}');dc[lastDam.en]={v1:vol1.toFixed(1),v7:vol7.toFixed(1),p7:pct7};localStorage.setItem('damVolCache',JSON.stringify(dc));}
    if(activeBasin){if(circle){map.removeLayer(circle);circle=null;}}else{const r=Math.min(8000,Math.max(800,Q*50));if(!circle)circle=L.circle(L.latLng(cLat,cLon),{color:col,fillColor:col,fillOpacity:.35,radius:r}).addTo(map);else{circle.setLatLng(L.latLng(cLat,cLon));circle.setStyle({color:col,fillColor:col});circle.setRadius(r);}}
    const hdr=lastDam?(lang==='ar'?lastDam.ar:lastDam.en):(lastArea?(lang==='ar'?'حوض تصريف طبيعي':'Natural Sub-basin'):''),fl=lastArea?(lang==='ar'?`<br><b>الحوض:</b> ${Math.round(lastArea)} كم² | <b>الذروة:</b> ${lastQp.toFixed(1)} م³/ث`:`<br><b>Basin:</b> ${Math.round(lastArea)} km² | <b>Peak:</b> ${lastQp.toFixed(1)} m³/s`):'',dl=cap>0?(lang==='ar'?`<br><b>الوارد (يوم / 7 أيام):</b> ${vol1.toFixed(1)} / <b>${vol7.toFixed(1)}</b> من ${cap} مليون م³ (${pct7}%)`:`<br><b>Inflow (1d / 7d):</b> ${vol1.toFixed(1)} / <b>${vol7.toFixed(1)}</b> of ${cap} M m³ (${pct7}%)`):'';
    marker.bindPopup(`<div dir="${lang==='ar'?'rtl':'ltr'}" style="text-align:${lang==='ar'?'right':'left'}">${hdr?'<b>'+hdr+'</b><br>':''}<b>${t.prn}</b> ${P.toFixed(1)} ${t.u} (${pkHr.toFixed(1)}/h)<br><b>${t.pq}</b> ${Q.toFixed(1)} ${t.u} (CN=${effCN})${fl}${dl}<br><b style="color:${col}">${lbl}</b></div>`).openPopup();
  }
}
function shareAlert() {
  const isAr = lang === 'ar', t = isAr ? window.T.ar : window.T.en;
  let loc = lastDam ? (isAr ? lastDam.ar : lastDam.en) : '';
  if (!loc && t.regs) {
    let best = 1e9;
    t.regs.forEach(r => {
      if (!r[2]) {
        const p = r[0].split(','), d = Math.hypot(cLat - +p[0], cLon - +p[1]);
        if (d < best) { best = d; loc = r[1]; }
      }
    });
  }
  const c = lastDam?.cap || 0, effCN = effectiveCN(+$('soilCN').value);
  const sum7Q = week.reduce((s, d) => s + qVal(d.rain, effCN), 0);
  const v1 = (lastArea * lastQ) / 1000, v7 = (lastArea * sum7Q) / 1000;
  const p7 = c > 0 ? Math.round((v7 / c) * 100) : 0;
  const dt = c > 0 ? (isAr
    ? `\n🏗️ الوارد (يوم / 7 أيام): ${v1.toFixed(1)} / ${v7.toFixed(1)} من ${c} مليون م³ (${p7}%)`
    : `\n🏗️ Inflow (1d / 7d): ${v1.toFixed(1)} / ${v7.toFixed(1)} of ${c} M m³ (${p7}%)`) : '';
  const qt = lastArea ? (isAr
    ? `\n🏞️ الحوض: ${Math.round(lastArea)} كم² (${lastQp.toFixed(1)} م³/ث)`
    : `\n🏞️ Basin: ${Math.round(lastArea)} km² (${lastQp.toFixed(1)} m³/s)`) : '';
  const mapUrl = `https://${['maps','google','com'].join('.')}/?q=${cLat.toFixed(5)},${cLon.toFixed(5)}`;
  const msg = isAr
    ? `⚠️ تنبيه هيدروليبيا${loc ? ' — ' + loc : ''}\n📍 ${cLat.toFixed(4)}, ${cLon.toFixed(4)}\n🗺️ ${mapUrl}\n🌧️ المطر: ${lastP.toFixed(1)} ملم\n🌊 الجريان: ${lastQ.toFixed(1)} ملم${qt}${dt}\n📊 ${lastLbl}`
    : `⚠️ HydroLibya Alert${loc ? ' — ' + loc : ''}\n📍 ${cLat.toFixed(4)}, ${cLon.toFixed(4)}\n🗺️ ${mapUrl}\n🌧️ Rain: ${lastP.toFixed(1)} mm\n🌊 Runoff: ${lastQ.toFixed(1)} mm${qt}${dt}\n📊 ${lastLbl}`;
  if (navigator.share) navigator.share({ title: 'هيدروليبيا', text: msg }).catch(() => {});
  else { navigator.clipboard?.writeText(msg); alert(msg); }
}
function locateUser(){if('geolocation' in navigator)navigator.geolocation.getCurrentPosition(p=>{$('regionSelect').value='gps';if(map)map.setView(L.latLng(p.coords.latitude,p.coords.longitude),12);selectPt(p.coords.latitude,p.coords.longitude);},()=>alert((lang==='ar'?window.T.ar:window.T.en).gps));}
applyLang();const mapTimer=setInterval(()=>{if(typeof L!=='undefined'){startMap();clearInterval(mapTimer);}},150);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();dp=e;$('installBtn').style.display='block';});
$('installBtn').addEventListener('click',async()=>{if(dp){dp.prompt();await dp.userChoice;dp=null;$('installBtn').style.display='none';}});
