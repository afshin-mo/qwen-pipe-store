(()=>{const U=TY.u;TY.VER=4;
TY.seed=()=>{const now=Date.now(),day=U.dayStart(now);
const categories=[['c-ppr','لوله پلیمری',0],['c-steel','لوله فلزی',3],['c-brass','اتصالات برنجی',1],['c-valve','شیرآلات صنعتی',4],['c-mech','تجهیزات موتورخانه',2],['c-tool','ابزار و مصرفی',5],['c-insul','عایق و بست',6]].map(([id,name,tone])=>({id,name,tone}));
const products=[
['PP-201','لوله سبز آذین ۲۰ (شاخه ۴ متری)','آذین لوله','۲۰ mm','c-ppr','شاخه',4,140,40,312000,358000,405000,'سالن ۱ · A-01'],
['PP-202','لوله سبز آذین ۲۵ (شاخه ۴ متری)','آذین لوله','۲۵ mm','c-ppr','شاخه',4,96,30,498000,565000,635000,'سالن ۱ · A-02'],
['PP-203','لوله سفید نیوپایپ ۱۶','نیوپایپ','۱۶ mm','c-ppr','شاخه',4,64,24,385000,440000,495000,'سالن ۱ · A-03'],
['PP-204','لوله پنج‌لایه سوپرپایپ ۱۶','سوپرپایپ','۱۶ mm','c-ppr','متر',0,420,150,68000,79000,92000,'سالن ۱ · A-05'],
['ST-101','لوله گالوانیزه ساوه ½ اینچ','فولاد ساوه','½″','c-steel','شاخه',6,85,30,520000,590000,665000,'سالن ۲ · B-01'],
['ST-102','لوله گالوانیزه ساوه ۱ اینچ','فولاد ساوه','۱″','c-steel','شاخه',6,52,25,1080000,1220000,1370000,'سالن ۲ · B-02'],
['ST-103','لوله مانیسمان اهواز ۲ اینچ','مانیسمان اهواز','۲″','c-steel','شاخه',6,34,15,1950000,2190000,2450000,'سالن ۲ · B-04'],
['ST-104','لوله سیاه درزدار ¼۱ اینچ','لوله اهواز','۱¼″','c-steel','شاخه',6,12,20,890000,1010000,1135000,'سالن ۲ · B-05'],
['BR-301','زانویی ۹۰ درجه سبز ۲۰','آذین لوله','۲۰ mm','c-brass','عدد',0,480,150,14500,18000,22000,'سالن ۱ · C-01'],
['BR-302','سه‌راهی مساوی سبز ۲۵','آذین لوله','۲۵ mm','c-brass','عدد',0,260,100,26000,32500,39000,'سالن ۱ · C-02'],
['BR-303','مغزی برنجی ½ اینچ','ایران برنج','½″','c-brass','عدد',0,350,120,52000,63000,74000,'سالن ۱ · C-05'],
['BR-304','مهره ماسوره برنجی ۲۵','ایران برنج','۲۵ mm','c-brass','عدد',0,140,60,118000,139000,162000,'سالن ۱ · C-06'],
['BR-305','زانویی برنجی ۱ اینچ','ایران برنج','۱″','c-brass','عدد',0,18,40,165000,195000,228000,'سالن ۱ · C-07'],
['BR-306','بوشن سبز ۲۰×½','آذین لوله','۲۰×½','c-brass','عدد',0,300,100,19000,24000,29500,'سالن ۱ · C-03'],
['VL-401','شیر گازی پارس ½ اینچ','پارس','½″','c-valve','عدد',0,220,80,145000,172000,198000,'سالن ۳ · D-01'],
['VL-402','شیر فلکه کشویی ۱ اینچ','سیم ایتالیا','۱″','c-valve','عدد',0,65,25,385000,445000,515000,'سالن ۳ · D-02'],
['VL-403','شیر اهرمی کیز ایران ½','کیز ایران','½″','c-valve','عدد',0,90,30,298000,345000,398000,'سالن ۳ · D-03'],
['VL-404','صافی برنجی ½ اینچ','ایران برنج','½″','c-valve','عدد',0,0,40,128000,152000,178000,'سالن ۳ · D-04'],
['MC-501','پمپ سیرکولاتور گراندفوس ۲۵-۶۰','گراندفوس','۲۵-۶۰','c-mech','دستگاه',0,8,4,7800000,8650000,9450000,'سالن ۴ · E-01'],
['MC-502','منبع انبساط ۸۰ لیتری','ایران رادیاتور','۸۰ L','c-mech','دستگاه',0,11,5,4250000,4780000,5350000,'سالن ۴ · E-02'],
['MC-503','مشعل گازی گرم‌کار GN-25','گرم‌کار','GN-25','c-mech','دستگاه',0,4,3,12400000,13800000,15200000,'سالن ۴ · E-03'],
['MC-504','ترموستات دیگ آکوا ۹۰ درجه','آکوا','۹۰°','c-mech','عدد',0,26,10,680000,790000,910000,'سالن ۴ · E-05'],
['TL-601','نوار تفلون ۱۲ متری (بسته ۱۰۰)','عمومی','۱۲ m','c-tool','بسته',0,75,25,210000,255000,300000,'سالن ۱ · F-01'],
['IN-701','عایق الاستومری ۱۸×۹','کیوفلکس','۱۸×۹','c-insul','متر',0,260,100,42000,51000,61000,'سالن ۲ · G-01'],
['IN-702','بست لوله ۲۰ (بسته ۵۰)','عمومی','۲۰ mm','c-insul','بسته',0,9,15,165000,198000,235000,'سالن ۲ · G-02']
].map(([code,name,brand,size,cat,unit,branch,stock,min,cost,trade,retail,loc],i)=>({id:'p-'+(i+1),code,name,brand,size,cat,unit,branch:branch||null,stock,min,cost,trade,retail,loc}));
const customers=[['cu-1','استاد کاظم کریمی','لوله‌کش ساختمان','۰۹۱۲ ۳۳۴ ۵۵۶۷',8,80e6],['cu-2','شرکت ساختمانی آتیه‌ساز','پیمانکار پروژه','۰۲۱ ۸۸۷۷ ۱۲۰۰',10,250e6],['cu-3','مهندس رضا سلیمانی','مجری موتورخانه','۰۹۱۹ ۴۴۵ ۸۸۹۰',6,120e6],['cu-4','استاد جواد نیک‌نام','لوله‌کش گاز','۰۹۱۲ ۷۷۸ ۲۲۳۴',7,60e6],['cu-5','تاسیسات البرز','پیمانکار تاسیسات','۰۲۶ ۳۴۵۵ ۶۶۷۸',9,150e6]].map(([id,name,trade,phone,disc,limit])=>({id,name,trade,phone,disc,limit,debt:0}));
const suppliers=[['su-1','کارخانه آذین لوله سپاهان','لوله پلیمری',420e6,86e6],['su-2','فولاد ساوه','لوله فلزی',265e6,54e6],['su-3','نیوپایپ گلپایگان','لوله پلیمری',180e6,41e6],['su-4','ایران رادیاتور','موتورخانه',132e6,29e6]].map(([id,name,group,total,balance])=>({id,name,group,total,balance}));
const users=[{id:'u-admin',name:'مهندس رضایی',username:'admin',pass:'1234',role:'admin',perms:['pos','discount','stock','catalog','checks','reports','admin'],lastLogin:null},
{id:'u-cash',name:'خانم محمدی',username:'cashier',pass:'1234',role:'cashier',perms:['pos','discount','stock'],lastLogin:null},
{id:'u-acc',name:'آقای توکلی',username:'hesab',pass:'1234',role:'accountant',perms:['checks','reports'],lastLogin:null}];
const settings={storeName:'لوله و اتصالات پارس',phone:'۰۲۱-۵۵۶۶۷۷۸۸',address:'تهران، بازار آهن شادآباد، بلوار طاووس، پاساژ پارس، واحد ۱۲',footer:'اجناس فروخته‌شده پس از برش یا نصب به‌هیچ‌وجه پس گرفته نمی‌شود.',vat:10,shortcuts:true,theme:'dark',sound:true,autoPrint:true,paper:'a4',openingCash:45e6,rail:false};
const byCode=c=>products.find(p=>p.code===c),price=(p,t,u)=>{const b=t==='trade'?p.trade:p.retail;return u==='متر'&&p.branch?Math.round(b/p.branch):b};
let sd=7;const say=()=>{let o='';for(let i=0;i<16;i++){sd=(sd*1103515245+12345)%2147483648;o+=String(sd%10)}return o};
const invoices=[],checks=[],movements=[];let seq=101;
const mk=(d,h,cid,pay,items,o={})=>{const cu=customers.find(c=>c.id===cid),tier=cu?'trade':'retail';
const ts=day-d*864e5+h*3600e3+(seq%47)*60e3;
const lines=items.map(([code,qty,u])=>{const p=byCode(code),unit=u||p.unit;return{pid:p.id,catId:p.cat,name:p.name,size:p.size,unit,qty,baseQty:unit==='متر'&&p.branch?U.r2(qty/p.branch):qty,price:price(p,tier,unit),cost:p.cost}});
const sub=U.sum(lines,l=>l.price*l.qty),auto=cu?Math.round(sub*cu.disc/100):0,disc=o.disc||0;
const vat=Math.round((sub-auto-disc)*settings.vat/100),total=sub-auto-disc+vat;
const no=`F-${U.jp(ts).y}-${String(seq).padStart(4,'0')}`;seq++;
const inv={id:'inv-'+seq,no,ts,customerId:cid||'walkin',customerName:cu?cu.name:'مشتری حضوری',tier,lines,sub,autoDisc:auto,disc,vat,total,
profit:Math.round(U.sum(lines,l=>l.price*l.qty-l.cost*l.baseQty)-auto-disc),payment:pay,status:o.status||'final',checkId:null,vatRate:settings.vat,prints:0,note:'',history:[{ts,action:'ثبت فاکتور در صندوق'}]};
if(pay==='check'&&o.ch){const c={id:'ch-'+(checks.length+1),sayadi:say(),direction:'in',customerId:cid,party:inv.customerName,bank:o.ch.bank,due:day+o.ch.due*864e5,amount:total,status:o.ch.st||'pending',invoiceNo:no,supplierId:null,note:'',history:[{ts,action:'ثبت چک بابت فاکتور '+no}]};
if(c.status!=='pending')c.history.push({ts:c.due,action:U.chTx(c.status)});checks.push(c);inv.checkId=c.id}
invoices.push(inv);
if(d===0&&inv.status==='final')lines.forEach(l=>movements.push({id:U.uid('mv'),ts,pid:l.pid,type:'sale',qty:-l.baseQty,ref:no,note:'فروش صندوق'}))};
mk(160,10,'cu-2','check',[['ST-101',20],['VL-401',30]],{ch:{bank:'ملت',due:-140,st:'cleared'}});
mk(132,12,'cu-5','cash',[['PP-201',30],['BR-301',100]]);
mk(104,11,'cu-3','card',[['MC-502',2],['MC-504',4]]);
mk(75,13,'cu-1','credit',[['PP-202',12],['BR-302',40]]);
mk(47,10,'cu-4','check',[['ST-103',6],['VL-402',8]],{ch:{bank:'صادرات',due:-30,st:'cleared'}});
mk(26,16,'cu-2','credit',[['MC-501',2],['MC-502',3]]);
mk(24,12,null,'cash',[['BR-303',10],['TL-601',2]]);
mk(21,10,'cu-5','check',[['PP-203',20],['BR-306',60]],{ch:{bank:'تجارت',due:16}});
mk(18,15,'cu-1','card',[['VL-401',15],['BR-304',10]]);
mk(15,11,null,'card',[['PP-201',2],['BR-301',12]]);
mk(12,14,'cu-4','credit',[['ST-104',8],['VL-402',6]]);
mk(10,10,'cu-2','check',[['ST-102',14],['ST-103',8]],{ch:{bank:'پاسارگاد',due:9}});
mk(8,13,'cu-3','card',[['MC-504',6]]);
mk(6,16,'cu-5','credit',[['PP-204',180],['IN-701',120]]);
mk(5,12,null,'cash',[['BR-302',8],['TL-601',1]]);
mk(4,10,'cu-1','check',[['PP-201',25],['BR-301',80]],{ch:{bank:'سامان',due:4}});
mk(3,11,'cu-2','card',[['MC-503',1],['MC-501',1]]);
mk(3,17,'cu-1','card',[['BR-305',6]],{status:'returned'});
mk(2,10,null,'card',[['VL-401',4],['BR-303',6]]);
mk(2,15,'cu-3','check',[['MC-502',4],['MC-504',8]],{ch:{bank:'ملت',due:24}});
mk(7,12,null,'card',[['PP-202',2]],{status:'cancelled'});
mk(1,10,'cu-4','cash',[['PP-202',10],['BR-302',25]]);
mk(1,17,null,'cash',[['IN-702',2],['TL-601',3]]);
mk(0,9,'cu-1','check',[['ST-102',8],['VL-402',10],['BR-303',12]],{ch:{bank:'ملت',due:1}});
mk(0,11,null,'card',[['PP-201',3],['BR-301',15],['TL-601',1]]);
mk(0,13,'cu-5','cash',[['PP-203',10],['BR-306',40]]);
checks.push({id:'ch-b1',sayadi:say(),direction:'in',customerId:'cu-4',party:'استاد جواد نیک‌نام',bank:'تجارت',due:day-5*864e5,amount:9800000,status:'bounced',invoiceNo:'F-1404-0088',supplierId:null,note:'مانده قدیمی',history:[{ts:day-20*864e5,action:'ثبت چک بابت مانده'},{ts:day-5*864e5,action:'برگشت از بانک'}]});
checks.push({id:'ch-o1',sayadi:say(),direction:'out',customerId:null,supplierId:'su-1',party:'کارخانه آذین لوله سپاهان',bank:'ملت',due:day+7*864e5,amount:55e6,status:'pending',invoiceNo:null,note:'خرید لوله سبز',history:[{ts:day-2*864e5,action:'صدور چک پرداختی'}]});
checks.push({id:'ch-o2',sayadi:say(),direction:'out',customerId:null,supplierId:'su-2',party:'فولاد ساوه',bank:'صادرات',due:day+15*864e5,amount:38e6,status:'pending',invoiceNo:null,note:'خرید گالوانیزه',history:[{ts:day-864e5,action:'صدور چک پرداختی'}]});
customers.forEach(c=>{c.debt=U.sum(invoices.filter(i=>i.status==='final'&&i.payment==='credit'&&i.customerId===c.id),i=>i.total)+U.sum(checks.filter(x=>x.status==='bounced'&&x.customerId===c.id),x=>x.amount)});
movements.push({id:U.uid('mv'),ts:day-2*864e5+9*3600e3,pid:'p-5',type:'in',qty:40,ref:'PO-118',note:'خرید از فولاد ساوه'},
{id:U.uid('mv'),ts:day-4*864e5+10*3600e3,pid:'p-1',type:'in',qty:60,ref:'PO-117',note:'خرید از آذین لوله'},
{id:U.uid('mv'),ts:day-864e5+16*3600e3,pid:'p-25',type:'adjust',qty:-4,ref:'ADJ-09',note:'ضایعات انبار'});
return{version:TY.VER,products,categories,customers,suppliers,users,settings,invoices,checks,movements,
payments:[{id:U.uid('pay'),ts:day-5*864e5,kind:'supplier',supplierId:'su-4',amount:12e6,note:'پرداخت نقدی خرید دیگ'}],
parked:[{id:'pk-1',ts:day-3600e3,cust:'cu-1',tier:'trade',disc:0,cart:[{pid:'p-1',unit:'شاخه',qty:6,price:358000},{pid:'p-9',unit:'عدد',qty:20,price:18000}]}],
views:[{id:'v-low',name:'کسری انبار',q:'',cat:'all',low:true,sk:'stock',sd:1,fixed:true}],seq}}})();