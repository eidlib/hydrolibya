let lang='ar',map=null,marker=null,circle=null,cLat=32.8872,cLon=13.1913,week=[],selDay=0,elev=null,past5=0,lastP=0,lastQ=0,lastLbl='',dp=null;
const $=id=>document.getElementById(id);
const T={
  ar:{title:'هيدروليبيا',sub:'HydroLibya',on:'متصل سحابياً',bl:'EN',inst:'📲 تثبيت هيدروليبيا',pr:'انقر على أي نقطة أو سد في ليبيا',an:'جاري تحليل',lr:'الأقاليم والأحواض الليبية',lrn:'الأمطار المتوقعة',lq:'الجريان (Q)',le:'الارتفاع',la:'رطوبة التربة',lw:'توقعات 7 أيام',ls:'التربة (SCS-CN)',lm:'محاكاة (ملم)',ph:'أدخل المطر',loc:'📍 موقعي',shr:'📤 مشاركة',u:'ملم',mu:'م',sim:'(محاكاة)',cch:'(مخزن)',gps:'فعّل GPS في الهاتف.',low:'مستقر: جريان منخفض (آمن)',med:'تنبيه متوسط: تجمع مياه في الأودية',high:'تحذير مرتفع: سيول وجريان كثيف!',prn:'المطر:',pq:'الجريان:',
    regs:[{v:'27.5,17.5,5,74',t:'-- كامل ليبيا --'},{v:'gps',t:'📍 موقعي (GPS)',h:1},{v:'custom',t:'📌 نقطة مخصصة',h:1},{v:'32.8872,13.1913,11,88',t:'طرابلس ووادي المجينين'},{v:'32.1167,20.0667,11,82',t:'بنغازي ووادي القطارة'},{v:'32.7569,22.6367,11,82',t:'درنة والجبل الأخضر'},{v:'32.0667,12.5333,10,82',t:'جبل نفوسة'},{v:'32.3754,15.0925,10,74',t:'مصراتة والوسطى'},{v:'27.0377,14.4283,9,63',t:'سبها وفزان'},{v:'24.9647,10.1728,10,82',t:'غات وأكاكوس'},{v:'24.1989,23.2909,9,63',t:'الكفرة والجنوب الشرقي'}],
    soils:[{v:'88',t:'حضرية (CN=88)'},{v:'82',t:'جبال (CN=82)'},{v:'74',t:'زراعية (CN=74)'},{v:'63',t:'صحراء (CN=63)'}]},
  en:{title:'HydroLibya',sub:'National',on:'Online',bl:'عربي',inst:'📲 Install HydroLibya',pr:'Tap any point or dam in Libya',an:'Analyzing',lr:'Libyan Regions & Basins',lrn:'Forecast Rain',lq:'Runoff (Q)',le:'Elevation',la:'Soil Moisture',lw:'7-Day Forecast',ls:'Soil (SCS-CN)',lm:'Manual (mm)',ph:'Enter mm',loc:'📍 My Location',shr:'📤 Share',u:'mm',mu:'m',sim:'(Sim)',cch:'(Cached)',gps:'Enable phone GPS.',low:'Stable: Low runoff (Safe)',med:'Moderate: Pooling in wadis',high:'High Warning: Flash flood risk!',prn:'Rain:',pq:'Runoff:',
    regs:[{v:'27.5,17.5,5,74',t:'-- Full Libya --'},{v:'gps',t:'📍 My Location',h:1},{v:'custom',t:'📌 Custom Point',h:1},{v:'32.8872,13.1913,11,88',t:'Tripoli & Al-Majinin'},{v:'32.1167,20.0667,11,82',t:'Benghazi & Al-Qattara'},{v:'32.7569,22.6367,11,82',t:'Derna & Jabal Al-Akhdar'},{v:'32.0667,12.5333,10,82',t:'Nafusa Mountains'},{v:'32.3754,15.0925,10,74',t:'Misrata & Central'},{v:'27.0377,14.4283,9,63',t:'Sabha & Fezzan'},{v:'24.9647,10.1728,10,82',t:'Ghat & Acacus'},{v:'24.1989,23.2909,9,63',t:'Kufra & SE Libya'}],
    soils:[{v:'88',t:'Urban (CN=88)'},{v:'82',t:'Rocky (CN=82)'},{v:'74',t:'Plains (CN=74)'},{v:'63',t:'Desert (CN=63)'}]}
};
function applyLang(){
  const t=lang==='ar'?T.ar:T.en;document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';
  document.querySelector('.brand').innerHTML=`${t.title} <span id="subBrand" style="font-size:.7rem;color:#94a3b8">${t.sub}</span>`;
  $('netStatus').innerText=t.on;$('langBtn').innerText=t.bl;$('installBtn').innerText=t.inst;$('lblRegion').innerText=t.lr;$('lblRain').innerText=t.lrn;$('lblRunoff').innerText=t.lq;$('lblElev').innerText=t.le;$('lblAmc').innerText=t.la;$('lblWeek').innerText=t.lw;$('lblSoil').innerText=t.ls;$('lblManual').innerText=t.lm;$('manualRain').placeholder=t.ph;$('btnLocate').innerText=t.loc;$('btnShare').innerText=t.shr;
  const rs=$('regionSelect'),pr=rs.value||'27.5,17.5,5,74';rs.innerHTML=t.regs.map(r=>`<option value="${r.v}" ${r.h?'hidden':''}>${r.t}</option>`).join('');rs.value=pr;
  const ss=$('soilCN'),ps=ss.value||'74';ss.innerHTML=t.soils.map(s=>`<option value="${s.v}">${s.t}</option>`).join('');ss.value=ps;
  $('elevVal').innerText=elev!==null?`${Math.round(elev)} ${t.mu}`:`-- ${t.mu}`;
  const m=parseFloat($('manualRain').value);if(week.length||!isNaN(m)){if(week.length)renderWeek();calc(!isNaN(m));}else{$('rainVal').innerText=`-- ${t.u}`;$('runoffVal').innerText=`-- ${t.u}`;$('riskBanner').innerText=t.pr;}
}
function toggleLang(){lang=lang==='ar'?'en':'ar';applyLang();}
function startMap(){
  if(map||typeof L==='undefined')return;map=L.map('map').setView(L.latLng(27.5,17.5),5);
  L.tileLayer('https://{s}.'+['tile','openstreetmap','org'].join('.')+'/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap'}).addTo(map);
  setTimeout(()=>map.invalidateSize(),300);
  if(window.LIBYA_DAMS)window.LIBYA_DAMS.forEach(d=>L.circleMarker(L.latLng(d.lat,d.lon),{radius:7,color:'#38bdf8',fillColor:'#0284c7',fillOpacity:.9,weight:2}).addTo(map).on('click',()=>{$('regionSelect').value='custom';$('soilCN').value=String(d.cn);map.setView(L.latLng(d.lat,d.lon),11);selectPt(d.lat,d.lon,lang==='ar'?d.ar:d.en);}));
  map.on('click',e=>{$('regionSelect').value='custom';selectPt(e.latlng.lat,e.latlng.lng);});
}
function jumpToRegion(){const v=$('regionSelect').value;if(v==='gps'||v==='custom')return;const p=v.split(','),lat=parseFloat(p.at(0)),lon=parseFloat(p.at(1)),z=parseInt(p.at(2));$('soilCN').value=p.at(3);if(map)map.setView(L.latLng(lat,lon),z);if(z>5)selectPt(lat,lon);}
function selectPt(lat,lon,title=''){cLat=lat;cLon=lon;if(map){if(!marker)marker=L.marker(L.latLng(lat,lon)).addTo(map);else marker.setLatLng(L.latLng(lat,lon));}fetchRain(lat,lon,title);}
async function fetchRain(lat,lon,title=''){
  const t=lang==='ar'?T.ar:T.en;$('riskBanner').innerText=`${t.an} (${lat.toFixed(2)}, ${lon.toFixed(2)})...`;
  try{
    const res=await fetch('https://'+['api','open-meteo','com'].join('.')+'/v1/forecast?latitude='+lat+'&longitude='+lon+'&daily=precipitation_sum&past_days=5&forecast_days=7&timezone=Africa%2FTripoli');
    const d=await res.json();elev=typeof d.elevation==='number'?d.elevation:null;$('elevVal').innerText=elev!==null?`${Math.round(elev)} ${t.mu}`:`-- ${t.mu}`;
    const allP=d.daily.precipitation_sum,allT=d.daily.time;past5=0;for(let i=0;i<5;i++)past5+=(allP.at(i)||0);
    week=[];for(let i=5;i<allT.length;i++)week.push({date:allT.at(i),rain:allP.at(i)||0});selDay=0;$('manualRain').value='';localStorage.setItem('lastWeek',JSON.stringify({week,past5,elev}));renderWeek();calc(false,false,title);
  }catch(e){const sv=JSON.parse(localStorage.getItem('lastWeek')||'null');week=sv&&sv.week?sv.week:[{date:new Date().toISOString().slice(0,10),rain:0}];past5=sv?sv.past5:0;elev=sv?sv.elev:null;$('elevVal').innerText=elev!==null?`${Math.round(elev)} ${t.mu}`:`-- ${t.mu}`;selDay=0;renderWeek();calc(false,true,title);}
}
function effectiveCN(b){if(past5<12){$('amcVal').innerText=`AMC I (${past5.toFixed(0)}mm)`;return Math.round((4.2*b)/(10-0.058*b));}if(past5>35){$('amcVal').innerText=`AMC III (${past5.toFixed(0)}mm)`;return Math.round((23*b)/(10+0.13*b));}$('amcVal').innerText=`AMC II (${past5.toFixed(0)}mm)`;return b;}
function qVal(P,CN){const S=(25400/CN)-254,Ia=0.05*S;return P>Ia?Math.pow(P-Ia,2)/(P-Ia+S):0;}
function renderWeek(){const CN=effectiveCN(+$('soilCN').value),loc=lang==='ar'?'ar-LY':'en-US';$('weekRow').innerHTML=week.map((d,i)=>{const dn=new Date(d.date+'T00:00:00').toLocaleDateString(loc,{weekday:'short'}),q=qVal(d.rain,CN),qc=q>=20?'#fca5a5':(q>=5?'#fcd34d':'#34d399');return `<div class="day ${i===selDay?'act':''}" onclick="pickDay(${i})"><div class="dn">${dn} ${d.date.slice(8)}</div><div class="dr">${d.rain.toFixed(1)}</div><div class="dq" style="color:${qc}">Q:${q.toFixed(1)}</div></div>`;}).join('');}
function pickDay(i){selDay=i;$('manualRain').value='';renderWeek();calc(false);}
function calc(man=false,cch=false,title=''){
  const t=lang==='ar'?T.ar:T.en,m=parseFloat($('manualRain').value),cur=week.at(selDay),P=(man&&!isNaN(m))?m:(cur?cur.rain:0);
  $('rainVal').innerText=`${P.toFixed(1)} ${t.u}${(man&&!isNaN(m))?' '+t.sim:(cch?' '+t.cch:'')}`;
  const effCN=effectiveCN(+$('soilCN').value),Q=qVal(P,effCN);lastP=P;lastQ=Q;$('runoffVal').innerText=`${Q.toFixed(1)} ${t.u}`;if(week.length)renderWeek();
  const b=$('riskBanner');let col='#10b981',lbl=t.low;if(Q>=20){b.style.background='#7f1d1d';b.style.color='#fca5a5';col='#ef4444';lbl=t.high;}else if(Q>=5){b.style.background='#78350f';b.style.color='#fcd34d';col='#f59e0b';lbl=t.med;}else{b.style.background='#064e3b';b.style.color='#34d399';}
  lastLbl=lbl;b.innerText=title?`${title}: ${lbl}`:lbl;
  if(map){if(!marker)marker=L.marker(L.latLng(cLat,cLon)).addTo(map);const r=Math.min(8000,Math.max(800,Q*50));if(!circle)circle=L.circle(L.latLng(cLat,cLon),{color:col,fillColor:col,fillOpacity:.35,radius:r}).addTo(map);else{circle.setLatLng(L.latLng(cLat,cLon));circle.setStyle({color:col,fillColor:col});circle.setRadius(r);}marker.bindPopup(`<div dir="${lang==='ar'?'rtl':'ltr'}" style="text-align:${lang==='ar'?'right':'left'}">${title?'<b>'+title+'</b><br>':''}<b>${t.prn}</b> ${P.toFixed(1)} ${t.u}<br><b>${t.pq}</b> ${Q.toFixed(1)} ${t.u} (CN=${effCN})<br><b style="color:${col}">${lbl}</b></div>`).openPopup();}
}
function shareAlert(){const msg=lang==='ar'?`⚠️ تنبيه هيدرولوجي - هيدروليبيا (HydroLibya)\n📍 ${cLat.toFixed(4)}, ${cLon.toFixed(4)}\n🌧️ المطر: ${lastP.toFixed(1)} ملم\n🌊 الجريان: ${lastQ.toFixed(1)} ملم\n📊 ${lastLbl}`:`⚠️ HydroLibya Alert\n📍 ${cLat.toFixed(4)}, ${cLon.toFixed(4)}\n🌧️ Rain: ${lastP.toFixed(1)} mm\n🌊 Runoff: ${lastQ.toFixed(1)} mm\n📊 ${lastLbl}`;if(navigator.share)navigator.share({title:'هيدروليبيا | HydroLibya',text:msg}).catch(()=>{});else{navigator.clipboard?.writeText(msg);alert(msg);}}
function locateUser(){if('geolocation' in navigator)navigator.geolocation.getCurrentPosition(p=>{$('regionSelect').value='gps';if(map)map.setView(L.latLng(p.coords.latitude,p.coords.longitude),12);selectPt(p.coords.latitude,p.coords.longitude);},()=>alert((lang==='ar'?T.ar:T.en).gps));}
applyLang();const mapTimer=setInterval(()=>{if(typeof L!=='undefined'){startMap();clearInterval(mapTimer);}},150);
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();dp=e;$('installBtn').style.display='block';});
$('installBtn').addEventListener('click',async()=>{if(dp){dp.prompt();await dp.userChoice;dp=null;$('installBtn').style.display='none';}});
