/* Price calculation. No page code here, so it can be tested on its own. Rates come from data/rates.json, explained in README.md */
// prices switch off this many days after the file's "checked" date
const DAYS=45;
// which extra in rates.json each choice uses; null means no extra cost
const GLASSX={clear:null,mirror:'oneWayMirror',tinted:'tinted',frosted:'frosted'},FRAMEX={silver:null,white:null,brown:null,bronze:null,black:'powderCoating',powder:'powderCoating'};
const WORK={
sliding:{n:'Sliding window',w:5,h:4,max:[20,8],glass:1,frame:1,mesh:1,quality:1},
fixed:{n:'Fixed window',w:4,h:4,max:[20,12],glass:1,frame:1,quality:1},
hinged:{n:'Openable window',w:2.5,h:4,max:[12,7],glass:1,frame:1,mesh:1,open:1},
door:{n:'Aluminium door',w:3,h:7,max:[14,10],glass:1,frame:1},
partition:{n:'Office partition',w:12,h:8,max:[60,12],glass:1,frame:1,doors:1},
front:{n:'12mm glass front',w:10,h:8,max:[60,12],glass:1,thick:1,temper:1,doors:1},
railing:{n:'Glass railing',w:10,h:3.5,max:[80,5],glass:1,thick:1},
shutter:{n:'Roller shutter',w:9,h:8,max:[25,14]}};
const GLASS={clear:'Clear',tinted:'Tinted',frosted:'Frosted',mirror:'One-way mirror'},FRAME={silver:'Silver',white:'White',brown:'Brown',bronze:'Champagne / bronze',black:'Black',powder:'Other colours'},QUALITY={economy:'Economy',deluxe:'Deluxe',box:'Box',colorbox:'Color Box'},COATED={black:'black powder coated',powder:'other colour, powder coated'},OPEN={single:'Single',double:'Double'},TEMPER={tempered:'Tempered',plain:'Not tempered'};
const leaves=w=>Math.max(1,Math.ceil(w/3.6));
const fmt=x=>{const t=Math.round(x*12),f=Math.floor(t/12),i=t%12;return[f?f+' ft':'',i?i+' in':''].filter(Boolean).join(' ')||'0 ft'};
const num1=n=>(Math.round(n*10)/10).toLocaleString('en-US'),rs=n=>'Rs '+n.toLocaleString('en-US');
const pos=n=>Number.isFinite(n)&&n>0,rate=n=>n===null||pos(n),extra=n=>n===null||Number.isFinite(n)&&n>=0;
// true when the file is usable; an unconfirmed file, a missing or mistyped number or a stale date switches prices off.
function ratesOk(R,now){try{
const age=(now-new Date(R.checked+'T00:00').getTime())/864e5,all=(names,o,f)=>names.every(k=>f(o[k])),Q=Object.keys(QUALITY),L=R.rules;
return R.confirmed===true&&Number.isFinite(age)&&age>-2&&age<=DAYS&&rate(R.windows.economy.standard)&&all(['deluxe','box','colorbox'],R.windows,q=>rate(q.mm09)&&rate(q.mm12)&&(q.mm09===null)===(q.mm12===null)&&(q.mm09===null||q.mm09<=q.mm12))&&all(Object.keys(OPEN),R.openable,rate)&&all(Object.keys(TEMPER),R.glass12,rate)&&all(['door','partition','railing','shutter'],R.otherWork,rate)&&all(['oneWayMirror','flyMesh','tinted','frosted','front12Tinted','front12Frosted','powderCoating'],R.extras,extra)&&all(['door','partition','front'],R.doorFittings,extra)&&all(['smallSide','maxSquareFeet','maxPieces'],L,pos)&&['higher','any','both'].includes(L.smallRule)&&Array.isArray(R.hide)&&R.hide.every(k=>Q.includes(k))&&Q.some(k=>!R.hide.includes(k))}catch{return false}}
const sized=i=>i.w>0&&i.h>0;
const odd=i=>{const m=WORK[i.type].max;return!i.unknown&&sized(i)&&(i.w>m[0]||i.h>m[1]||i.w<1||i.h<1)};
// feet charged for one piece: its area, or its outline when small
function billed(i,L){const area=i.w*i.h,run=2*(i.w+i.h),a=i.w<L.smallSide,b=i.h<L.smallSide,r=L.smallRule;
return(r==='both'?a&&b:r==='any'?a||b:(a||b)&&run>=area)?{feet:run,unit:'running ft'}:{feet:area,unit:'sq ft'}}
// rupees per foot for these choices as [low, high], or null when any part has no rate. Low is 0.9mm aluminium, high is 1.2mm
function perFoot(i,R){const t=WORK[i.type],x=k=>k?R.extras[k]:0,w=t.quality&&R.windows[i.quality],p=[t.quality?0:t.open?R.openable[i.open]:t.temper?R.glass12[i.temper]:R.otherWork[i.type]];
if(t.thick)p.push(i.glass==='mirror'?null:x({tinted:'front12Tinted',frosted:'front12Frosted'}[i.glass]));else if(t.glass)p.push(x(GLASSX[i.glass]));if(t.frame)p.push(x(FRAMEX[i.frame]));if(t.mesh&&i.mesh)p.push(R.extras.flyMesh);
const base=!w?[0,0]:'standard'in w?[w.standard,w.standard]:[w.mm09,w.mm12];if([...p,...base].some(n=>n===null))return null;const add=p.reduce((a,b)=>a+b,0);return base.map(n=>n+add)}
const priced=(i,R)=>!i.unknown&&sized(i)&&perFoot(i,R)!==null;
// doors that need handles, locks and hinges in one piece, and their price: 0 when included, null when there is no rate
const doors=i=>i.type==='door'?leaves(i.w):WORK[i.type].doors?i.doors:0,fit=(i,R)=>doors(i)?R.doorFittings[i.type]:0;
const exact=(i,R)=>perFoot(i,R).map(n=>(n*billed(i,R.rules).feet+(fit(i,R)||0)*doors(i))*i.qty);
const step=n=>n<1e5?500:1e3,near=n=>Math.max(step(n),Math.round(n/step(n))*step(n));
const tidy=([a,b])=>[near(a),near(b)];
// kind: price | incomplete | visit (large job) | quote (nothing here has a rate) | off (rates unusable). rest = pieces with no price
function estimate(items,R,now){
let area=0,count=0,low=0,high=0,rest=0,n=0;
for(const i of items){count+=i.qty;if(!i.unknown&&sized(i))area+=i.w*i.h*i.qty}
const o={area,count};
if(items.some(i=>!i.unknown&&!sized(i)))return{...o,kind:'incomplete'};
if(!ratesOk(R,now))return{...o,kind:'off'};
if(area>R.rules.maxSquareFeet||count>R.rules.maxPieces)return{...o,kind:'visit'};
for(const i of items)if(priced(i,R)){const[a,b]=exact(i,R);low+=a;high+=b;n+=i.qty}else rest+=i.qty;
return n?{...o,kind:'price',rest,priced:n,total:tidy([low,high])}:{...o,kind:'quote'}}
const about=([a,b])=>b>a?rs(a)+' to '+b.toLocaleString('en-US'):'About '+rs(a);
const spec=i=>{const t=WORK[i.type],p=[];if(t.quality)p.push(QUALITY[i.quality]+' quality');if(t.open)p.push(OPEN[i.open]+' openable');if(t.temper)p.push(TEMPER[i.temper]);if(t.glass)p.push(GLASS[i.glass].toLowerCase()+(t.thick?' 12mm glass':' glass'));if(t.frame)p.push((COATED[i.frame]||FRAME[i.frame].toLowerCase())+' frame');if(t.mesh&&i.mesh)p.push('fly mesh');if(t.doors)p.push(i.doors===1?'1 door':i.doors?i.doors+' doors':'no door');const s=p.join(', ');return s.charAt(0).toUpperCase()+s.slice(1)};
const size=i=>i.unknown?'size to be measured':fmt(i.w)+' x '+fmt(i.h);
// true when the price shown leaves the door fittings out
const fittings=(i,R)=>priced(i,R)&&fit(i,R)===null;
function message(items,e,R,who){const L=['Estimate request from the website'],show=e.kind==='price';L.push('');
items.forEach((i,n)=>{L.push(`${n+1}. ${WORK[i.type].n}, ${size(i)}, quantity ${i.qty}`);const s=spec(i);if(s)L.push('   '+s);
if(show)if(priced(i,R)){const b=billed(i,R.rules);L.push(`   Priced on ${num1(b.feet)} ${b.unit} each`);if(fittings(i,R))L.push('   Door handles, locks and hinges not priced')}else L.push('   No price shown');
if(odd(i))L.push('   Unusual size, please check')});
L.push('');if(e.area)L.push(`Total area: about ${Math.round(e.area).toLocaleString('en-US')} sq ft`);
L.push(show?`Estimate shown${e.rest?` for ${e.priced} of ${e.count} pieces`:''}: ${about(e.total)}`:e.kind==='visit'?'No price shown: large job, site visit needed':'No price shown: quotation needed');
if(show)L.push('Fitting included, transport extra','Rates dated '+R.checked);L.push('Sizes are from the customer. Measure before quoting.','');
for(const[k,v]of who)if(v.trim())L.push(k+': '+v.trim());return L.join('\n')}
if(typeof module!=='undefined')module.exports={DAYS,WORK,GLASS,FRAME,QUALITY,OPEN,TEMPER,estimate,ratesOk,message,fmt,odd,about,spec,leaves,billed,exact,perFoot,priced,fittings};
