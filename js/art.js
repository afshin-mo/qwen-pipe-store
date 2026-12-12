/* کتابخانهٔ SVG متحرک تاسیساتی: لوله، شیر فلکه، سه‌راهی، زانویی، فلنج، گیج */
(()=>{const U=TY.u,A={};
const wrap=(vb,inner,cls)=>'<svg class="art '+(cls||'')+'" viewBox="'+vb+'" fill="none" aria-hidden="true">'+inner+'</svg>';
const flange=(x,y,h)=>'<rect x="'+x+'" y="'+y+'" width="9" height="'+h+'" rx="3" fill="var(--line2)"/>';
/* خط لولهٔ کامل با شیر فلکهٔ چرخان، سه‌راهی، زانویی و گیج */
A.line=w=>wrap('0 0 520 210',
 '<rect x="26" y="96" width="252" height="22" rx="11" fill="var(--t1)"/>'
+'<path d="M40 107H266" stroke="var(--acc)" stroke-width="3.2" stroke-linecap="round" class="art-flow"/>'
+flange(20,86,42)+flange(272,86,42)
+'<path d="M282 107H372Q398 107 398 133V178" stroke="var(--t1)" stroke-width="22" stroke-linecap="round"/>'
+'<path d="M282 107H372Q398 107 398 133V178" stroke="var(--acc)" stroke-width="3.2" stroke-linecap="round" class="art-flow"/>'
+'<path d="M150 96V60Q150 38 172 38H236" stroke="var(--t2)" stroke-width="17" stroke-linecap="round"/>'
+'<path d="M150 96V60Q150 38 172 38H236" stroke="var(--inf)" stroke-width="2.6" stroke-linecap="round" class="art-flow rev slow"/>'
+'<circle cx="150" cy="96" r="8" fill="var(--sur)" stroke="var(--line2)" stroke-width="3"/>'
+'<g class="art-wheel"><circle cx="150" cy="62" r="20" stroke="var(--mu)" stroke-width="4"/>'
+'<path d="M150 42v40M130 62h40M136 48l28 28M164 48l-28 28" stroke="var(--mu)" stroke-width="2.6"/></g>'
+'<circle cx="150" cy="62" r="5" fill="var(--acc)"/>'
+'<circle cx="262" cy="38" r="21" fill="var(--sur)" stroke="var(--line2)" stroke-width="3"/>'
+'<path d="M250 44a14 14 0 0 1 24 0" stroke="var(--fa)" stroke-width="2" stroke-dasharray="2 4"/>'
+'<g class="art-needle"><path d="M262 40V27" stroke="var(--dan)" stroke-width="2.6" stroke-linecap="round"/></g>'
+'<circle cx="262" cy="40" r="3" fill="var(--mu)"/>'
+'<path d="M398 178H120Q96 178 96 154V136" stroke="var(--t4)" stroke-width="14" stroke-linecap="round"/>'
+'<path d="M398 178H120Q96 178 96 154V136" stroke="var(--dan)" stroke-width="2.4" stroke-linecap="round" class="art-flow rev"/>'
+'<g class="art-float"><path d="M452 44l11 6.4v12.8L452 69.6l-11-6.4V50.4z" stroke="var(--war)" stroke-width="2.4"/><circle cx="452" cy="56.8" r="4" stroke="var(--war)" stroke-width="2.2"/></g>'
+'<g class="art-float f2"><path d="M470 128l9 5.2v10.4l-9 5.2-9-5.2v-10.4z" stroke="var(--inf)" stroke-width="2.2"/></g>'
+'<g class="art-float f3"><path d="M60 44l9 5.2v10.4L60 64.8l-9-5.2V49.2z" stroke="var(--acc)" stroke-width="2.2"/></g>'
+'<text x="176" y="26" fill="var(--fa)" font-size="10.5" font-family="Vazirmatn">PPR-20</text>'
+'<text x="196" y="140" fill="var(--fa)" font-size="10.5" font-family="Vazirmatn">GALV-1″</text>');
/* شیر فلکهٔ تنها با جریان ورودی/خروجی */
A.valve=()=>wrap('0 0 200 120',
 '<rect x="8" y="66" width="60" height="18" rx="9" fill="var(--t1)"/>'
+'<rect x="132" y="66" width="60" height="18" rx="9" fill="var(--t1)"/>'
+'<path d="M16 75H62" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" class="art-flow"/>'
+'<path d="M138 75H184" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" class="art-flow"/>'
+flange(62,58,34)+flange(129,58,34)
+'<path d="M74 58h52v34H74z" fill="var(--sur)" stroke="var(--line2)" stroke-width="3" stroke-linejoin="round"/>'
+'<path d="M100 58V40" stroke="var(--mu)" stroke-width="4" stroke-linecap="round"/>'
+'<g class="art-wheel"><circle cx="100" cy="30" r="17" stroke="var(--mu)" stroke-width="4"/>'
+'<path d="M100 13v34M83 30h34M88 18l24 24M112 18l-24 24" stroke="var(--mu)" stroke-width="2.4"/></g>'
+'<circle cx="100" cy="30" r="4.5" fill="var(--acc)"/>'
+'<circle cx="100" cy="75" r="6" fill="var(--t2)" class="art-pulse"/>');
/* سه‌راهی با جریان تقسیم‌شده */
A.tee=()=>wrap('0 0 200 130',
 '<rect x="10" y="76" width="180" height="20" rx="10" fill="var(--t1)"/>'
+'<path d="M20 86H180" stroke="var(--acc)" stroke-width="3" stroke-linecap="round" class="art-flow"/>'
+'<path d="M100 76V34" stroke="var(--t2)" stroke-width="18" stroke-linecap="round"/>'
+'<path d="M100 76V34" stroke="var(--inf)" stroke-width="2.6" stroke-linecap="round" class="art-flow rev"/>'
+flange(6,66,40)+flange(185,66,40)
+'<rect x="90" y="24" width="20" height="9" rx="3" fill="var(--line2)"/>'
+'<circle cx="100" cy="86" r="9" fill="var(--sur)" stroke="var(--line2)" stroke-width="3"/>'
+'<circle cx="100" cy="86" r="3.4" fill="var(--acc)" class="art-pulse"/>'
+'<g class="art-float"><path d="M158 34l9 5.2v10.4l-9 5.2-9-5.2V39.2z" stroke="var(--war)" stroke-width="2.2"/></g>');
/* زانویی ۹۰ درجه */
A.elbow=()=>wrap('0 0 160 130',
 '<path d="M22 40H86Q112 40 112 66V104" stroke="var(--t1)" stroke-width="24" stroke-linecap="round"/>'
+'<path d="M22 40H86Q112 40 112 66V104" stroke="var(--acc)" stroke-width="3.2" stroke-linecap="round" class="art-flow"/>'
+'<rect x="14" y="26" width="9" height="28" rx="3" fill="var(--line2)"/>'
+'<rect x="98" y="102" width="28" height="9" rx="3" fill="var(--line2)"/>'
+'<circle cx="112" cy="66" r="4" fill="var(--acc)" class="art-pulse"/>'
+'<g class="art-float f2"><path d="M52 92l8 4.6v9.2L52 110.4l-8-4.6v-9.2z" stroke="var(--inf)" stroke-width="2.2"/></g>');
/* فلنج و مهرهٔ شش‌گوش */
A.nut=()=>wrap('0 0 120 120',
 '<g class="art-float"><path d="M60 18l32 18.5v37L60 92 28 73.5v-37z" fill="var(--t3)" stroke="var(--war)" stroke-width="3" stroke-linejoin="round"/>'
+'<circle cx="60" cy="55" r="16" fill="var(--sur)" stroke="var(--war)" stroke-width="3"/>'
+'<circle cx="60" cy="55" r="7" stroke="var(--fa)" stroke-width="2" stroke-dasharray="3 4" class="art-wheel"/></g>'
+'<path d="M14 104h92" stroke="var(--line2)" stroke-width="3" stroke-linecap="round"/>');
/* گیج فشار */
A.gauge=()=>wrap('0 0 140 110',
 '<circle cx="70" cy="56" r="42" fill="var(--sur)" stroke="var(--line2)" stroke-width="4"/>'
+'<path d="M40 68a34 34 0 0 1 60 0" stroke="var(--bg2)" stroke-width="7" stroke-linecap="round"/>'
+'<path d="M40 68a34 34 0 0 1 16-26" stroke="var(--acc)" stroke-width="7" stroke-linecap="round"/>'
+'<path d="M84 42a34 34 0 0 1 16 26" stroke="var(--dan)" stroke-width="7" stroke-linecap="round"/>'
+'<g class="art-needle"><path d="M70 60V30" stroke="var(--tx)" stroke-width="3" stroke-linecap="round"/></g>'
+'<circle cx="70" cy="60" r="5" fill="var(--mu)"/>'
+'<rect x="58" y="96" width="24" height="10" rx="4" fill="var(--line2)"/>'
+'<path d="M70 96V88" stroke="var(--line2)" stroke-width="6"/>');
/* حالت خالی: لولهٔ بسته با شیر خاموش */
A.empty=()=>wrap('0 0 220 120',
 '<rect x="18" y="62" width="184" height="20" rx="10" fill="var(--bg2)"/>'
+flange(12,52,40)+flange(199,52,40)
+'<path d="M110 62V44" stroke="var(--line2)" stroke-width="5" stroke-linecap="round"/>'
+'<circle cx="110" cy="32" r="16" stroke="var(--line2)" stroke-width="4"/>'
+'<path d="M110 16v32M94 32h32" stroke="var(--line2)" stroke-width="2.6"/>'
+'<circle cx="110" cy="72" r="5" fill="var(--line2)" class="art-pulse"/>'
+'<path d="M46 72h22M152 72h22" stroke="var(--line2)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="4 6"/>');
A.get=(n,w)=>(A[n]||A.empty)(w);
TY.art=A;})();