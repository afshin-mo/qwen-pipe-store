window.TY={};
(()=>{const U={};
U.$=(s,r)=>(r||document).querySelector(s);
U.$$=(s,r)=>[].slice.call((r||document).querySelectorAll(s));
U.esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const N=new Intl.NumberFormat('fa-IR'),N1=new Intl.NumberFormat('fa-IR',{maximumFractionDigits:1});
U.num=n=>N.format(n==null?0:n);U.num1=n=>N1.format(n==null?0:n);U.fmt=n=>N.format(Math.round(n||0));
U.money=n=>U.fmt(n)+' تومان';U.pct=n=>U.num(Math.round(n||0))+'٪';
U.compact=n=>{const a=Math.abs(n);return a>=1e9?N1.format(n/1e9)+' میلیارد':a>=1e6?N1.format(n/1e6)+' میلیون':a>=1e3?N1.format(n/1e3)+' هزار':U.fmt(n)};
const F='۰۱۲۳۴۵۶۷۸۹',AR='٠١٢٣٤٥٦٧٨٩';
U.toEn=s=>String(s==null?'':s).replace(/[۰-۹]/g,d=>F.indexOf(d)).replace(/[٠-٩]/g,d=>AR.indexOf(d));
U.pi=s=>{const t=U.toEn(s).replace(/[^\d-]/g,'');return t?(parseInt(t,10)||0):0};
U.pf=s=>{const t=U.toEn(s).replace(/٫/g,'.').replace(/[^\d.\-]/g,'');const v=parseFloat(t);return isFinite(v)?v:0};
/* نرمال‌سازی برای جستجو: ارقام فارسی/عربی → لاتین، ي/ك عربی → ی/ک، حذف اعراب، نیم‌فاصله → فاصله */
U.norm=s=>String(s==null?'':s).replace(/[۰-۹٠-٩]/g,c=>{const i='۰۱۲۳۴۵۶۷۸۹'.indexOf(c);return i>=0?i:'٠١٢٣٤٥٦٧٨٩'.indexOf(c)})
  .replace(/ي/g,'ی').replace(/ك/g,'ک').replace(/[ۀة]/g,'ه').replace(/[\u064B-\u065F\u0670\u0640]/g,'').replace(/[\u200c\u200f\u200e]/g,' ').toLowerCase().replace(/\s+/g,' ').trim();
/* همهٔ کلمه‌های جستجو باید (به هر ترتیبی) در متن باشند؛ «لوله 25» با «لوله سبز ۲۵» جور می‌شود */
U.match=(hay,q)=>{const h=U.norm(hay);return U.norm(q).split(' ').every(t=>!t||h.includes(t))};
const D=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{year:'numeric',month:'long',day:'numeric'}),
DF=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long',year:'numeric',month:'long',day:'numeric'}),
DS=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'2-digit',day:'2-digit'}),
DM=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{month:'long'}),
DW=new Intl.DateTimeFormat('fa-IR-u-ca-persian',{weekday:'long'}),
DT=new Intl.DateTimeFormat('fa-IR',{hour:'2-digit',minute:'2-digit'}),
DP=new Intl.DateTimeFormat('en-US-u-ca-persian',{year:'numeric',month:'numeric',day:'numeric'});
U.jalali=t=>D.format(t);U.jalaliFull=t=>DF.format(t);U.jalaliShort=t=>DS.format(t);
U.monthName=t=>DM.format(t);U.weekday=t=>DW.format(t);U.time=t=>DT.format(t);
U.jp=t=>{const o={};DP.formatToParts(t).forEach(p=>{if(p.type!=='literal')o[p.type]=+p.value});
  /* در تقویم شمسی سال با نوع relatedYear برمی‌گردد نه year؛ بقیهٔ کد از y/m/d استفاده می‌کند */
  o.y=o.relatedYear||o.year;o.m=o.month;o.d=o.day;return o};
