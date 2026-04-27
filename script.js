// ===== DATA =====
let bookings      = JSON.parse(localStorage.getItem('tb_bookings') || '[]');
let marketplace   = JSON.parse(localStorage.getItem('tb_market')   || 'null') || defaultMarket();
let reviews       = JSON.parse(localStorage.getItem('tb_reviews')  || 'null') || defaultReviews();
let notifications = JSON.parse(localStorage.getItem('tb_notifs')   || 'null') || defaultNotifs();
let mandiPrices   = mandiData();
let selectedSvc   = null;
let currentLang   = 'en';
let isRecording   = false;
let recognition   = null;
let trackInterval = null;
let tractorPos    = { x:28, y:38 };
let trackerEta    = 12;
let currentRating = 0;
let modalRating   = 0;
let currentCat    = 'all';
let weatherLoaded = false;

// ===== INIT =====
window.addEventListener('DOMContentLoaded', () => {
  const d = document.getElementById('bk-date');
  if(d){ const t=new Date(); t.setDate(t.getDate()+1); d.valueAsDate=t; }
  document.getElementById('loan-rate').value = '7';
  renderBookings(); renderMarket(); renderMandi();
  renderSchemes(); renderNotifs(); renderReviews(); updateNotifBadge();
});

// ===== NAV =====
document.getElementById('hamburger').onclick = () => {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('overlay').classList.add('show');
};
function closeSidebar(){
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('overlay').classList.remove('show');
}
function scrollToDash(){ document.getElementById('dashboard').scrollIntoView({behavior:'smooth'}); }

function showPanel(id){
  document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.dmenu-btn').forEach(b=>b.classList.remove('active'));
  const panel=document.getElementById('panel-'+id);
  const btn  =document.getElementById('db-'+id);
  if(panel) panel.classList.add('active');
  if(btn)   btn.classList.add('active');
  if(id==='weather'&&!weatherLoaded) loadWeather();
  if(id==='mandi')   renderMandi();
  if(id==='market')  renderMarket();
  if(id==='schemes') renderSchemes();
  if(id==='notifs')  renderNotifs();
  if(id==='ratings') renderReviews();
  if(id==='mybookings') renderBookings();
  scrollToDash();
}

// ===== TOAST =====
function showToast(msg, type='success'){
  const c=document.getElementById('toast-container');
  const t=document.createElement('div');
  const icon=type==='success'?'✅':type==='warning'?'⚠️':'❌';
  t.className=`toast ${type==='warning'?'warning':type==='error'?'error':''}`;
  t.innerHTML=`${icon} ${msg}`;
  c.appendChild(t);
  setTimeout(()=>{t.style.opacity='0';t.style.transition='.4s';},3000);
  setTimeout(()=>t.remove(),3500);
}

