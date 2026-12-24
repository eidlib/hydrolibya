let lang='ar',map=null,marker=null,circle=null,basinLayer=null,activeBasin=null,cLat=32.8872,cLon=13.1913,week=[],selDay=0,elev=null,past5=0,lastP=0,lastQ=0,lastQp=0,lastArea=0,lastCap=0,lastTitle='',lastLbl='',dp=null,damPins=[];
const $=id=>document.getElementById(id);
function ptInRing(x,y,ring){let inside=false;for(let i=0,j=ring.length-1;i<ring.length;j=i++){const xi=ring.at(i).at(0),yi=ring.at(i).at(1),xj=ring.at(j).at(0),yj=ring.at(j).at(1);if(((yi>y)!==(yj>y))&&(x<(xj-xi)*(y-yi)/(yj-yi)+xi))inside=!inside;}return inside;}
function ptInGeom(lat,lon,g){if(!g)return false;const polys=g.type==='Polygon'?[g.coordinates]:(g.type==='MultiPolygon'?g.coordinates:[]);return polys.some(p=>ptInRing(lon,lat,p.at(0)));}
function toggleHelp(){const m=$('helpModal');if(m)m.style.display=m.style.display==='none'?'block':'none';}
function renderHelp(){
  if(!$('hTitle'))return;
  $('hTitle').innerText=lang==='ar'?'دليل استخدام هيدروليبيا (HydroLibya)':'HydroLibya User Guide';
  $('hBody').innerHTML=lang==='ar'?`<p><b>1. استكشاف الخريطة:</b> انقر على أي مكان في ليبيا أو اختر إقليماً من القائمة لتحليل مخاطر الأمطار والسيول.</p><p style="margin-top:6px"><b>2. السدود الليبية (🔵):</b> النقاط الزرقاء تمثل 16 سداً رئيسياً. عند النقر عليها أو بالقرب منها، يقارن التطبيق حجم السيول بسعة تخزين السد (مليون م³).</p><p style="margin-top:6px"><b>3. مؤشرات الخطر:</b><br>🟢 <b>أخضر:</b> وضع مستقر وآمن.<br>🟠 <b>برتقالي:</b> تجمع مياه في الأودية أو أمطار غزيرة.<br>🔴 <b>أحمر:</b> تحذير مرتفع من سيول مفاجئة.</p><p style="margin-top:6px"><b>4. المحاكاة اليدوية:</b> أدخل أي كمية مطر (ملم) لاختبار سيناريوهات العواصف.</p>`:`<p><b>1. Explore the Map:</b> Tap anywhere in Libya or pick a region to analyze rainfall and flash-flood risk.</p><p style="margin-top:6px"><b>2. Libyan Dams (🔵):</b> Blue dots mark 16 major dams. Tapping on or near a dam compares incoming runoff volume against reservoir capacity (M m³).</p><p style="margin-top:6px"><b>3. Risk Levels:</b><br>🟢 <b>Green:</b> Stable & safe.<br>🟠 <b>Amber:</b> Moderate pooling in wadis.<br>🔴 <b>Red:</b> High flash-flood warning.</p><p style="margin-top:6px"><b>4. Storm Simulation:</b> Enter any rainfall amount (mm) in Manual to test extreme storm scenarios.</p>`;
}
function updateDamLabels(){if(!map)return;const s=map.getZoom()>=8;damPins.forEach(p=>{p.m.setTooltipContent(lang==='ar'?p.d.ar:p.d.en);s?p.m.openTooltip():p.m.closeTooltip();});}
function applyLang(){
  const t=lang==='ar'?window.T.ar:window.T.en;document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.querySelector('.brand').innerHTML=`${t.title} <span id="subBrand" style="font-size:.7rem;color:#94a3b8">${t.sub}</span>`;
  $('netStatus').innerText=t.on;$('langBtn').innerText=t.bl;$('installBtn').innerText=t.inst;$('lblRegion').innerText=t.lr;$('lblRain').innerText=t.lrn;$('lblRunoff').innerText=t.lq;$('lblElev').innerText=t.le;$('lblAmc').innerText=t.la;$('lblWeek').innerText=t.lw;$('lblSoil').innerText=t.ls;$('lblManual').innerText=t.lm;$('manualRain').placeholder=t.ph;$('btnLocate').innerText=t.loc;$('btnShare').innerText=t.shr;
  const rs=$('regionSelect'),pr=rs.value||'27.5,17.5,5,74';rs.innerHTML=t.regs.map(r=>`<option value="${r.at(0)}" ${r.at(2)?'hidden':''}>${r.at(1)}</option>`).join('');rs.value=pr;
  const ss=$('soilCN'),ps=ss.value||'74';ss.innerHTML=t.soils.map(s=>`<option value="${s.at(0)}">${s.at(1)}</option>`).join('');ss.value=ps;
  $('elevVal').innerText=elev!==null?`${Math.round(elev)} ${t.mu}`:`-- ${t.mu}`;updateDamLabels();renderHelp();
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
function selectPt(lat,lon){
  cLat=lat;cLon=lon;lastCap=0;lastTitle='';
  if(window.LIBYA_DAMS){let best=3500,pt=L.latLng(lat,lon);window.LIBYA_DAMS.forEach(d=>{const dist=pt.distanceTo(L.latLng(d.lat,d.lon));if(dist<best){best=dist;lastCap=d.cap||0;lastTitle=lang==='ar'?d.ar:d.en;}});}
  if(map){if(!marker)marker=L.marker(L.latLng(lat,lon)).addTo(map);else marker.setLatLng(L.latLng(lat,lon));}
  fetchRain(lat,lon);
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
  lastLbl=lbl;b.innerText=lastTitle?`${lastTitle}: ${lbl}`:lbl;
  if(map){
    if(!marker)marker=L.marker(L.latLng(cLat,cLon)).addTo(map);
    if(activeBasin){basinLayer?.resetStyle(activeBasin);activeBasin=null;}
    if(basinLayer){let near=null,minD=18000,pt=L.latLng(cLat,cLon);basinLayer.eachLayer(l=>{if(ptInGeom(cLat,cLon,l.feature?.geometry))activeBasin=l;else{const d=pt.distanceTo(l.getBounds().getCenter());if(d<minD){minD=d;near=l;}}});if(!activeBasin&&near)activeBasin=near;if(activeBasin)activeBasin.setStyle({color:col,weight:3,fillColor:col,fillOpacity:.38});}
    lastArea=activeBasin?.feature?.properties?.area_km2||0;const tp=Math.max(1.5,0.6*Math.sqrt(lastArea||100));lastQp=lastArea?(0.208*lastArea*Q)/tp:0;
    const volM=(lastArea*Q)/1000,pct=lastCap>0?Math.round((volM/lastCap)*100):0;
