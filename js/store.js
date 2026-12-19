(()=>{const U=TY.u,S={KEY:'ty_min_v4',SES:'ty_min_ses',state:null,_w:false,_s:null};
S.load=()=>{try{const r=localStorage.getItem(S.KEY);if(r){const st=JSON.parse(r);if(st&&st.version===TY.VER&&Array.isArray(st.products)){S.state=st;S.ensure(st);return}}}catch(e){}S.state=TY.seed();S.ensure(S.state);S.save()};
S.save=()=>{try{localStorage.setItem(S.KEY,JSON.stringify(S.state))}catch(e){if(!S._w){S._w=true;TY.ui.toast('ذخیره‌سازی محلی در دسترس نیست.','warn')}}};
S.reset=()=>{S.state=TY.seed();S.ensure(S.state);S.save()};
S.ses={get:()=>{try{return localStorage.getItem(S.SES)}catch(e){return S._s}},set:id=>{S._s=id;try{id?localStorage.setItem(S.SES,id):localStorage.removeItem(S.SES)}catch(e){}}};
S.user=()=>S.state.users.find(u=>u.id===S.ses.get())||null;
/* مشتق‌ها همان backend/src/perm.js هستند؛ تصمیم نهایی همیشه با سرور است و اینجا فقط برای مخفی کردن بخش‌هاست */
S.VIRT={cost:['catalog','reports'],profit:['reports'],trade:['discount','catalog','reports'],sales:['pos','reports','checks'],customers:['pos','discount','checks','reports'],suppliers:['stock','checks','reports'],moves:['stock','catalog','reports']};
/* قابلیت‌های فعال فروشگاه (از سرور). حالت محلی/بدون اطلاعات = همه فعال؛ از سرور = فقط true صریح */
S.feat=f=>!S.state||!S.state.features||S.state.features[f]===true;
S.can=p=>{const u=S.user();if(!u)return false;if(u.role==='admin')return true;const ps=u.perms||[];return ps.includes(p)||(S.VIRT[p]||[]).some(x=>ps.includes(x))};
S.any=p=>!p?true:Array.isArray(p)?p.some(x=>S.can(x)):S.can(p);
S.commit=(fn,o={})=>{const snap=o.undo?JSON.stringify(S.state):null;
try{fn(S.state)}catch(e){if(snap)S.state=JSON.parse(snap);TY.ui.toast(o.err||'خطا در اجرای عملیات','error');TY.snd.play('error');return false}
S.save();TY.app.refresh();if(o.sound)TY.snd.play(o.sound);
if(o.msg)TY.ui.toast(o.msg,o.type||'ok',snap?{label:'بازگردانی',fn:()=>{S.state=JSON.parse(snap);S.save();TY.ui.closeAll();TY.app.refresh();TY.ui.toast('بازگردانی شد.','info')}}:null);
return true};
S.prod=id=>S.state.products.find(p=>p.id===id);S.cat=id=>S.state.categories.find(c=>c.id===id);
S.cust=id=>S.state.customers.find(c=>c.id===id);S.sup=id=>S.state.suppliers.find(s=>s.id===id);
S.inv=id=>S.state.invoices.find(i=>i.id===id);S.check=id=>S.state.checks.find(c=>c.id===id);
S.price=(p,t,u)=>{const b=t==='trade'?p.trade:p.retail;return u==='متر'&&p.branch?Math.round(b/p.branch):b};
S.base=(p,q,u)=>u==='متر'&&p.branch?U.r2(q/p.branch):q;
S.avail=(p,u)=>u==='متر'&&p.branch?U.r2(p.stock*p.branch):p.stock;
S.fin=()=>S.state.invoices.filter(i=>i.status==='final');
S.value=()=>U.sum(S.state.products,p=>p.stock*p.cost);
S.low=()=>S.state.products.filter(p=>p.stock<p.min).sort((a,b)=>a.stock/(a.min||1)-b.stock/(b.min||1));
S.inP=(i,p)=>{const n=Date.now();if(p==='daily')return i.ts>=U.dayStart(n);const a=U.jp(i.ts),b=U.jp(n);return p==='monthly'?a.y===b.y&&a.m===b.m:a.y===b.y};
S.pLabel=p=>({daily:'امروز — '+U.jalali(Date.now()),monthly:U.monthName(Date.now())+' '+U.num(U.jp(Date.now()).y),yearly:'سال '+U.num(U.jp(Date.now()).y)}[p]);
S.cash=()=>S.state.settings.openingCash+U.sum(S.fin().filter(i=>i.payment==='cash'||i.payment==='card'),i=>i.total)
+U.sum(S.state.checks.filter(c=>c.direction==='in'&&c.status==='cleared'),c=>c.amount)
-U.sum(S.state.checks.filter(c=>c.direction==='out'&&c.status==='paid'),c=>c.amount)
+U.sum(S.state.payments.filter(p=>p.kind==='settlement'),p=>p.amount)-U.sum(S.state.payments.filter(p=>p.kind==='supplier'),p=>p.amount)-U.sum(S.state.ownerDraws||[],d=>d.amount);
S.rec=()=>U.sum(S.state.customers,c=>c.debt);S.pay=()=>U.sum(S.state.suppliers,s=>s.balance);
S.pend=()=>S.state.checks.filter(c=>c.direction==='in'&&c.status==='pending');
S.near=()=>{const p=S.pend();return p.length?Math.min(...p.map(c=>c.due)):null};
S.no=()=>`${TY.api&&TY.api.offline&&TY.api.offline()?'پ':'F'}-${U.jp(Date.now()).y}-${String(S.state.seq).padStart(4,'0')}`;   // آفلاین: شمارهٔ موقت «پ»؛ شمارهٔ رسمی را سرور هنگام ارسال می‌دهد
S.mov=(st,m)=>st.movements.push({id:U.uid('mv'),ts:Date.now(),...m});

/* ===== بهای تمام‌شده FIFO در حالت محلی (همان قاعدهٔ سرور: backend/src/lots.js) =====
   st.lots = [{id,pid,qin,left,cost,src,ref,ts}]؛ هر ردیف فاکتور fifo=[{lot,q,c}] دارد تا لغو/مرجوعی به همان لایه‌ها برگردد.
   در حالت سرور st.lots وجود ندارد و همهٔ توابع بی‌اثرند (سرور منبع حقیقت است). ثابت‌قانون: Σ left هر کالا == stock */
const r3=n=>Math.round(n*1000)/1000,EXPC=['اجاره','حقوق','حمل و باربری','انرژی و قبوض','تعمیرات','سایر'];
const L=S.L={on:st=>Array.isArray(st.lots)};
L.add=(st,pid,qty,cost,src,ref)=>{if(!L.on(st)||!(qty>0))return;st.lots.push({id:U.uid('lt'),pid,qin:r3(qty),left:r3(qty),cost:Math.round(cost||0),src,ref:ref||'',ts:Date.now()})};
L.recost=(st,pid)=>{if(!L.on(st))return;let q=0,v=0;st.lots.forEach(l=>{if(l.pid===pid&&l.left>0){q+=l.left;v+=l.left*l.cost}});const p=st.products.find(x=>x.id===pid);if(p&&q>0)p.cost=Math.round(v/q)};
L.consume=(st,pid,qty,line)=>{if(!L.on(st))return 0;let need=r3(qty),cogs=0;const fifo=[];
for(const l of st.lots){if(need<=0.0005)break;if(l.pid!==pid||!(l.left>0))continue;const t=Math.min(need,l.left);l.left=r3(l.left-t);fifo.push({lot:l.id,q:t,c:l.cost});cogs+=t*l.cost;need=r3(need-t)}
if(need>0.0005){const p=st.products.find(x=>x.id===pid),c=p?p.cost:0;fifo.push({lot:null,q:need,c});cogs+=need*c}      // لایه کم بود: با بهای فعلی کالا
if(line)line.fifo=fifo;return Math.round(cogs)};
L.restore=(st,line,back)=>{if(!L.on(st)||!line.fifo)return 0;let rem=r3(back),bk=0;
for(let i=line.fifo.length-1;i>=0&&rem>0.0005;i--){const k=line.fifo[i],r=Math.min(rem,k.q),lot=k.lot&&st.lots.find(x=>x.id===k.lot);
if(lot)lot.left=r3(lot.left+r);else L.add(st,line.pid,r,k.c,'return','برگشت');
k.q=r3(k.q-r);bk+=r*k.c;rem=r3(rem-r);if(k.q<=0.0005)line.fifo.splice(i,1)}return Math.round(bk)};
L.sync=(st,pid)=>{if(!L.on(st))return;const p=st.products.find(x=>x.id===pid);if(!p)return;let have=0;st.lots.forEach(l=>{if(l.pid===pid)have+=l.left});const d=r3(p.stock-have);
if(d>0.0005)L.add(st,pid,d,p.cost,'adjust','تطبیق موجودی');else if(d<-0.0005)L.consume(st,pid,-d,null);if(Math.abs(d)>0.0005)L.recost(st,pid)};
L.reconcile=st=>{st.products.forEach(p=>L.sync(st,p.id))};
S.ensure=st=>{st.expenseCats=st.expenseCats||EXPC.map((n,i)=>({id:'xc-'+(i+1),name:n}));st.ownerDraws=st.ownerDraws||[];st.purchases=st.purchases||[];
if(!(TY.api&&TY.api.on)){if(!Array.isArray(st.lots)){st.lots=[];st.products.forEach(p=>{if(p.stock>0)L.add(st,p.id,p.stock,p.cost,'migration','موجودی قبل از FIFO')})}}};
S.logo=()=>S.state.logo||S.state.settings.logo||null;
S.apply=(st,inv)=>{st.seq++;inv.vatRate=st.settings.vat;inv.prints=0;inv.history=[{ts:inv.ts,action:'ثبت فاکتور در صندوق ('+U.payTx(inv.payment)+')'}];
st.invoices.push(inv);
inv.lines.forEach(l=>{const p=st.products.find(x=>x.id===l.pid);if(p){if(L.on(st)){const cg=L.consume(st,l.pid,l.baseQty,l);l.cogs=cg;l.cost=l.baseQty?Math.round(cg/l.baseQty):l.cost}p.stock=U.r2(p.stock-l.baseQty);if(L.on(st))L.recost(st,p.id);S.mov(st,{pid:p.id,type:'sale',qty:-l.baseQty,ref:inv.no,note:'فروش صندوق'})}});
if(L.on(st))inv.profit=Math.round(inv.sub-inv.autoDisc-inv.disc-U.sum(inv.lines,l=>l.cogs||0));
if(inv.payment==='credit'){const c=st.customers.find(x=>x.id===inv.customerId);if(c)c.debt+=inv.total}
if(inv.payment==='check'&&inv.checkData){const d=inv.checkData;st.checks.push({id:inv.checkId,sayadi:d.sayadi,direction:'in',customerId:inv.customerId==='walkin'?null:inv.customerId,party:inv.customerName,bank:d.bank,due:d.due,amount:inv.total,status:'pending',invoiceNo:inv.no,supplierId:null,note:'صاحب حساب: '+d.drawer,history:[{ts:inv.ts,action:'ثبت چک بابت فاکتور '+inv.no}]})}};
S.revert=(st,id,status)=>{const i=st.invoices.find(x=>x.id===id);if(!i||i.status!=='final')return{ok:false,msg:'این فاکتور قابل تغییر نیست.'};
if(i.checkId){const c=st.checks.find(x=>x.id===i.checkId);
if(c&&!['pending','void'].includes(c.status))return{ok:false,msg:'چک این فاکتور «'+U.chTx(c.status)+'» است؛ ابتدا وضعیت چک را اصلاح کنید.'};
if(c){c.status='void';c.history.push({ts:Date.now(),action:'ابطال بابت '+(status==='returned'?'مرجوعی':'لغو')})}}
const t=i.total;i.status=status;
i.lines.forEach(l=>{const p=st.products.find(x=>x.id===l.pid);if(p){if(L.on(st)){L.restore(st,l,l.baseQty);L.recost(st,p.id)}p.stock=U.r2(p.stock+l.baseQty);S.mov(st,{pid:p.id,type:'return',qty:l.baseQty,ref:i.no,note:status==='returned'?'برگشت از فروش':'لغو فاکتور'})}});
if(i.payment==='credit'){const c=st.customers.find(x=>x.id===i.customerId);if(c)c.debt=Math.max(0,c.debt-t)}
(i.history=i.history||[]).push({ts:Date.now(),action:status==='returned'?'برگشت کامل':'لغو فاکتور'});return{ok:true}};
S.partial=(st,id,picks)=>{const i=st.invoices.find(x=>x.id===id);
if(!i||i.status!=='final')return{ok:false,msg:'قابل مرجوعی نیست.'};
if(i.payment==='check')return{ok:false,msg:'فاکتور چکی است؛ ابتدا وضعیت چک را مشخص کنید.'};
const v=picks.filter(p=>p.qty>0&&i.lines[p.i]&&p.qty<=i.lines[p.i].qty+.001);
if(!v.length)return{ok:false,msg:'مقدار مرجوعی وارد نشده است.'};
const old={sub:i.sub,auto:i.autoDisc,disc:i.disc,total:i.total},base=old.sub-old.auto-old.disc;
const rate=i.vatRate??(base>0?Math.round(100*(old.total-base)/base):st.settings.vat);
let n=0;v.forEach(pk=>{const l=i.lines[pk.i],back=U.r2(l.baseQty*pk.qty/l.qty);n++;
const p=st.products.find(x=>x.id===l.pid);if(p){if(L.on(st)){const cb=L.restore(st,l,back);l.cogs=Math.max(0,(l.cogs!=null?l.cogs:Math.round(l.cost*l.baseQty))-cb);L.recost(st,p.id)}p.stock=U.r2(p.stock+back);S.mov(st,{pid:p.id,type:'return',qty:back,ref:i.no,note:'مرجوعی جزئی'})}
l.qty=U.r2(l.qty-pk.qty);l.baseQty=U.r2(l.baseQty-back);if(L.on(st)&&l.baseQty>0&&l.cogs!=null)l.cost=Math.round(l.cogs/l.baseQty)});
i.lines=i.lines.filter(l=>l.qty>0);
const sub=U.sum(i.lines,l=>l.price*l.qty),f=old.sub>0?sub/old.sub:0;
const auto=Math.round(old.auto*f),disc=Math.min(Math.round(old.disc*f),Math.max(0,sub-auto));
const vat=Math.round((sub-auto-disc)*rate/100),total=sub-auto-disc+vat,refund=old.total-total;
Object.assign(i,{sub,autoDisc:auto,disc,vat,total,vatRate:rate,profit:Math.round(U.sum(i.lines,l=>l.price*l.qty-l.cost*l.baseQty)-auto-disc)});
if(!i.lines.length){i.status='returned';i.partial=false}else i.partial=true;
if(i.payment==='credit'){const c=st.customers.find(x=>x.id===i.customerId);if(c)c.debt=Math.max(0,c.debt-refund)}
(i.returns=i.returns||[]).push({ts:Date.now(),items:n,refund});
(i.history=i.history||[]).push({ts:Date.now(),action:`مرجوعی جزئی ${U.num(n)} قلم — ${U.money(refund)}`});
return{ok:true,refund}};
S.chAct=(st,id,act,ex={})=>{const c=st.checks.find(x=>x.id===id);if(!c||c.status!=='pending')return{ok:false,msg:'این چک در جریان نیست.'};
const cu=c.customerId?st.customers.find(x=>x.id===c.customerId):null,h=a=>c.history.push({ts:Date.now(),action:a});
if(act==='clear'&&c.direction==='in'){c.status='cleared';if(cu)cu.debt=Math.max(0,cu.debt-c.amount);h('وصول و واریز به بانک '+c.bank)}
else if(act==='bounce'&&c.direction==='in'){c.status='bounced';if(cu)cu.debt+=c.amount;h('برگشت از بانک — به بدهی '+c.party+' منظور شد')}
else if(act==='spend'&&c.direction==='in'){const s=st.suppliers.find(x=>x.id===ex.sup);if(!s)return{ok:false,msg:'تامین‌کننده انتخاب نشده.'};c.status='spent';c.supplierId=s.id;s.balance=Math.max(0,s.balance-c.amount);h('خرج شده بابت بدهی به '+s.name)}
else if(act==='pay'&&c.direction==='out'){c.status='paid';const s=c.supplierId?st.suppliers.find(x=>x.id===c.supplierId):null;if(s)s.balance=Math.max(0,s.balance-c.amount);h('پاس شده از بانک '+c.bank)}
else return{ok:false,msg:'عملیات نامعتبر.'};return{ok:true}};
S.settle=(st,id,a)=>{const c=st.customers.find(x=>x.id===id);if(!c)return;c.debt=Math.max(0,c.debt-a);st.payments.push({id:U.uid('pay'),ts:Date.now(),kind:'settlement',customerId:id,amount:a,note:'تسویه نقدی حساب'})};
S.paySup=(st,id,a)=>{const s=st.suppliers.find(x=>x.id===id);if(!s)return;s.balance=Math.max(0,s.balance-a);st.payments.push({id:U.uid('pay'),ts:Date.now(),kind:'supplier',supplierId:id,amount:a,note:'پرداخت نقدی به تامین‌کننده'})};
S.restore=t=>{try{const p=JSON.parse(t);if(!p||!Array.isArray(p.products)||!Array.isArray(p.invoices)||!p.settings)return false;
const b=TY.seed();S.state={...b,...p,settings:{...b.settings,...p.settings},version:TY.VER};if(!p.lots)delete S.state.lots;S.ensure(S.state);S.save();return true}catch(e){return false}};
TY.s=S;})();