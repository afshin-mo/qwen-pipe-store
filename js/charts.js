/* نمودارهای تخت: کپسول هاچور، دونات با برچسب درصد، مینی‌کپسول، خط، میله، ساعت */
(()=>{const U=TY.u,C={};
C.v=n=>getComputedStyle(document.documentElement).getPropertyValue(n).trim();
let seq=0;const gid=p=>p+(++seq);
const nice=v=>{const p=Math.pow(10,Math.floor(Math.log10(v))),f=v/p;return(f<=1?1:f<=2?2:f<=2.5?2.5:f<=5?5:10)*p};
const linePath=p=>{if(!p.length)return'';let d='M'+p[0][0]+','+p[0][1];
for(let i=1;i<p.length;i++){const x0=p[i-1][0],y0=p[i-1][1],x1=p[i][0],y1=p[i][1],m=(x0+x1)/2;
d+=' C'+m+','+y0+' '+m+','+y1+' '+x1+','+y1}return d};
function pattern(id,color){
return '<pattern id="'+id+'" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">'
+'<rect width="7" height="7" fill="'+color+'"/>'
+'<line x1="0" y1="0" x2="0" y2="7" stroke="#ffffff" stroke-opacity=".42" stroke-width="3"/></pattern>';
}
/* کپسول‌های هاچور — نمودار اصلی داشبورد */
C.caps=(el,cfg)=>{
const W=Math.max(300,el.clientWidth||620),H=cfg.height||268;
const labels=cfg.labels,vals=cfg.values,n=vals.length;
const T=26,B=28,P=6,iw=W-P*2,ih=H-T-B;
let mx=1;vals.forEach(v=>{if(v>mx)mx=v});
const max=nice(mx*1.05),slot=iw/(n||1),bw=Math.min(52,slot*.52);
let defs='',body='',hits='';
vals.forEach((v,i)=>{
const cx=P+slot*(i+.5),h=Math.max(4,ih*(v/max)),y=T+ih-h,col=cfg.colors?cfg.colors[i%cfg.colors.length]:U.tone(i),pid=gid('p');
defs+=pattern(pid,col);
body+='<rect x="'+(cx-bw/2)+'" y="'+T+'" width="'+bw+'" height="'+ih+'" rx="'+(bw/2)+'" fill="var(--bg2)"/>';
body+='<g class="cap-g" style="--d:'+(i*70)+'ms"><rect x="'+(cx-bw/2)+'" y="'+y+'" width="'+bw+'" height="'+h+'" rx="'+(bw/2)+'" fill="url(#'+pid+')"/>'
+(h>16?'<circle cx="'+cx+'" cy="'+(y+8)+'" r="4.5" fill="'+col+'"/>':'')+'</g>';
body+='<text class="cap-l" x="'+cx+'" y="'+(H-8)+'" text-anchor="middle">'+U.esc(labels[i])+'</text>';
hits+='<rect x="'+(P+slot*i)+'" y="0" width="'+slot+'" height="'+H+'" fill="transparent" data-i="'+i+'" style="cursor:pointer"/>';
});
el.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="'+H+'"><defs>'+defs+'</defs>'+body+hits+'</svg><div class="tip" hidden></div>';
const svg=el.firstElementChild,tip=el.lastElementChild;
svg.addEventListener('pointermove',e=>{
const t=e.target.closest('[data-i]');
if(!t){tip.hidden=true;return}
const i=+t.dataset.i,r=svg.getBoundingClientRect(),k=r.width/W;
tip.hidden=false;
tip.innerHTML='<b>'+U.esc(labels[i])+'</b><span>'+U.money(vals[i])+'</span>';
const cx=(P+slot*(i+.5))*k;
tip.style.left=U.clamp(cx-tip.offsetWidth/2,4,r.width-tip.offsetWidth-4)+'px';
tip.style.top=Math.max(2,(T+ih-ih*(vals[i]/max))*k-tip.offsetHeight-8)+'px';
});
svg.addEventListener('pointerleave',()=>{tip.hidden=true});
};
/* مینی‌کپسول برای کاشی‌ها */
C.mini=(el,vals,color)=>{
const n=vals.length||1,W=112,H=38,gap=4,bw=(W-gap*(n-1))/n;
let mx=1;vals.forEach(v=>{if(v>mx)mx=v});
el.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="38" preserveAspectRatio="none">'+vals.map((v,i)=>{
const h=Math.max(5,H*(v/mx)),x=i*(bw+gap);
return '<rect x="'+x+'" y="'+(H-h)+'" width="'+bw+'" height="'+h+'" rx="'+(bw/2)+'" fill="'+color+'" opacity="'+(0.35+0.65*(v/mx)).toFixed(2)+'"/>';
}).join('')+'</svg>';
};
C.spark=C.mini;
/* دونات با برچسب درصد بیرونی */
C.donut=(el,cfg)=>{
const items=cfg.items.filter(i=>i.value>0),total=U.sum(items,i=>i.value);
if(!total){el.innerHTML='<div class="empty sm">داده‌ای برای نمایش نیست</div>';return}
const S=240,c=S/2,r=80,gap=items.length>1?.045:0;
let a=-Math.PI/2;
const segs=items.map((it,i)=>{
const ang=it.value/total*Math.PI*2,a0=a+gap/2,a1=a+ang-gap/2,mid=(a0+a1)/2;a+=ang;
const large=(a1-a0)>Math.PI?1:0;
return{label:it.label,value:it.value,color:it.color,i:i,pct:it.value/total*100,mid:mid,
d:'M'+(c+r*Math.cos(a0))+','+(c+r*Math.sin(a0))+' A'+r+','+r+' 0 '+large+' 1 '+(c+r*Math.cos(a1))+','+(c+r*Math.sin(a1))};
});
const labels=segs.filter(s=>s.pct>=4).map(s=>{
const lr=r+27,x=c+lr*Math.cos(s.mid),y=c+lr*Math.sin(s.mid);
return '<g class="seg-a" data-i="'+s.i+'" style="--d:'+(s.i*55)+'ms"><rect x="'+(x-19)+'" y="'+(y-11)+'" width="38" height="22" rx="11" fill="var(--sur)" stroke="var(--line)"/>'
+'<text x="'+x+'" y="'+(y+4)+'" text-anchor="middle" style="fill:var(--tx);font-size:10.5px;font-weight:800">'+U.num(Math.round(s.pct))+'٪</text></g>';
}).join('');
el.innerHTML='<div class="dn"><div class="dnw"><svg viewBox="0 0 '+S+' '+S+'" width="240" height="240">'
+segs.map(s=>'<path d="'+s.d+'" fill="none" stroke="'+s.color+'" stroke-width="26" stroke-linecap="butt" class="seg-a" data-i="'+s.i+'" style="--d:'+(s.i*55)+'ms"/>').join('')
+labels+'</svg><div class="dnc"><span>'+U.esc(cfg.center||'مجموع')+'</span><b>'+U.compact(total)+'</b></div></div>'
+'<div class="dnl">'+segs.map(s=>'<div class="dl" data-i="'+s.i+'"><i style="background:'+s.color+'"></i><span class="n">'+U.esc(s.label)+'</span><b class="p">'+U.num1(s.pct)+'٪</b></div>').join('')+'</div></div>';
const b=el.querySelector('.dnc b'),sp=el.querySelector('.dnc span'),base=[b.textContent,sp.textContent];
const hi=i=>{
el.querySelectorAll('.seg-a').forEach(p=>{p.style.opacity=(i==null||+p.dataset.i===i)?1:.22});
el.querySelectorAll('.dl').forEach(d=>d.classList.toggle('hot',+d.dataset.i===i));
if(i==null){b.textContent=base[0];sp.textContent=base[1]}
else{const s=segs[i];b.textContent=U.compact(s.value);sp.textContent=s.label}
};
el.querySelectorAll('[data-i]').forEach(n=>{
n.addEventListener('pointerenter',()=>hi(+n.dataset.i));
n.addEventListener('pointerleave',()=>hi(null));
});
};
/* خطی تخت */
C.line=(el,cfg)=>{
const W=Math.max(300,el.clientWidth||600),H=cfg.height||230,n=cfg.labels.length;
const L=44,R=12,T=14,B=26,iw=W-L-R,ih=H-T-B;
let peak=1;cfg.series.forEach(s=>s.values.forEach(v=>{if(v>peak)peak=v}));
const max=nice(peak*1.12),X=i=>L+iw*(n>1?i/(n-1):.5),Y=v=>T+ih*(1-v/max);
let grid='',area='',lines='',dots='';
for(let k=0;k<=4;k++){const v=max*k/4,y=Y(v);
grid+='<line x1="'+L+'" y1="'+y+'" x2="'+(W-R)+'" y2="'+y+'" class="gl"/><text x="'+(L-6)+'" y="'+(y+4)+'" text-anchor="end">'+U.num1(v/1e6)+'</text>'}
const step=Math.max(1,Math.ceil(n/Math.max(2,Math.floor((W-L-R)/58))));     // برچسب‌ها روی هم نیفتند
cfg.labels.forEach((l,i)=>{if(i%step===0||i===n-1&&step===1)grid+='<text x="'+X(i)+'" y="'+(H-7)+'" text-anchor="middle">'+U.esc(l)+'</text>'});
cfg.series.forEach((s,si)=>{
const pts=s.values.map((v,i)=>[X(i),Y(v)]),d=linePath(pts);
if(si===0)area='<path d="'+d+' L'+X(n-1)+','+Y(0)+' L'+X(0)+','+Y(0)+' Z" fill="'+s.color+'" opacity=".10"/>';
lines+='<path d="'+d+'" fill="none" stroke="'+s.color+'" stroke-width="'+(si?1.6:2.4)+'" '+(s.dash?'stroke-dasharray="'+s.dash+'" ':'')+'class="ln" stroke-linecap="round" stroke-linejoin="round"/>';
dots+='<circle r="4" fill="'+s.color+'" stroke="var(--sur)" stroke-width="2" class="cd" style="opacity:0"/>';
});
el.innerHTML='<svg viewBox="0 0 '+W+' '+H+'" width="100%" height="'+H+'">'+grid+area+lines+'<line class="gd" y1="'+T+'" y2="'+(H-B)+'" style="opacity:0"/>'+dots+'</svg><div class="tip" hidden></div>';
const svg=el.firstElementChild,tip=el.lastElementChild,gd=svg.querySelector('.gd'),cds=[].slice.call(svg.querySelectorAll('.cd'));
svg.addEventListener('pointermove',e=>{
const r=svg.getBoundingClientRect(),px=(e.clientX-r.left)*(W/r.width);
const i=U.clamp(Math.round((px-L)/(iw/(n-1||1))),0,n-1),x=X(i);
gd.setAttribute('x1',x);gd.setAttribute('x2',x);gd.style.opacity=1;
cds.forEach((c,si)=>{c.setAttribute('cx',x);c.setAttribute('cy',Y(cfg.series[si].values[i]));c.style.opacity=1});
tip.hidden=false;
tip.innerHTML='<b>'+U.esc(cfg.labels[i])+'</b>'+cfg.series.map(s=>'<span><i style="background:'+s.color+'"></i>'+U.esc(s.name)+': '+U.money(s.values[i])+'</span>').join('');
tip.style.left=U.clamp(x*(r.width/W)-tip.offsetWidth/2,4,r.width-tip.offsetWidth-4)+'px';tip.style.top='2px';
});
svg.addEventListener('pointerleave',()=>{tip.hidden=true;gd.style.opacity=0;cds.forEach(c=>c.style.opacity=0)});
};
C.bars=(el,items)=>{
let mx=1;items.forEach(i=>{if(i.value>mx)mx=i.value});
el.innerHTML=items.length?items.map((it,i)=>
'<div class="bar"><span class="n" title="'+U.esc(it.label)+'">'+U.esc(it.label)+'</span>'
+'<div class="t"><div class="f" style="--w:'+(it.value/mx*100)+'%;--d:'+(i*70)+'ms;background:'+U.tone(i)+'"></div></div>'
+'<b class="v">'+U.compact(it.value)+'</b></div>').join(''):'<div class="empty sm">فروشی در این بازه ثبت نشده</div>';
};
C.hours=(el,vals)=>{
let mx=1,pk=0;vals.forEach((v,i)=>{if(v>mx){mx=v;pk=i}});
el.innerHTML='<div class="hrs">'+vals.map((v,i)=>
'<div class="hr-c '+(i===pk&&v>0?'pk':'')+'" style="--i:'+i+'" title="'+U.num(i)+':۰۰ — '+U.money(v)+'"><b style="--h:'+(v/mx*100)+'"></b></div>').join('')
+'</div><div class="hrl">'+vals.map((v,i)=>'<span>'+(i%4===0?U.num(i):'')+'</span>').join('')+'</div>';
};
TY.ch=C;})();