U.dayStart=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d.getTime()};
U.addDays=(t,n)=>t+n*864e5;U.r2=n=>Math.round(n*100)/100;
U.dueDiff=t=>Math.round((U.dayStart(t)-U.dayStart(Date.now()))/864e5);
U.dueBadge=t=>{const d=U.dueDiff(t);return d<0?{t:'گذشته',c:'dan'}:d===0?{t:'امروز',c:'war'}:d===1?{t:'فردا',c:'war'}:d<=7?{t:U.num(d)+' روز مانده',c:'inf'}:null};
U.dateInput=t=>{const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
U.fromDate=s=>s?new Date(s+'T12:00:00').getTime():null;
U.uid=p=>p+'-'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
U.clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
U.sum=(a,f)=>{const g=f||(x=>x);return a.reduce((s,x)=>s+g(x),0)};
U.debounce=(f,ms)=>{let t;return function(){const a=arguments;clearTimeout(t);t=setTimeout(()=>f.apply(null,a),ms)}};
U.download=(n,txt,mime)=>{const b=new Blob([txt],{type:(mime||'application/json')+';charset=utf-8'}),a=document.createElement('a');
a.href=URL.createObjectURL(b);a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)};
U.countUp=(el,to,f)=>{const fmt=f||U.fmt;
if(matchMedia('(prefers-reduced-motion:reduce)').matches){el.textContent=fmt(to);return}
const t0=performance.now();const step=t=>{const p=Math.min(1,(t-t0)/650);el.textContent=fmt(to*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(step)};requestAnimationFrame(step)};
U.ini=n=>String(n||'').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('');
U.kbd=t=>'<kbd>'+t+'</kbd>';
U.ramp=['#1E76C8','#6B76D8','#63B3E8','#C98A22','#D2506A','#8FA6B8','#0B3E6E','#C3D2DD'];
U.tone=i=>U.ramp[((i%8)+8)%8];
U.I={menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',
dash:'<rect x="3" y="3" width="7" height="9" rx="2"/><rect x="14" y="3" width="7" height="5" rx="2"/><rect x="14" y="12" width="7" height="9" rx="2"/><rect x="3" y="16" width="7" height="5" rx="2"/>',
cart:'<circle cx="9" cy="21" r="1.5"/><circle cx="20" cy="21" r="1.5"/><path d="M1 1h4l2.7 13.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6"/>',
box:'<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="M3.3 7L12 12l8.7-5M12 22V12"/>',
ledger:'<rect x="5" y="2" width="14" height="20" rx="2"/><path d="M9 7h6M9 11h6M9 15h4"/>',
hat:'<path d="M2 18h20M4 18v-3a8 8 0 0 1 6-7.8V11h4V7.2A8 8 0 0 1 20 15v3M10 7h4"/>',
chart:'<path d="M3 3v18h18"/><path d="M7 15l4-5 3 3 5-7"/>',
gear:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
users:'<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8"/>',
tag:'<path d="M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8z"/><circle cx="7" cy="7" r="1.4" fill="currentColor" stroke="none"/>',
plus:'<path d="M12 5v14M5 12h14"/>',minus:'<path d="M5 12h14"/>',
search:'<circle cx="11" cy="11" r="8"/><path d="M21 21l-4.3-4.3"/>',
x:'<path d="M18 6L6 18M6 6l12 12"/>',check:'<path d="M20 6L9 17l-5-5"/>',
chevD:'<path d="M6 9l6 6 6-6"/>',chevU:'<path d="M18 15l-6-6-6 6"/>',chevR:'<path d="M9 18l6-6-6-6"/>',
pen:'<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>',
trash:'<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6"/>',
print:'<path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
eye:'<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>',
down:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3"/>',
up:'<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>',
sun:'<circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4"/>',
moon:'<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z"/>',
vol:'<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
volX:'<path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M23 9l-6 6M17 9l6 6"/>',
keys:'<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h1M10 10h1M14 10h1M18 10h1M7 14h10"/>',
out:'<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="M16 17l5-5-5-5M21 12H9"/>',
lock:'<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
wallet:'<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4z"/>',
bank:'<path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-7 10 7z"/>',
clock:'<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
wifiOff:'<path d="M2 2l20 20M8.5 16.4a5 5 0 0 1 7 0M2 8.8a15 15 0 0 1 4.2-2.6M10.7 5.1A15 15 0 0 1 22 8.8M5 12.9a10 10 0 0 1 5.2-2.7M19 12.9a10 10 0 0 0-1.4-1.1M12 20h.01"/>',
sheet:'<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 9h16M4 15h16M10 3v18"/>',
msg:'<path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-5.4A8 8 0 1 1 21 12z"/><path d="M8 11h8M8 14h5"/>',
image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-8 9"/>',
alert:'<path d="M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>',
upR:'<path d="M7 17L17 7M7 7h10v10"/>',downR:'<path d="M7 7l10 10M17 9v8H9"/>',
grip:'<circle cx="9" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.2" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.2" fill="currentColor" stroke="none"/>',
save:'<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8M7 3v5h8"/>',
refresh:'<path d="M23 4v6h-6M1 20v-6h6"/><path d="M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
pin:'<path d="M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
card:'<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>',
cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>',
undo:'<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/>',
dots:'<circle cx="5" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.4" fill="currentColor" stroke="none"/>',
pct:'<path d="M19 5L5 19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 11.5l2 2 4-4"/>',
park:'<circle cx="12" cy="12" r="10"/><path d="M10 15V9h3a2 2 0 0 1 0 4h-3"/>',
filter:'<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3z"/>',
sort:'<path d="M3 6h13M3 12h9M3 18h5M17 15l3 3 3-3M20 18V6"/>',
cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 11h18"/>',
copy:'<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>'};
U.icon=(n,s)=>{const size=s||18;return '<svg class="ic" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(U.I[n]||U.I.box)+'</svg>'};
U.logo=(s)=>{const size=s||24;const lg=TY.s&&TY.s.state&&TY.s.logo&&TY.s.logo();if(lg)return '<img class="sb-mark sb-img" src="'+lg+'" width="'+size+'" height="'+size+'" alt="">';return '<svg class="sb-mark" width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><rect x="3.2" y="3.2" width="17.6" height="17.6" rx="5"/><circle cx="12" cy="12" r="4.1"/></svg>'};
U.payBg=p=>({card:'<span class="bg inf">کارتخوان</span>',cash:'<span class="bg ok">نقدی</span>',check:'<span class="bg war">چک صیادی</span>',credit:'<span class="bg">نسیه</span>'}[p]||'');
U.payTx=p=>({card:'کارتخوان',cash:'نقدی',check:'چک صیادی',credit:'نسیه (حساب باز)'}[p]||p);
U.invBg=s=>({final:'<span class="bg ok">قطعی</span>',returned:'<span class="bg war">برگشتی</span>',cancelled:'<span class="bg dan">لغو شده</span>'}[s]||'');
U.chBg=s=>({pending:'<span class="bg inf">در جریان</span>',cleared:'<span class="bg ok">وصول شده</span>',bounced:'<span class="bg dan">برگشتی</span>',spent:'<span class="bg">خرج شده</span>',paid:'<span class="bg ok">پاس شده</span>',void:'<span class="bg">باطل</span>'}[s]||'');
U.chTx=s=>({pending:'در جریان',cleared:'وصول شده',bounced:'برگشتی',spent:'خرج شده',paid:'پاس شده',void:'باطل شده'}[s]||s);
U.tierBg=t=>t==='trade'?'<span class="bg ok">نرخ همکار</span>':'<span class="bg">مصرف‌کننده</span>';
U.stBg=p=>'<span class="bg '+(p.stock<=0?'dan':p.stock<p.min?'war':'ok')+'" title="حداقل '+U.num(p.min)+'">'+U.num1(p.stock)+' '+U.esc(p.unit)+'</span>';
U.say=s=>String(s||'').replace(/(\d{4})(?=\d)/g,'$1 ');
TY.u=U;})();