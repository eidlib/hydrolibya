let lang='ar',map=null,marker=null,circle=null,cLat=32.8872,cLon=13.1913,week=[],selDay=0;
const T={
  ar:{sub:'النسخة الوطنية',on:'متصل سحابياً',bl:'EN',inst:'📲 تثبيت التطبيق (PWA)',pr:'انقر على أي نقطة في ليبيا لتحليل مخاطر الأمطار',an:'جاري تحليل',lr:'انتقال سريع للأقاليم والأحواض الليبية',lrn:'الأمطار المتوقعة',lq:'الجريان السطحي (Q)',lw:'توقعات 7 أيام (انقر على أي يوم)',ls:'طبيعة التربة (SCS-CN)',lm:'محاكاة يدوية (ملم)',ph:'أدخل المطر',loc:'📍 تحديد موقعي الحالي في ليبيا',u:'ملم',sim:'(محاكاة)',cch:'(مخزن)',gps:'يرجى تفعيل GPS في الهاتف.',low:'الوضع مستقر: جريان منخفض (آمن)',med:'تنبيه متوسط: تجمع مياه في المنخفضات والأودية',high:'تحذير مرتفع: سيول وجريان سطحي كثيف!',prn:'المطر:',pq:'الجريان (Q):',
    regs:[{v:'27.5,17.5,5,74',t:'-- عرض كامل الأراضي الليبية --'},{v:'gps',t:'📍 موقعي الحالي (GPS)',h:1},{v:'custom',t:'📌 نقطة محددة على الخريطة',h:1},{v:'32.8872,13.1913,11,88',t:'طرابلس وحوض وادي المجينين'},{v:'32.1167,20.0667,11,82',t:'بنغازي وحوض وادي القطارة'},{v:'32.7569,22.6367,11,82',t:'درنة والجبل الأخضر'},{v:'32.0667,12.5333,10,82',t:'جبل نفوسة (غريان - يفرن)'},{v:'32.3754,15.0925,10,74',t:'مصراتة والمنطقة الوسطى'},{v:'27.0377,14.4283,9,63',t:'سبها وأودية فزان'},{v:'24.9647,10.1728,10,82',t:'غات وجبال أكاكوس'},{v:'24.1989,23.2909,9,63',t:'الكفرة والجنوب الشرقي'}],
    soils:[{v:'88',t:'منطقة حضرية (CN=88)'},{v:'82',t:'جبال وصخور (CN=82)'},{v:'74',t:'سهول زراعية (CN=74)'},{v:'63',t:'صحراء ورملية (CN=63)'}]},
  en:{sub:'National Edition',on:'Cloud Online',bl:'عربي',inst:'📲 Install App (PWA)',pr:'Tap anywhere in Libya to analyze rainfall & flood risk',an:'Analyzing',lr:'Quick Jump to Libyan Regions & Basins',lrn:'Forecast Rain',lq:'Runoff (Q)',lw:'7-Day Forecast (Tap any day)',ls:'Soil Type (SCS-CN)',lm:'Manual Rain (mm)',ph:'Enter mm',loc:'📍 Locate My Current Position',u:'mm',sim:'(Sim)',cch:'(Cached)',gps:'Please enable GPS on your phone.',low:'Stable: Low surface runoff (Safe)',med:'Moderate Alert: Pooling in low areas & wadis',high:'High Warning: Heavy runoff & flash flood risk!',prn:'Rain:',pq:'Runoff (Q):',
    regs:[{v:'27.5,17.5,5,74',t:'-- Full View of Libya --'},{v:'gps',t:'📍 My Location (GPS)',h:1},{v:'custom',t:'📌 Custom Map Point',h:1},{v:'32.8872,13.1913,11,88',t:'Tripoli & Wadi Al-Majinin'},{v:'32.1167,20.0667,11,82',t:'Benghazi & Wadi Al-Qattara'},{v:'32.7569,22.6367,11,82',t:'Derna & Jabal Al-Akhdar'},{v:'32.0667,12.5333,10,82',t:'Nafusa Mountains'},{v:'32.3754,15.0925,10,74',t:'Misrata & Central Region'},{v:'27.0377,14.4283,9,63',t:'Sabha & Fezzan Wadis'},{v:'24.9647,10.1728,10,82',t:'Ghat & Acacus Mountains'},{v:'24.1989,23.2909,9,63',t:'Kufra & Southeast Libya'}],
    soils:[{v:'88',t:'Urban / Paved (CN=88)'},{v:'82',t:'Mountains / Rocky (CN=82)'},{v:'74',t:'Agricultural Plains (CN=74)'},{v:'63',t:'Desert / Sandy (CN=63)'}]}
};
function applyLang(){
  const t=lang==='ar'?T.ar:T.en;
  document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.getElementById('subBrand').innerText=t.sub;document.getElementById('netStatus').innerText=t.on;
  document.getElementById('langBtn').innerText=t.bl;document.getElementById('installBtn').innerText=t.inst;
  document.getElementById('lblRegion').innerText=t.lr;document.getElementById('lblRain').innerText=t.lrn;
  document.getElementById('lblRunoff').innerText=t.lq;document.getElementById('lblWeek').innerText=t.lw;
  document.getElementById('lblSoil').innerText=t.ls;document.getElementById('lblManual').innerText=t.lm;
  document.getElementById('manualRain').placeholder=t.ph;document.getElementById('btnLocate').innerText=t.loc;
  const rs=document.getElementById('regionSelect'),pr=rs.value||'27.5,17.5,5,74';
  rs.innerHTML=t.regs.map(r=>`<option value="${r.v}" ${r.h?'hidden':''}>${r.t}</option>`).join('');rs.value=pr;
  const ss=document.getElementById('soilCN'),ps=ss.value||'74';
  ss.innerHTML=t.soils.map(s=>`<option value="${s.v}">${s.t}</option>`).join('');ss.value=ps;
  const m=parseFloat(document.getElementById('manualRain').value);
  if(week.length||!isNaN(m)){if(week.length)renderWeek();calc(!isNaN(m));}
  else{
    document.getElementById('rainVal').innerText=`-- ${t.u}`;
    document.getElementById('runoffVal').innerText=`-- ${t.u}`;
    document.getElementById('riskBanner').innerText=t.pr;
  }
}
function toggleLang(){lang=lang==='ar'?'en':'ar';applyLang();}
function startMap(){
  if(map||typeof L==='undefined')return;
  map=L.map('map').setView(L.latLng(27.5,17.5),5);
  L.tileLayer('https://{s}.'+['tile','openstreetmap','org'].join('.')+'/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);
  setTimeout(()=>map.invalidateSize(),300);
  map.on('click',e=>{document.getElementById('regionSelect').value='custom';selectPt(e.latlng.lat,e.latlng.lng);});
}
function jumpToRegion(){
  const v=document.getElementById('regionSelect').value;if(v==='gps'||v==='custom')return;
  const p=v.split(','),lat=parseFloat(p.at(0)),lon=parseFloat(p.at(1)),z=parseInt(p.at(2));
  document.getElementById('soilCN').value=p.at(3);
  if(map)map.setView(L.latLng(lat,lon),z);if(z>5)selectPt(lat,lon);
}
function selectPt(lat,lon){
  cLat=lat;cLon=lon;
  if(map){if(!marker)marker=L.marker(L.latLng(lat,lon)).addTo(map);else marker.setLatLng(L.latLng(lat,lon));}
  fetchRain(lat,lon);
}
async function fetchRain(lat,lon){
  const t=lang==='ar'?T.ar:T.en;
  document.getElementById('riskBanner').innerText=`${t.an} (${lat.toFixed(2)}, ${lon.toFixed(2)})...`;
  try{
    const api='https://'+['api','open-meteo','com'].join('.');
    const res=await fetch(api+'/v1/forecast?latitude='+lat+'&longitude='+lon+'&daily=precipitation_sum&timezone=Africa%2FTripoli&forecast_days=7');
    const d=await res.json();
    week=d.daily.time.map((dt,i)=>({date:dt,rain:d.daily.precipitation_sum.at(i)||0}));
    selDay=0;document.getElementById('manualRain').value='';localStorage.setItem('lastWeek',JSON.stringify(week));
    renderWeek();calc(false);
  }catch(e){
    const sv=JSON.parse(localStorage.getItem('lastWeek')||'null');
    week=sv&&sv.length?sv:[{date:new Date().toISOString().slice(0,10),rain:0}];
    selDay=0;renderWeek();calc(false,true);
  }
}
function qVal(P,CN){const S=(25400/CN)-254,Ia=0.05*S;return P>Ia?Math.pow(P-Ia,2)/(P-Ia+S):0;}
function renderWeek(){
  const row=document.getElementById('weekRow'),CN=+document.getElementById('soilCN').value,loc=lang==='ar'?'ar-LY':'en-US';
  row.innerHTML=week.map((d,i)=>{
    const dn=new Date(d.date+'T00:00:00').toLocaleDateString(loc,{weekday:'short'});
    const q=qVal(d.rain,CN),qc=q>=20?'#fca5a5':(q>=5?'#fcd34d':'#34d399');
    return `<div class="day ${i===selDay?'act':''}" onclick="pickDay(${i})"><div class="dn">${dn} ${d.date.slice(8)}</div><div class="dr">${d.rain.toFixed(1)}</div><div class="dq" style="color:${qc}">Q:${q.toFixed(1)}</div></div>`;
  }).join('');
}
function pickDay(i){selDay=i;document.getElementById('manualRain').value='';renderWeek();calc(false);}
function calc(man=false,cch=false){
  const t=lang==='ar'?T.ar:T.en,m=parseFloat(document.getElementById('manualRain').value);
  const cur=week.at(selDay),base=cur?cur.rain:0,P=(man&&!isNaN(m))?m:base;
  const tag=(man&&!isNaN(m))?` ${t.sim}`:(cch?` ${t.cch}`:'');
  document.getElementById('rainVal').innerText=`${P.toFixed(1)} ${t.u}${tag}`;
  const Q=qVal(P,+document.getElementById('soilCN').value);
  document.getElementById('runoffVal').innerText=`${Q.toFixed(1)} ${t.u}`;
  if(week.length)renderWeek();
  const b=document.getElementById('riskBanner');let col='#10b981',lbl=t.low;
  if(Q>=20){b.style.background='#7f1d1d';b.style.color='#fca5a5';col='#ef4444';lbl=t.high;}
  else if(Q>=5){b.style.background='#78350f';b.style.color='#fcd34d';col='#f59e0b';lbl=t.med;}
  else{b.style.background='#064e3b';b.style.color='#34d399';}
  b.innerText=lbl;
  if(map){
    if(!marker)marker=L.marker(L.latLng(cLat,cLon)).addTo(map);
    const r=Math.min(8000,Math.max(800,Q*50));
    if(!circle)circle=L.circle(L.latLng(cLat,cLon),{color:col,fillColor:col,fillOpacity:.35,radius:r}).addTo(map);
    else{circle.setLatLng(L.latLng(cLat,cLon));circle.setStyle({color:col,fillColor:col});circle.setRadius(r);}
    marker.bindPopup(`<div dir="${lang==='ar'?'rtl':'ltr'}" style="text-align:${lang==='ar'?'right':'left'}"><b>${t.prn}</b> ${P.toFixed(1)} ${t.u}<br><b>${t.pq}</b> ${Q.toFixed(1)} ${t.u}<br><b style="color:${col}">${lbl}</b></div>`).openPopup();
  }
}
function locateUser(){
  if('geolocation' in navigator)navigator.geolocation.getCurrentPosition(p=>{
    document.getElementById('regionSelect').value='gps';
    if(map)map.setView(L.latLng(p.coords.latitude,p.coords.longitude),12);
    selectPt(p.coords.latitude,p.coords.longitude);
  },()=>alert((lang==='ar'?T.ar:T.en).gps));
}
applyLang();
const mapTimer=setInterval(()=>{if(typeof L!=='undefined'){startMap();clearInterval(mapTimer);}},150);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
let dp;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();dp=e;document.getElementById('installBtn').style.display='block';});
document.getElementById('installBtn').addEventListener('click',async()=>{if(dp){dp.prompt();await dp.userChoice;dp=null;document.getElementById('installBtn').style.display='none';}});