// ===== BOOKING =====
function selectService(el,name,icon,rate){
  document.querySelectorAll('.svc-card').forEach(c=>c.classList.remove('selected'));
  el.classList.add('selected');
  selectedSvc={name,icon,rate};
  updateCost();
}
function updateCost(){
  if(!selectedSvc) return;
  const num=parseFloat(document.getElementById('bk-qty').value)||1;
  document.getElementById('bk-cost').value='₹'+(Math.round(selectedSvc.rate*num)).toLocaleString('en-IN');
}
function submitBooking(){
  const name =document.getElementById('bk-name').value.trim();
  const phone=document.getElementById('bk-phone').value.trim();
  const loc  =document.getElementById('bk-loc').value.trim();
  const date =document.getElementById('bk-date').value;
  if(!name)              return showToast('Enter your name','error');
  if(phone.length!==10)  return showToast('Enter valid 10-digit phone','error');
  if(!loc)               return showToast('Enter your location','error');
  if(!date)              return showToast('Select a date','error');
  if(!selectedSvc)       return showToast('Select a service first','error');
  const bk={id:Date.now(),svc:selectedSvc.name,icon:selectedSvc.icon,rate:selectedSvc.rate,
    name,phone,loc,date,qty:document.getElementById('bk-qty').value,
    cost:document.getElementById('bk-cost').value||'₹'+selectedSvc.rate,
    notes:document.getElementById('bk-notes').value,status:'pending'};
  bookings.unshift(bk);
  localStorage.setItem('tb_bookings',JSON.stringify(bookings));
  addNotif(selectedSvc.icon,selectedSvc.name+' Booked!','Booking for '+loc+' on '+date+' confirmed.','green');
  showToast('🎉 '+selectedSvc.icon+' '+selectedSvc.name+' booked for '+date+'!');
  ['bk-name','bk-phone','bk-loc','bk-qty','bk-cost','bk-notes'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('bk-date').valueAsDate=new Date(Date.now()+86400000);
  document.querySelectorAll('.svc-card').forEach(c=>c.classList.remove('selected'));
  selectedSvc=null;
  const cnt=document.getElementById('total-bk-count');
  if(cnt) cnt.textContent=bookings.length+3;
  setTimeout(()=>showPanel('mybookings'),800);
}

// ===== RENDER BOOKINGS =====
function renderBookings(){
  const list=document.getElementById('bookings-list');
  const html=bookings.map(b=>`
    <div class="booking-card" id="bk-${b.id}">
      <div class="bk-icon">${b.icon}</div>
      <div class="bk-info"><h4>${b.svc} – ${b.loc}</h4><p>📅 ${b.date} · 💰 ${b.cost} · 👤 ${b.name}</p></div>
      <span class="status-badge status-pending">Pending</span>
      <button class="btn btn-red btn-sm" onclick="cancelBk(${b.id})">Cancel</button>
    </div>`).join('');
  list.innerHTML=html+`
    <div class="booking-card">
      <div class="bk-icon">🚜</div>
      <div class="bk-info"><h4>Tractor – Madurai</h4><p>📅 Tomorrow · 💰 ₹2,000 · ⏱ 4 hrs</p></div>
      <span class="status-badge status-active">Active</span>
      <button class="track-btn" onclick="showPanel('tracking')">📍 Track</button>
    </div>
    <div class="booking-card">
      <div class="bk-icon">🌾</div>
      <div class="bk-info"><h4>Harvester – Thanjavur</h4><p>📅 10 Apr · 💰 ₹4,800</p></div>
      <span class="status-badge status-completed">Completed</span>
      <button class="track-btn" onclick="openRatingModal()">⭐ Rate</button>
    </div>`;
}
function cancelBk(id){
  bookings=bookings.filter(b=>b.id!==id);
  localStorage.setItem('tb_bookings',JSON.stringify(bookings));
  const el=document.getElementById('bk-'+id);
  if(el) el.remove();
  showToast('Booking cancelled','warning');
}

// ===== LIVE TRACKING =====
function simulateTracking(){
  if(trackInterval) return;
  showToast('🚜 Tractor is moving to your farm!');
  trackerEta=12; tractorPos={x:28,y:38};
  trackInterval=setInterval(()=>{
    tractorPos.x=Math.min(tractorPos.x+1.8,66);
    tractorPos.y=Math.min(tractorPos.y+1.2,56);
    trackerEta=Math.max(0,trackerEta-1);
    const m=document.getElementById('tractor-marker');
    const p=document.getElementById('map-pulse');
    if(m){m.style.left=tractorPos.x+'%';m.style.top=tractorPos.y+'%';}
    if(p){p.style.left=tractorPos.x+'%';p.style.top=tractorPos.y+'%';}
    const eta=document.getElementById('eta-display');
    if(eta) eta.textContent=trackerEta===0?'🎉 Arrived!':trackerEta+' min';
    if(trackerEta===0){clearInterval(trackInterval);trackInterval=null;showToast('🚜 Tractor has arrived!');}
  },1200);
}
function stopTracking(){
  if(trackInterval){clearInterval(trackInterval);trackInterval=null;}
  tractorPos={x:28,y:38};
  const m=document.getElementById('tractor-marker');
  const p=document.getElementById('map-pulse');
  if(m){m.style.left='28%';m.style.top='38%';}
  if(p){p.style.left='28%';p.style.top='38%';}
  const eta=document.getElementById('eta-display');
  if(eta) eta.textContent='12 min';
  showToast('Tracking stopped','warning');
}
function callDriver(){ showToast('📞 Calling Suresh Kumar – +91 98765 XXXXX…'); }

// ===== WEATHER =====
function loadWeather(){
  weatherLoaded=true;
  const days=[
    {day:'Today',icon:'☀️',temp:'32°C',desc:'Clear',hum:42,wind:16,rain:5},
    {day:'Tue',  icon:'⛅',temp:'29°C',desc:'Partly Cloudy',hum:55,wind:20,rain:22},
    {day:'Wed',  icon:'🌧',temp:'25°C',desc:'Rainy',hum:80,wind:28,rain:78},
    {day:'Thu',  icon:'⛈',temp:'23°C',desc:'Thunderstorm',hum:90,wind:38,rain:92},
    {day:'Fri',  icon:'⛅',temp:'27°C',desc:'Cloudy',hum:65,wind:22,rain:32},
    {day:'Sat',  icon:'🌤',temp:'30°C',desc:'Mostly Sunny',hum:48,wind:15,rain:10},
    {day:'Sun',  icon:'☀️',temp:'33°C',desc:'Sunny',hum:40,wind:12,rain:3}
  ];
  document.getElementById('weather-loading').style.display='block';
  document.getElementById('weather-content').style.display='none';
  setTimeout(()=>{
    document.getElementById('weather-loading').style.display='none';
    document.getElementById('weather-content').style.display='block';
    const d=days[0];
    document.getElementById('w-icon').textContent=d.icon;
    document.getElementById('w-temp').textContent=d.temp;
    document.getElementById('w-desc').textContent=d.desc;
    document.getElementById('w-hum').textContent='💧 '+d.hum+'%';
    document.getElementById('w-wind').textContent='💨 '+d.wind+' km/h';
    document.getElementById('w-rain').textContent='🌧 '+d.rain+'%';
    document.getElementById('w-tip').textContent=d.rain>65?'⚠️ Heavy rain! Avoid spraying.'
      :d.rain>35?'🌤 Moderate rain chance. Be prepared.'
      :'✅ Great day for sowing and field work!';
    document.getElementById('forecast-grid').innerHTML=days.map(w=>`
      <div class="forecast-card">
        <div class="fc-day">${w.day}</div>
        <div class="fc-icon">${w.icon}</div>
        <div class="fc-temp">${w.temp}</div>
        <div class="fc-desc">${w.desc}</div>
      </div>`).join('');
    const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const rains=[18,22,38,62,88,96,100,91,72,48,30,20];
    document.getElementById('rain-chart').innerHTML=months.map((m,i)=>`
      <div class="bc-wrap">
        <div class="bc-bar ${rains[i]>70?'amber':'blue'}" style="height:${rains[i]}%;"></div>
        <span class="bc-label">${m}</span>
      </div>`).join('');
  },1400);
}

// ===== CROP ADVISOR =====
const cropDB={
  'Tamil Nadu':{
    'Kharif (Jun-Nov)':{crops:['Paddy','Groundnut','Cotton','Maize'],fertilizer:'Apply NPK 17:17:17 as basal dose. Top dress urea at tillering.',pest:'Watch for rice blast. Apply Tricyclazole 0.6g/L. Use light traps.',irrigation:'Maintain 5cm water in paddy. Drain 7 days before harvest.',profit:'₹18,000–₹24,000/acre'},
    'Rabi (Nov-Apr)':{crops:['Groundnut','Chickpea','Sunflower','Vegetables'],fertilizer:'Phosphorus-rich fertilizer for legumes. Gypsum 100kg/acre for groundnut.',pest:'Aphids in groundnut — neem oil 5ml/L. Monitor weekly.',irrigation:'5–6 irrigations. Drip saves 40% water.',profit:'₹25,000–₹32,000/acre'},
    'Zaid (Mar-Jun)':{crops:['Watermelon','Cucumber','Bitter Gourd','Sesame'],fertilizer:'High K2O for fruit quality. 19:19:19 foliar at flowering.',pest:'Fruit fly — protein bait traps. Yellow sticky traps for aphids.',irrigation:'Mulching saves 35% moisture. Drip at 30L/plant/day.',profit:'₹35,000–₹48,000/acre'}
  },
  'Punjab':{
    'Kharif (Jun-Nov)':{crops:['Paddy','Maize','Cotton','Sugarcane'],fertilizer:'NPK 120:60:40 kg/ha for paddy. Split N in 3 doses.',pest:'Yellow stem borer — cartap hydrochloride. BPH — buprofezin.',irrigation:'AWD method saves 30% water. 1200mm seasonal.',profit:'₹30,000–₹40,000/acre'},
    'Rabi (Nov-Apr)':{crops:['Wheat','Mustard','Chickpea','Barley'],fertilizer:'120N+60P kg/ha for wheat. Zinc sulphate 25kg/ha.',pest:'Yellow rust — Propiconazole 0.1%. Aphids — dimethoate.',irrigation:'4–6 irrigations at CRI, tillering, jointing, flowering.',profit:'₹28,000–₹36,000/acre'}
  }
};
function getCropAdvice(){
  const state=document.getElementById('crop-state').value;
  const season=document.getElementById('crop-season').value;
  const soil=document.getElementById('crop-soil').value;
  const acres=parseFloat(document.getElementById('crop-acres').value);
  if(!state) return showToast('Select a State','error');
  if(!season) return showToast('Select a Season','error');
  if(!soil) return showToast('Select Soil Type','error');
  if(!acres||acres<=0) return showToast('Enter land size','error');
  const data=(cropDB[state]&&cropDB[state][season])||{
    crops:['Paddy','Maize','Pulses','Vegetables'],
    fertilizer:'Balanced NPK. Organic compost 2 tonnes/acre.',
    pest:'Weekly monitoring. IPM approach.',
    irrigation:'Drip or sprinkler irrigation recommended.',
    profit:'₹15,000–₹25,000/acre'
  };
  const res=document.getElementById('crop-result');
  res.style.display='block';
  res.innerHTML=`
    <div class="crop-result-box">
      <h4 style="color:var(--green);margin-bottom:1rem;">🤖 AI Advice – ${state} · ${season}</h4>
      <strong style="color:#fff;">✅ Best Crops:</strong>
      <div style="margin:.5rem 0 1rem;">${data.crops.map(c=>`<span class="crop-tag">${c}</span>`).join('')}</div>
      <div class="advice-card"><h5>🧴 Fertilizer Plan</h5><p>${data.fertilizer}</p></div>
      <div class="advice-card"><h5>🐛 Pest Management</h5><p>${data.pest}</p></div>
      <div class="advice-card"><h5>💧 Irrigation Guide</h5><p>${data.irrigation}</p></div>
      <div class="advice-card">
        <h5>💰 Profit Estimate – ${acres} Acres</h5>
        <p>${data.profit}</p>
        <p style="color:var(--amber);font-size:1.1rem;font-weight:700;margin-top:.5rem;">
          ₹${(acres*18000).toLocaleString('en-IN')} – ₹${(acres*28000).toLocaleString('en-IN')} expected
        </p>
      </div>
    </div>`;
  showToast('✅ AI advice generated for '+acres+' acres in '+state);
}

// ===== MARKETPLACE =====
function defaultMarket(){
  return [
    {id:1,name:'Hybrid Rice Seeds (BPT 5204)',cat:'seeds',price:850,desc:'High yield, 25kg bag',seller:'Raman Seeds',loc:'Thanjavur',emoji:'🌱'},
    {id:2,name:'Manual Paddy Cutter',cat:'tools',price:1200,desc:'Stainless blade, ergonomic',seller:'Agro Tools',loc:'Madurai',emoji:'🔧'},
    {id:3,name:'Battery Sprayer 16L',cat:'equipment',price:3500,desc:'12V rechargeable',seller:'Farm Equip Co.',loc:'Chennai',emoji:'⚙️'},
    {id:4,name:'DAP Fertilizer 50kg',cat:'fertilizer',price:1350,desc:'Govt approved',seller:'Fertilizer Hub',loc:'Salem',emoji:'🧴'},
    {id:5,name:'Fresh Tomatoes 10kg',cat:'produce',price:250,desc:'A-grade farm fresh',seller:'Murugan Farm',loc:'Coimbatore',emoji:'🍅'},
    {id:6,name:'Cotton Seeds Bollgard II',cat:'seeds',price:1100,desc:'450g high yield hybrid',seller:'Mahyco Seeds',loc:'Nagpur',emoji:'🌱'},
    {id:7,name:'Rotavator 5ft 35-50HP',cat:'equipment',price:28000,desc:'Medium tractor attachment',seller:'Shaktiman',loc:'Pune',emoji:'⚙️'},
    {id:8,name:'Neem Organic 10kg',cat:'fertilizer',price:480,desc:'100% organic NPOP certified',seller:'Bio Farm',loc:'Bangalore',emoji:'🧴'},
    {id:9,name:'Fresh Onions 50kg',cat:'produce',price:900,desc:'Grade A dry stored',seller:'Kisan Bazaar',loc:'Nashik',emoji:'🧅'},
    {id:10,name:'Wheel Hoe Weeder',cat:'tools',price:750,desc:'Adjustable heavy duty',seller:'Farm Tools',loc:'Ludhiana',emoji:'🔧'}
  ];
}
function renderMarket(){
  const grid=document.getElementById('market-grid');
  const search=(document.getElementById('mkt-search')?.value||'').toLowerCase();
  const filtered=marketplace.filter(i=>(currentCat==='all'||i.cat===currentCat)&&(!search||i.name.toLowerCase().includes(search)));
  if(!filtered.length){grid.innerHTML='<p class="muted" style="padding:2rem;">No items found.</p>';return;}
  grid.innerHTML=filtered.map(i=>`
    <div class="market-card">
      <div class="market-card-img">${i.emoji}</div>
      <div class="market-card-body">
        <h4>${i.name}</h4>
        <div class="market-price">₹${i.price.toLocaleString('en-IN')}</div>
        <div class="market-meta">👤 ${i.seller} · 📍 ${i.loc}</div>
        <div class="market-desc">${i.desc}</div>
        <div class="market-actions">
          <button class="btn btn-green" onclick="showToast('🛒 Order placed for ${i.name}!')">🛒 Buy</button>
          <button class="btn btn-outline" onclick="showToast('📞 Contacting ${i.seller}...')">📞 Call</button>
        </div>
      </div>
    </div>`).join('');
}
function setCat(btn,cat){
  document.querySelectorAll('.filter-tab').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active'); currentCat=cat; renderMarket();
}
function filterMarket(){ renderMarket(); }
function openAddListing(){ document.getElementById('listing-modal').classList.add('open'); }
function addListing(){
  const name=document.getElementById('lst-name').value.trim();
  const cat=document.getElementById('lst-cat').value;
  const price=parseInt(document.getElementById('lst-price').value)||0;
  const desc=document.getElementById('lst-desc').value.trim();
  const em={seeds:'🌱',tools:'🔧',equipment:'⚙️',fertilizer:'🧴',produce:'🍅'};
  if(!name||!price) return showToast('Fill all fields','error');
  marketplace.unshift({id:Date.now(),name,cat,price,desc:desc||'Good quality',seller:'You',loc:'Your Village',emoji:em[cat]||'📦'});
  localStorage.setItem('tb_market',JSON.stringify(marketplace));
  closeModal('listing-modal');
  ['lst-name','lst-price','lst-desc'].forEach(id=>document.getElementById(id).value='');
  renderMarket(); showToast('✅ Item listed in marketplace!');
}

// ===== MANDI =====
function mandiData(){
  return [
    {crop:'Paddy (Common)',mandi:'Thanjavur',state:'Tamil Nadu',price:2183,change:+45},
    {crop:'Wheat',mandi:'Ludhiana',state:'Punjab',price:2275,change:-12},
    {crop:'Maize',mandi:'Gulbarga',state:'Karnataka',price:1850,change:+23},
    {crop:'Cotton',mandi:'Akola',state:'Maharashtra',price:7200,change:+150},
    {crop:'Soybean',mandi:'Indore',state:'Maharashtra',price:4580,change:-85},
    {crop:'Onion',mandi:'Lasalgaon',state:'Maharashtra',price:1650,change:+200},
    {crop:'Potato',mandi:'Agra',state:'Uttar Pradesh',price:1100,change:-35},
    {crop:'Sugarcane',mandi:'Muzaffarnagar',state:'Uttar Pradesh',price:315,change:+5},
    {crop:'Tomato',mandi:'Kolar',state:'Karnataka',price:2400,change:+400},
    {crop:'Rice (Basmati)',mandi:'Karnal',state:'Haryana',price:4800,change:+120},
    {crop:'Groundnut',mandi:'Rajkot',state:'Gujarat',price:6500,change:+80},
    {crop:'Chilli (Dry)',mandi:'Guntur',state:'Andhra Pradesh',price:18000,change:+500}
  ];
}
function renderMandi(){
  const search=(document.getElementById('mandi-search')?.value||'').toLowerCase();
  const state=document.getElementById('mandi-state')?.value||'All States';
  const filtered=mandiPrices.filter(r=>(!search||r.crop.toLowerCase().includes(search))&&(state==='All States'||r.state===state));
  document.getElementById('mandi-body').innerHTML=filtered.map(r=>`
    <tr>
      <td><strong>${r.crop}</strong></td>
      <td>${r.mandi}</td>
      <td>${r.state}</td>
      <td><strong style="color:var(--amber);">₹${r.price.toLocaleString('en-IN')}</strong></td>
      <td class="${r.change>=0?'price-up':'price-down'}">${r.change>=0?'▲':'▼'} ${Math.abs(r.change)}</td>
    </tr>`).join('');
  const vals=[2050,2080,2120,2155,2183,2240];
  const months=['Nov','Dec','Jan','Feb','Mar','Apr'];
  document.getElementById('mandi-chart').innerHTML=months.map((m,i)=>`
    <div class="bc-wrap">
      <div class="bc-bar green" style="height:${((vals[i]-2000)/2.5)}%;"></div>
      <span class="bc-label">${m}</span>
    </div>`).join('');
}
function filterMandi(){ renderMandi(); }
function refreshMandi(){
  mandiPrices=mandiPrices.map(r=>({...r,price:r.price+Math.floor(Math.random()*60-30),change:Math.floor(Math.random()*150-75)}));
  renderMandi(); showToast('✅ Prices refreshed');
}

// ===== SCHEMES =====
const schemesData=[
  {name:'PM Kisan Samman Nidhi',desc:'₹6,000/year direct benefit in 3 instalments of ₹2,000 each.',amount:'₹6,000/year',tags:['All Farmers','Direct Benefit']},
  {name:'PM Fasal Bima Yojana',desc:'Crop insurance at just 2% premium. Covers natural calamities.',amount:'Up to ₹2 Lakh',tags:['Insurance','Low Premium']},
  {name:'Kisan Credit Card',desc:'Short-term crop credit at 4% interest for cultivation expenses.',amount:'Up to ₹3 Lakh',tags:['Credit','4% Interest']},
  {name:'PM Krishi Sinchai Yojana',desc:'Drip & sprinkler irrigation. 90% subsidy for small farmers.',amount:'90% Subsidy',tags:['Irrigation','Water Saving']},
  {name:'NABARD Farm Loan',desc:'Long-term development loans via cooperative banks at 6.5%.',amount:'Up to ₹20 Lakh',tags:['Long Term','6.5%']},
  {name:'Soil Health Card',desc:'Free soil testing every 2 years with nutrient recommendations.',amount:'Free',tags:['Soil Testing','Free']},
  {name:'e-NAM Platform',desc:'Sell crops directly to buyers across India. No middlemen.',amount:'Free Registration',tags:['Market Access','Digital']},
  {name:'PM Kisan Mandhan Yojana',desc:'Get ₹3,000/month pension after 60. Contribute ₹55–₹200/month.',amount:'₹3,000/month',tags:['Pension','Retirement']}
];
function renderSchemes(filter=''){
  const list=document.getElementById('schemes-list');
  const filtered=schemesData.filter(s=>!filter||s.name.toLowerCase().includes(filter.toLowerCase())||s.desc.toLowerCase().includes(filter.toLowerCase()));
  list.innerHTML=filtered.map(s=>`
    <div class="scheme-card">
      <div class="scheme-header"><h4>${s.name}</h4><span class="scheme-amount">${s.amount}</span></div>
      <p>${s.desc}</p>
      <div>${s.tags.map(t=>`<span class="scheme-tag">${t}</span>`).join('')}</div>
      <div class="scheme-actions">
        <button class="btn btn-green btn-sm" onclick="showToast('✅ Application started for ${s.name}. Check mobile for OTP.')">Apply Now</button>
        <button class="btn btn-outline btn-sm" onclick="showToast('🔍 Checking eligibility...')">Check Eligibility</button>
      </div>
    </div>`).join('');
}
function filterSchemes(val){ renderSchemes(val); }

// ===== LOAN CALCULATOR =====
function onLoanTypeChange(){
  document.getElementById('loan-rate').value=document.getElementById('loan-type').value;
  calcLoan();
}
function calcLoan(){
  const amt=parseFloat(document.getElementById('loan-amt').value)||0;
  const rate=parseFloat(document.getElementById('loan-rate').value)||7;
  const months=parseInt(document.getElementById('loan-months').value)||0;
  if(amt<=0||months<=0){document.getElementById('loan-result').style.display='none';return;}
  const r=rate/(12*100);
  const emi=r===0?Math.round(amt/months):Math.round(amt*r*Math.pow(1+r,months)/(Math.pow(1+r,months)-1));
  const total=emi*months; const interest=total-amt;
  const subsidy=rate<=4?Math.round(interest*0.3):0;
  document.getElementById('l-emi').textContent='₹'+emi.toLocaleString('en-IN');
  document.getElementById('l-int').textContent='₹'+Math.round(interest).toLocaleString('en-IN');
  document.getElementById('l-total').textContent='₹'+Math.round(total).toLocaleString('en-IN');
  document.getElementById('l-sub').textContent='₹'+subsidy.toLocaleString('en-IN');
  document.getElementById('loan-result').style.display='block';
  document.getElementById('loan-chart-wrap').style.display='block';
  const n=Math.min(12,months);
  document.getElementById('loan-chart').innerHTML=Array.from({length:n},(_,i)=>`
    <div class="bc-wrap">
      <div class="bc-bar green" style="height:${65+i*2.5}%;"></div>
      <span class="bc-label">M${i+1}</span>
    </div>`).join('');
}

// ===== RATINGS =====
function defaultReviews(){
  return [
    {name:'Murugan S.',rating:5,text:'Excellent! Tractor arrived on time. Very professional.',date:'2 days ago'},
    {name:'Priya Devi',rating:4,text:'Good service. Harvester worked perfectly.',date:'1 week ago'},
    {name:'Ravi Kumar',rating:5,text:'Booked labour in 5 minutes. Payment smooth.',date:'2 weeks ago'},
    {name:'Selvi Amma',rating:4,text:'Water tanker on time. Fair price. Recommended!',date:'3 weeks ago'}
  ];
}
function setRating(n){
  currentRating=n;
  document.querySelectorAll('#stars-input .star-btn').forEach((s,i)=>s.classList.toggle('lit',i<n));
}
function submitReview(){
  if(!currentRating) return showToast('Select a star rating','warning');
  const text=document.getElementById('review-text').value.trim()||'Great service!';
  reviews.unshift({name:'You',rating:currentRating,text,date:'Just now'});
  localStorage.setItem('tb_reviews',JSON.stringify(reviews));
  renderReviews();
  showToast('⭐ Review submitted!');
  document.getElementById('review-text').value='';
  currentRating=0;
  document.querySelectorAll('#stars-input .star-btn').forEach(s=>s.classList.remove('lit'));
}
function renderReviews(){
  document.getElementById('reviews-list').innerHTML=reviews.map(r=>`
    <div class="review-card">
      <div class="review-header">
        <div class="review-avatar">${r.name[0]}</div>
        <div><div class="review-name">${r.name}</div><div class="review-date">${r.date}</div></div>
        <div class="review-stars">${'★'.repeat(r.rating)}${'☆'.repeat(5-r.rating)}</div>
      </div>
      <div class="review-text">${r.text}</div>
    </div>`).join('');
}
function openRatingModal(){ document.getElementById('rating-modal').classList.add('open'); }
function setModalRating(n){
  modalRating=n;
  document.querySelectorAll('#modal-stars .star-btn').forEach((s,i)=>s.classList.toggle('lit',i<n));
}
function submitModalRating(){
  if(!modalRating) return showToast('Select a rating','warning');
  showToast('⭐ '+modalRating+' star rating submitted!');
  closeModal('rating-modal'); modalRating=0;
}

// ===== NOTIFICATIONS =====
function defaultNotifs(){
  return [
    {type:'green',icon:'🚜',title:'Tractor Confirmed!',msg:'Your booking for tomorrow is confirmed. ETA: 8 AM',time:'2 min ago',read:false},
    {type:'amber',icon:'🌾',title:'Peak Season Alert!',msg:'Paddy harvesting starts in 2 weeks. Book early!',time:'1 hr ago',read:false},
    {type:'blue', icon:'🌧',title:'Rain Alert Weekend',msg:'Heavy rain expected. Plan field operations.',time:'3 hrs ago',read:false},
    {type:'green',icon:'⭐',title:'Payment Received',msg:'₹3,500 for Harvester service. Rating: 4.8★',time:'Yesterday',read:true},
    {type:'amber',icon:'🏛',title:'New Scheme!',msg:'PM Kisan installment ₹2,000 released.',time:'2 days ago',read:true}
  ];
}
function addNotif(icon,title,msg,type='green'){
  notifications.unshift({type,icon,title,msg,time:'Just now',read:false});
  localStorage.setItem('tb_notifs',JSON.stringify(notifications));
  updateNotifBadge();
}
function renderNotifs(){
  document.getElementById('notifs-list').innerHTML=notifications.map(n=>`
    <div class="notif-card ${n.read?'':'unread'} ${n.type}-notif">
      <div class="notif-icon">${n.icon}</div>
      <div class="notif-body"><h5>${n.title}</h5><p>${n.msg}</p></div>
      <div class="notif-time">${n.time}</div>
    </div>`).join('');
}
function markAllRead(){
  notifications=notifications.map(n=>({...n,read:true}));
  localStorage.setItem('tb_notifs',JSON.stringify(notifications));
  renderNotifs();
  document.getElementById('notif-badge').style.display='none';
  showToast('All notifications read');
}
function updateNotifBadge(){
  const unread=notifications.filter(n=>!n.read).length;
  const badge=document.getElementById('notif-badge');
  if(badge){badge.textContent=unread;badge.style.display=unread?'inline':'none';}
}

// ===== PROFILE =====
function saveProfile(){
  const name=document.getElementById('pf-name').value.trim();
  if(!name) return showToast('Enter your name','error');
  document.getElementById('profile-name-display').textContent=name;
  document.getElementById('profile-avatar').textContent=name[0].toUpperCase();
  showToast('✅ Profile saved!');
}

// ===== VOICE =====
function setLang(lang){
  currentLang=lang;
  document.querySelectorAll('.lang-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById('lb-'+lang).classList.add('active');
}
function toggleVoice(){ isRecording?stopRecording():startRecording(); }
function startRecording(){
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){simulateVoice();return;}
  recognition=new SR();
  recognition.lang=currentLang==='ta'?'ta-IN':currentLang==='hi'?'hi-IN':'en-IN';
  recognition.continuous=false; recognition.interimResults=true;
  recognition.onstart=()=>{isRecording=true;document.getElementById('micBtn').classList.add('active');document.getElementById('voice-status').textContent='🔴 Listening...';};
  recognition.onresult=e=>{
    const t=Array.from(e.results).map(r=>r[0].transcript).join('');
    document.getElementById('voice-transcript').textContent=t;
    if(e.results[0].isFinal) processVoice(t);
  };
  recognition.onerror=()=>simulateVoice();
  recognition.onend=()=>stopRecording();
  recognition.start();
}
function stopRecording(){
  isRecording=false;
  document.getElementById('micBtn').classList.remove('active');
  document.getElementById('voice-status').textContent='Click the mic and speak';
  if(recognition) try{recognition.stop();}catch(e){}
}
function simulateVoice(){
  const demos={en:'I need a tractor tomorrow for 4 hours in Madurai',ta:'Enakku nalaiku tractor venum nalu mani neram',hi:'Mujhe kal tractor chahiye 4 ghante ke liye'};
  const demo=demos[currentLang];
  isRecording=true;
  document.getElementById('micBtn').classList.add('active');
  document.getElementById('voice-status').textContent='🔴 Demo Mode – Simulating...';
  let i=0,txt='';
  const iv=setInterval(()=>{
    txt+=demo[i++];
    document.getElementById('voice-transcript').textContent=txt;
    if(i>=demo.length){clearInterval(iv);stopRecording();processVoice(demo);}
  },55);
}
function processVoice(text){
  const lower=text.toLowerCase();
  let svc='Tractor',icon='🚜',hours='4 hours';
  if(lower.includes('harvester')||lower.includes('arundal')){svc='Harvester';icon='🌾';}
  else if(lower.includes('water')||lower.includes('tanker')){svc='Water Tanker';icon='💧';}
  else if(lower.includes('labour')||lower.includes('worker')){svc='Labour';icon='👷';}
  else if(lower.includes('drone')){svc='Sprayer Drone';icon='🚁';}
  const hm=lower.match(/(\d+)\s*(hour|hr|ghante|mani)/);
  if(hm) hours=hm[1]+' hours';
  document.getElementById('voice-booking-text').textContent=`${icon} ${svc} · Tomorrow · ${hours}`;
  document.getElementById('voice-result').style.display='block';
}
function confirmVoiceBooking(){
  showToast('✅ Voice booking confirmed! SMS sent.');
  document.getElementById('voice-result').style.display='none';
  document.getElementById('voice-transcript').textContent='Your speech will appear here...';
}

// ===== MODALS =====
function closeModal(id){ document.getElementById(id).classList.remove('open'); }
document.querySelectorAll('.modal-overlay').forEach(mo=>{
  mo.addEventListener('click',e=>{if(e.target===mo) mo.classList.remove('open');});
});

// ===== NAVBAR SCROLL =====
window.addEventListener('scroll',()=>{
  document.getElementById('navbar').style.background=window.scrollY>60?'rgba(13,17,23,0.98)':'rgba(13,17,23,0.9)';
});