{
let R; // data/rates.json: undefined while loading, null when it can't be read
const $=s=>document.querySelector(s),now=Date.now();
const fresh=()=>({type:'sliding',w:5,h:4,qty:1,quality:'economy',open:'single',temper:'tempered',glass:'clear',frame:'silver',mesh:false,doors:1,unknown:false,own:false});
let items=[fresh()],at=0,ids=0;
/* DRAWING. x, y, w, h in screen units; s = units per foot */
// back is what shows through the glass: the sea outside, or a plain room
let back='room';const TINT={tinted:'#0f2f50c4',frosted:'url(#g-frosted)',mirror:'url(#g-mirror)'};
const glass=(x,y,w,h,g)=>{if(w<=0||h<=0)return'';const id='c'+ids++,k=Math.min(w,h);let o=bar(x,y,w,h,`url(#g-${back})`)+(TINT[g]?bar(x,y,w,h,TINT[g]):'');
if(g!=='frosted')o+=`<clipPath id="${id}"><rect x="${x}" y="${y}" width="${w}" height="${h}"/></clipPath><g clip-path="url(#${id})" fill="#fff"><path opacity=".2" d="M${x+w*.2+k*.5} ${y}h${k*.3}L${x+w*.2-k*.2} ${y+h}h${-k*.3}Z"/><path opacity=".13" d="M${x+w*.2+k*.92} ${y}h${k*.1}L${x+w*.2+k*.22} ${y+h}h${-k*.1}Z"/></g>`;return o};
const frame=(x,y,w,h,t,m)=>`<path fill="url(#m-${m})" stroke="#14191b" stroke-opacity=".55" stroke-width=".7" fill-rule="evenodd" d="M${x} ${y}h${w}v${h}h${-w}ZM${x+t} ${y+t}v${h-2*t}h${w-2*t}v${2*t-h}Z"/>`;
const bar=(x,y,w,h,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
function draw(i,x,y,w,h,s){const m=`url(#m-${i.frame})`,g=i.glass,t=Math.max(1.6,Math.min(s*.17,8,w/7,h/7)),k=i.type,dark=k==='front'||k==='railing'?'#59646a':i.frame==='black'?'#a7b0b4':'#23282a';let o='';back=k==='partition'||k==='front'||k==='door'?'room':'sea';
const cells=(n,f)=>{const c=w/n;for(let j=0;j<n;j++)f(x+j*c,c,j)};
if(k==='sliding'){const n=i.w>=9?4:i.w>=6.6?3:2,c=(w-2*t)/n;o+=bar(x,y,w,h,'#1c211f');for(let j=0;j<n;j++){const a=x+t+j*c-(j%2?t*.35:0),b=c+(j%2?t*.35:0);o+=glass(a+t*.7,y+t*1.7,b-t*1.4,h-t*3.4,g);if(i.mesh&&j===n-1)o+=bar(a,y+t,b,h-2*t,'url(#mesh)');o+=frame(a,y+t,b,h-2*t,t*.75,i.frame)+bar(j%2?a+t*.2:a+b-t*.55,y+h/2-h*.06,t*.35,h*.12,dark)}return o+frame(x,y,w,h,t,i.frame)}
if(k==='fixed'){const n=Math.max(1,Math.ceil(i.w/4.5)),r=i.h>6?2:1;o+=glass(x,y,w,h,g);cells(n,(a,c,j)=>{if(j)o+=bar(a-t/2,y,t,h,m)});if(r>1)o+=bar(x,y+h*.28,w,t,m);return o+frame(x,y,w,h,t,i.frame)}
if(k==='hinged'){const n=i.open==='double'?2:1;cells(n,(a,c,j)=>{o+=glass(a,y,c,h,g);if(i.mesh)o+=bar(a,y,c,h,'url(#mesh)');if(j)o+=bar(a-t*.7,y,t*1.4,h,m);o+=frame(a+t*.6,y+t*.6,c-t*1.2,h-t*1.2,t,i.frame);const l=j%2;o+=bar(l?a+t*.9:a+c-t*1.4,y+h*.46,t*.5,h*.13,dark);for(const v of[.16,.8])o+=bar(l?a+c-t*.9:a+t*.2,y+h*v,t*.7,t*1.3,dark)});return o+frame(x,y,w,h,t*.8,i.frame)}
if(k==='door'){cells(leaves(i.w),(a,c,j)=>{const d=h*.62,l=j%2;o+=bar(a,y,c,h,m)+glass(a+t*1.9,y+t*1.9,c-t*3.8,d-t*1.9,g)+`<rect x="${a+t*1.9}" y="${y+d+t*1.2}" width="${c-t*3.8}" height="${h-d-t*3.1}" fill="#000" fill-opacity=".1" stroke="#000" stroke-opacity=".45" stroke-width=".8"/><rect x="${a}" y="${y}" width="${c}" height="${h}" fill="none" stroke="#14191b" stroke-opacity=".6" stroke-width=".8"/>`+bar(l?a+t*.7:a+c-t*1.2,y+h*.45,t*.5,h*.14,dark)});return o+frame(x,y,w,h,t*.6,i.frame)}
if(k==='partition'||k==='front'){const n=Math.max(1,i.doors,Math.ceil(i.w/3.8)),p=k==='partition',d=Math.min(i.doors,n),f0=Math.floor((n-d)/2);o+=glass(x,y,w,h,g);
cells(n,(a,c,j)=>{const dr=j>=f0&&j<f0+d,top=h>7.4*s?h-7*s:0;
if(p){if(j)o+=bar(a-t/2,y,t,h,m);if(!dr)o+=bar(a,y+h*.68,c,t,m);if(dr){if(top)o+=bar(a,y+top-t,c,t,m);o+=frame(a+t*.5,y+top,c-t,h-top,t*.9,i.frame)}}
else{if(j)o+=bar(a-.7,y,1.4,h,'#e8f3f1')+bar(a+.7,y,.7,h,'#33464a');if(dr){if(top)o+=bar(a,y+top,c,1.2,'#33464a');for(const b of[y+top,y+h-t*1.3])o+=bar((j-f0)%2?a+c-t*3.4:a,b,t*3.4,t*1.3,'url(#m-silver)')}}
if(dr){const l=(j-f0)%2;o+=`<rect x="${l?a+t*1.9:a+c-t*2.7}" y="${y+top+(h-top)*.3}" width="${t*.8}" height="${(h-top)*.4}" rx="${t*.4}" fill="${p&&i.frame!=='black'?'#23282a':'url(#m-silver)'}" stroke="#14191b" stroke-width=".5"/>`}});
return o+(p?frame(x,y,w,h,t,i.frame):bar(x,y,w,t*.6,'url(#m-silver)')+bar(x,y+h-t*.5,w,t*.5,'url(#m-silver)')+`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#33464a" stroke-width="1"/>`)}
if(k==='railing'){const n=Math.max(1,Math.ceil(i.w/4));cells(n,(a,c)=>{o+=glass(a+t*.4,y+t,c-t*.8,h-t*1.5,g)+`<rect x="${a+t*.4}" y="${y+t}" width="${c-t*.8}" height="${h-t*1.5}" fill="none" stroke="#33464a" stroke-width=".7"/>`;for(const v of[.18,.72])o+=bar(a+c*v,y+h-t*2.6,t*1.3,t*2.6,'url(#m-silver)')});return o+`<rect x="${x-t*.4}" y="${y}" width="${w+t*.8}" height="${t*1.25}" rx="${t*.6}" fill="url(#m-silver)" stroke="#14191b" stroke-opacity=".6" stroke-width=".7"/>`}
const b=Math.min(h*.14,s*1.1),n=Math.max(4,Math.round(i.h*2.6)),c=(h-b)/n;for(let j=0;j<n;j++)o+=bar(x+t*.8,y+b+j*c,w-t*1.6,c,'url(#m-silver)')+bar(x+t*.8,y+b+j*c+c*.72,w-t*1.6,c*.28,'#14191b66');
return o+bar(x,y+b,t*.8,h-b,'#59646a')+bar(x+w-t*.8,y+b,t*.8,h-b,'#59646a')+`<rect x="${x-t*.3}" y="${y}" width="${w+t*.6}" height="${b}" fill="url(#m-silver)" stroke="#14191b" stroke-opacity=".7" stroke-width=".8"/>`+bar(x,y+h-t,w,t,'#59646a')}
const show=i=>i.unknown||!sized(i)?{...i,w:WORK[i.type].w,h:WORK[i.type].h}:i;
const HUNG={sliding:1,fixed:1,hinged:1};
function wall(){const b=$('#stg'),W=b.clientWidth,H=b.clientHeight;if(!W)return;ids=0;const fl=H<260?50:64,st=Math.max(0,Math.min(at-2,items.length-5)),v=items.slice(st,st+5).map(show),gap=Math.min(40,W*.05),pl=Math.max(14,W*.05),
sum=v.reduce((a,i)=>a+i.w,0),top=Math.max(8,...v.map(i=>HUNG[i.type]&&i.h<7?7:i.h)),s=Math.max(.5,Math.min((W-2*pl-gap*(v.length-1))/sum,(H-fl-14)/top,90)),fy=H-fl,dy=fy-7*s,eye=(fy-5.2*s)/H,sk=Math.max(3,s*.3);
b.style.setProperty('--fl',fl+'px');let x=(W-sum*s-gap*(v.length-1))/2,o=`<defs><linearGradient id="g-sea" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="0" y2="${fy}">${[[0,'#7fb0d6'],[eye,'#dcebf3'],[eye,'#3f86a6'],[eye+.16,'#5fa9b8'],[eye+.3,'#a9d3cf'],[eye+.33,'#e6d9b8'],[1,'#cdb88c']].map(([a,c])=>`<stop offset="${Math.max(0,Math.min(1,a*H/fy))}" stop-color="${c}"/>`).join('')}</linearGradient></defs>`
+bar(0,fy-sk,W,sk,'#fff')+bar(0,fy-sk,W,1,'#0c234033')+`<path d="M0 ${dy}H${W}" stroke="#0c2340" stroke-dasharray="2 7" stroke-linecap="round" stroke-width="2" opacity=".5"/>`+(dy>22&&!(x<150&&v.some((i,j)=>i.h>7&&x+v.slice(0,j).reduce((a,k)=>a+k.w*s+gap,0)<150))?`<text class="dh" x="${pl}" y="${dy-8}">7 ft, door height</text>`:'');
v.forEach((i,j)=>{const n=st+j,w=i.w*s,h=i.h*s,y=fy-(HUNG[i.type]&&i.h<7?7*s:h),r=items[n],on=n===at,mid=Math.max(66,Math.min(W-66,x+w/2)),full=w>104||items.length===1,c=on?' class="on"':'',lab=r.unknown?'To be measured':!sized(r)?'Size needed':fmt(r.w)+' × '+fmt(r.h);
o+=`<g data-i="${n}"${r.unknown||!sized(r)?' opacity=".45"':''}><rect x="${x+s*.09}" y="${y+s*.13}" width="${w}" height="${Math.min(h,fy-y-s*.13)}" fill="#0c2340" opacity=".2"/>${draw(i,x,y,w,h,s)}<rect x="${x-gap/2}" y="0" width="${w+gap}" height="${H}" fill="#fff" fill-opacity="0"/></g>`;
if(on&&items.length>1)o+=bar(x,fy,w,4,'#f4f6f8');
o+=full?`<text x="${mid}" y="${fy+27}" text-anchor="middle"${c}>${lab}</text>`+(r.qty>1?`<text x="${mid}" y="${fy+45}" text-anchor="middle"${c}>${r.qty} of these</text>`:''):`<text x="${x+w/2}" y="${fy+27}" text-anchor="middle"${c}>${n+1}</text>`;x+=w+gap});
b.innerHTML=`<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Drawing of your openings, to scale against a 7 foot door height">${o}</svg>`}
/* CONTROLS */
const radio=(o,n,f)=>$('#'+n).innerHTML=Object.keys(o).map(k=>`<label><input type="radio" name="${n}" value="${k}">${f(o[k],k)}</label>`).join('');
radio(WORK,'ty',t=>`<span>${t.n}</span>`);for(const[o,n]of[[QUALITY,'qs'],[OPEN,'os'],[TEMPER,'ts']])radio(o,n,t=>`<b>${t}</b><span></span>`);for(const[o,n,p]of[[GLASS,'gs','glass'],[FRAME,'fs','frame']])radio(o,n,(t,k)=>`<span class="${p}-${k}">${t}</span>`);
const num=v=>{v=v.trim().replace(',','.');return v===''?0:/^\d*\.?\d+$|^\d+\.$/.test(v)?+v:NaN};
const put=(a,v)=>{const t=Math.round(v*12);$('#'+a+'f').value=v?Math.floor(t/12):'';$('#'+a+'i').value=v?t%12:''};
const some=(n,w)=>n+' '+w+(n===1?'':'s'),lk=n=>(n/1e5).toFixed(2).replace(/\.?0+$/,''),lakh=([a,b])=>a<1e5?'':`That’s ${lk(a)}${b>a?' to '+lk(b):''} lakh. `;
const why=()=>{const i=items.find(i=>!i.unknown);if(!i)return'Send what you know and we’ll arrange a visit.';if(items.length>1)return'These don’t have a set price yet. Send the list and we’ll reply on WhatsApp.';
const t=WORK[i.type],plain=perFoot({...i,glass:'clear',frame:'silver',mesh:false},R)!==null,g=plain&&perFoot({...i,glass:'clear'},R)!==null;return(!plain?'This work doesn’t':g?GLASS[i.glass]+' glass doesn’t':'Powder coated frames don’t')+' have a set price yet. Send your choices and we’ll reply on WhatsApp.'};
const note=e=>`<b>Fitting is included. Transport is extra.</b> ${lakh(e.total)}${e.rest?`This covers ${some(e.priced,'piece')}. We’ll price the other ${e.rest===1?'one':e.rest} for you. `:''}${items.some(i=>fittings(i,R))?'Door handles, locks and hinges aren’t in this price. ':''}${e.total[1]>e.total[0]?'The range is for 0.9mm to 1.2mm aluminium. ':''}The final price comes after we measure.`;
const words=e=>({wait:()=>['Loading prices','One moment.','Estimated price'],price:()=>[about(e.total),note(e),'Estimated price'],
incomplete:()=>['Enter a width and height','The price appears once every opening has a size.','Estimated price'],
visit:()=>['Let’s price this one properly','A job this size gets its own quotation after a site visit. Send us the list below.','Large job'],
quote:()=>[items.every(i=>i.unknown)?'We’ll measure, then price it':'We’ll send you a quotation',why(),'Your request'],
off:()=>['Send this for a quotation','We’ll reply on WhatsApp with a price.','Your request']})[e.kind]();
let est;
function paint(){est=estimate(items,R,now);if(R===undefined&&est.kind==='off')est.kind='wait';const i=items[at],t=WORK[i.type],[big,small,head]=words(est),many=items.length>1;
if(est.kind==='off')$('#in').textContent='Pick the work and enter your sizes. The finished list comes to us on WhatsApp, and we’ll reply with a price.';
$('#eh').textContent=many?`Opening ${at+1} of ${items.length}`:'What needs fitting?';$('#rm').hidden=!many;
$('#fg').hidden=!t.glass;$('#ff').hidden=!t.frame;$('#mw').hidden=!t.mesh;$('#qf').hidden=!t.quality;$('#of').hidden=!t.open;$('#tf').hidden=!t.temper;$('#gs').querySelector('[value=mirror]').parentNode.hidden=!!t.thick;$('#dw').hidden=!t.doors;$('#dm').hidden=i.unknown;$('#do').textContent=i.doors;
$('#oddw').textContent=!i.unknown&&odd(i)?`${fmt(i.w)} by ${fmt(i.h)} is unusual for this. If you measured in inches, use the inches boxes.`:'';
const p=`<p class="pt">${head}</p><p class="bg">${big}</p><p>${small}</p>`;if($('#pr').innerHTML!==p)$('#pr').innerHTML=p;
$('#qs').querySelectorAll('input').forEach(x=>x.parentNode.hidden=hid().includes(x.value));$('#li').hidden=!many;$('#li').innerHTML=!many?'':items.map((r,n)=>`<li><button type="button" data-i="${n}"${many&&n===at?' aria-current="true"':''}><b>${many?n+1+'. ':''}${WORK[r.type].n}${r.qty>1?', '+r.qty+' of them':''}</b><span>${r.unknown?'To be measured':sized(r)?fmt(r.w)+' × '+fmt(r.h):'Size needed'}</span></button></li>`).join('');
$('#ad').hidden=items.length>=12;
$('#sm').innerHTML=`<p class="pt">${items.length===1?'1 opening type':items.length+' opening types'}, ${est.count} ${est.count===1?'piece':'pieces'}${est.area?', about '+Math.round(est.area).toLocaleString('en-US')+' sq ft':''}</p><p class="bg">${big}</p>${est.rest?`<p>Covers ${est.priced} of ${est.count} pieces. We’ll price the rest for you.</p>`:''}`;
$('#pbp').innerHTML=(est.kind==='price'?about(est.total):{wait:'Loading prices',incomplete:'Size needed',quote:'Priced by our team',visit:'Priced after a visit',off:'Ask for a quotation'}[est.kind]);
const ok=est.kind==='price'&&priced(i,R),each={qs:'quality',os:'open',ts:'temper'};
for(const g in each)$('#'+g).querySelectorAll('label').forEach(l=>{l.querySelector('span').textContent=ok?about(tidy(exact({...i,qty:1,[each[g]]:l.querySelector('input').value},R))):''});
document.querySelectorAll('.qn').forEach(n=>n.hidden=!(ok&&i.qty>1));
wall()}
// a quality the business has switched off is never offered
const hid=()=>R&&Array.isArray(R.hide)&&R.hide.length<4?R.hide:[],shown=()=>items.forEach(i=>{if(hid().includes(i.quality))i.quality=Object.keys(QUALITY).find(k=>!hid().includes(k))});
function load(){shown();const i=items[at];$(`[name=ty][value=${i.type}]`).checked=true;$(`[name=gs][value=${i.glass}]`).checked=true;$(`[name=fs][value=${i.frame}]`).checked=true;$('#me').checked=i.mesh;for(const[g,v]of[['qs',i.quality],['os',i.open],['ts',i.temper]])$(`[name=${g}][value=${v}]`).checked=true;$('#uk').checked=i.unknown;$('#q').value=i.qty;
put('w',i.w);put('h',i.h);paint()}
const go=n=>{at=n;load()};
const jump=()=>{$('#eh').focus({preventScroll:true});if(matchMedia('(max-width:1000px)').matches)$('#eh').scrollIntoView()};
$('#ty').onchange=e=>{const i=items[at];i.type=e.target.value;if(WORK[i.type].thick&&i.glass==='mirror')i.glass='clear';if(!i.own){i.w=i.type==='hinged'&&i.open==='double'?4:WORK[i.type].w;i.h=WORK[i.type].h}load()};
$('#qs').onchange=e=>{items[at].quality=e.target.value;paint()};$('#os').onchange=e=>{const i=items[at];i.open=e.target.value;if(!i.own)i.w=i.open==='double'?4:2.5;load()};$('#ts').onchange=e=>{items[at].temper=e.target.value;paint()};$('#gs').onchange=e=>{items[at].glass=e.target.value;paint()};$('#fs').onchange=e=>{items[at].frame=e.target.value;paint()};
$('#me').onchange=e=>{items[at].mesh=e.target.checked;paint()};$('#uk').onchange=e=>{items[at].unknown=e.target.checked;paint()};
$('#dm').oninput=()=>{const i=items[at],v=a=>{const n=num($('#'+a+'f').value)+num($('#'+a+'i').value)/12;return n<=200?n:NaN};i.w=v('w');i.h=v('h');i.own=true;paint()};
$('#dm').addEventListener('focusin',e=>e.target.select&&e.target.select());
const qty=(n,w)=>{items[at].qty=Math.max(1,Math.min(999,n||1));if(w)$('#q').value=items[at].qty;paint()};
$('#q').oninput=e=>qty(parseInt(e.target.value,10));$('#q').onblur=()=>qty(items[at].qty,1);$('#qm').onclick=()=>qty(items[at].qty-1,1);$('#qp').onclick=()=>qty(items[at].qty+1,1);
const drs=n=>{items[at].doors=Math.max(0,Math.min(6,n));paint()};$('#dn').onclick=()=>drs(items[at].doors-1);$('#dp').onclick=()=>drs(items[at].doors+1);
$('#ad').onclick=()=>{const{glass,frame,quality,mesh}=items[at];items.push({...fresh(),glass:glass==='mirror'?'clear':glass,frame,quality,mesh});go(items.length-1);jump()};
$('#rm').onclick=()=>{items.splice(at,1);go(Math.min(at,items.length-1));jump()};
$('#li').onclick=e=>{const b=e.target.closest('[data-i]');if(b){go(+b.dataset.i);jump()}};$('#stg').onclick=e=>{const b=e.target.closest('[data-i]');if(b)go(+b.dataset.i)};
/* small screens: the drawing sits just above the size boxes */
const mq=matchMedia('(max-width:1000px)'),place=()=>mq.matches?$('#sl').after($('#stg')):$('.er').prepend($('#stg'));mq.onchange=place;place();
new ResizeObserver(wall).observe($('#stg'));
/* SEND */
const f=$('#ef'),d=new Date();d.setDate(d.getDate()+1);$('#ed').min=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
$('#ed').oninput=e=>e.target.setCustomValidity(e.target.value&&new Date(e.target.value+'T00:00').getDay()===5?'We are closed on Fridays. Please choose another day.':'');
f.onsubmit=e=>{e.preventDefault();if(est.kind==='incomplete'){go(items.findIndex(i=>!i.unknown&&!sized(i)));$('#sf').scrollIntoView();$('#oddw').textContent='Enter a width and height, or tick “I don’t know the size yet”.';$('#wf').focus({preventScroll:true});return}
const m=message(items,est,R,[...new FormData(f)]),u='https://wa.me/923442502598?text='+encodeURIComponent(m);$('#em').textContent=m;$('#ew').href=u;open(u,'_blank','noopener');f.hidden=true;f.style.display='none';$('#ok').hidden=false;$('#ok').focus()};
$('#eb').onclick=()=>{$('#ok').hidden=true;f.hidden=false;f.style.display='';$('#en').focus()};
load();
fetch('data/rates.json',{cache:'no-cache'}).then(r=>r.ok?r.json():null).catch(()=>null).then(r=>{R=r;load()});
}
