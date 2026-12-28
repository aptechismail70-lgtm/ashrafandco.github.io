{
const $=s=>document.querySelector(s),R=document.documentElement,nav=$('#nav'),menu=$('#menu');
// background textures arrive after the page itself is ready
if(document.readyState==='complete')R.classList.add('r');else addEventListener('load',()=>R.classList.add('r'));
const set=o=>{nav.classList.toggle('open',o);menu.setAttribute('aria-expanded',o);menu.textContent=o?'Close':'Menu'};
menu.onclick=()=>set(!nav.classList.contains('open'));nav.onclick=e=>{if(e.target.tagName==='A')set(false)};
addEventListener('keydown',e=>{if(e.key==='Escape'&&nav.classList.contains('open')){set(false);menu.focus()}});
R.classList.add('js');
// opening window: drag, tap or arrow keys
const wn=$('#wn');
if(wn){const op=wn.querySelector('.op'),mv=wn.querySelector('.mv');let x=.9,on=false,sx,s0,moved;
const put=v=>{x=Math.min(1,Math.max(0,v));wn.classList.add('used');wn.style.setProperty('--x',x);const n=Math.round(x*100);mv.setAttribute('aria-valuenow',n);mv.setAttribute('aria-valuetext',n?n+'% open':'Closed')};
op.onpointerdown=e=>{if(e.button)return;on=true;moved=false;sx=e.clientX;s0=x=+getComputedStyle(wn).getPropertyValue('--x')||0};
addEventListener('pointermove',e=>{if(!on)return;const d=e.clientX-sx;if(!moved&&Math.abs(d)<5)return;if(!moved){moved=true;wn.classList.add('drag');try{op.setPointerCapture(e.pointerId)}catch{}}put(s0+d/(op.clientWidth*.48))});
const end=e=>{if(!on)return;on=false;wn.classList.remove('drag');if(!moved&&e.type==='pointerup')put(x>.5?0:1)};addEventListener('pointerup',end);addEventListener('pointercancel',end);
// the view shifts a little with the mouse, as it does when you move your head at a real window
op.addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;const r=op.getBoundingClientRect();op.style.setProperty('--px',((e.clientX-r.left)/r.width-.5).toFixed(3));op.style.setProperty('--py',((e.clientY-r.top)/r.height-.5).toFixed(3))});
mv.onkeydown=e=>{const k={ArrowRight:.1,ArrowUp:.1,ArrowLeft:-.1,ArrowDown:-.1}[e.key];if(k)put(x+k);else if(e.key==='Home')put(0);else if(e.key==='End')put(1);else if(e.key===' '||e.key==='Enter')put(x>.5?0:1);else return;e.preventDefault()};
const pick=()=>{const v={};wn.querySelectorAll('input:checked').forEach(i=>{wn.dataset[i.name]=v[i.name]=i.value});$('#ask').href='contact.html?w='+encodeURIComponent('Sliding window, '+v.frame+' frame, '+v.glass+' glass')};wn.querySelectorAll('input').forEach(i=>i.onchange=pick);pick()}
// services: pointing at, focusing or tapping a name shows its photo
const sl=$('#sl');if(sl){const on=l=>sl.querySelectorAll('li').forEach(x=>{const y=x===l;x.classList.toggle('on',y);x.querySelector('button').setAttribute('aria-expanded',y)});sl.querySelectorAll('li').forEach(l=>{const t=l.querySelector('button');t.onclick=()=>on(l);t.onpointerenter=e=>{if(e.pointerType==='mouse')on(l)}})}
// opening film: loads after the page, never with reduced motion or data saving. data/hero.json names it; without one the still picture stays
const hv=$('#hv'),vp=$('#vp');
if(hv){const calm=matchMedia('(prefers-reduced-motion:reduce)').matches||navigator.connection&&navigator.connection.saveData;
const film=(src,still)=>{if(still)hv.poster=still;if(calm)return;hv.src=src;hv.play().then(()=>vp.hidden=false,()=>{})},go=()=>{
fetch('data/hero.json',{cache:'no-cache'}).then(r=>r.ok?r.json():{}).then(h=>{if(/^[0-9a-f]{8}$/.test(h.video))film('hero/hero.mp4?v='+h.video,'hero/hero-video.webp?v='+h.video)}).catch(()=>{});
};const wait=()=>setTimeout(go,R.classList.contains('first')?1500:200);document.readyState==='complete'?wait():addEventListener('load',wait);
vp.onclick=()=>{const p=hv.paused;p?hv.play():hv.pause();vp.textContent=p?'Pause video':'Play video'}}
// captions changed in the admin panel; without the file, the words in the page stay
if($('[data-cap]'))addEventListener('load',()=>fetch('data/photos.json',{cache:'no-cache'}).then(r=>r.ok?r.json():[]).then(l=>l.forEach(p=>{if(typeof p.caption==='string'&&p.caption)document.querySelectorAll('[data-cap="'+CSS.escape(p.id)+'"]').forEach(e=>{if(e.textContent!==p.caption)e.textContent=p.caption})})).catch(()=>{}));
// pictures added in the admin panel (data/gallery.json, newest first) go before the fixed ones. Without any, the page stays as it is
const pj=$('#pj');
if(pj)fetch('data/gallery.json',{cache:'no-cache'}).then(r=>r.ok?r.json():[]).then(l=>{
const seen=new Set(),add=l.filter(p=>p&&/^img\/added\/[0-9a-f]{10}\.webp$/.test(p.file)&&!seen.has(p.file)&&seen.add(p.file)&&['900x1200','1200x900','1000x1000'].includes(p.w+'x'+p.h)&&typeof p.caption==='string'&&p.caption.trim().length>1&&p.caption.length<61).slice(0,24).map(p=>{
const b=document.createElement('button'),i=new Image(p.w,p.h),c=document.createElement('span');i.loading='lazy';i.alt='';i.src=p.file;c.className='cap';c.textContent=p.caption;b.style.setProperty('--r',(p.w/p.h).toFixed(3));b.append(i,c);i.onerror=()=>{b.remove();rows([...pj.querySelectorAll('button')])};return b});
if(add.length)rows([...add,...pj.querySelectorAll('button')])}).catch(()=>{});
// fills rows of about the same height; a short last row keeps that height instead of stretching
const rows=l=>{const ratio=b=>+b.style.getPropertyValue('--r'),all=[];let row=[],w=0;
for(const b of l){const r=ratio(b);if(row.length&&Math.abs(w-3.4)<=Math.abs(w+r-3.4)){all.push([row,w]);row=[];w=0}row.push(b);w+=r}
if(row.length)all.push([row,w]);
pj.classList.add('more');pj.replaceChildren(...all.map(([row,w])=>{const d=document.createElement('div');d.className='rr';d.append(...row);if(w<2.6){const s=document.createElement('i');s.style.setProperty('--r',(3.4-w).toFixed(3));d.append(s)}return d}))};
const wish=q=>{const w=new URLSearchParams(q).get('w'),t=$('#det');if(w&&t&&!t.value){t.value=w.slice(0,120);$('#work').value='Windows'}};wish(location.search);
const lb=$('#lb');
if(lb){$('#pj').onclick=e=>{const b=e.target.closest('button');if(!b)return;const i=b.querySelector('img'),o=lb.querySelector('img');o.src=i.src;o.alt=i.alt;lb.querySelector('p').textContent=b.querySelector('.cap').textContent;lb.showModal()};
$('#x').onclick=()=>lb.close();lb.onclick=e=>{if(e.target===lb)lb.close()}}
const f=$('#f'),done=$('#done');
if(f){const d=new Date();d.setDate(d.getDate()+1);$('#date').min=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
$('#date').oninput=e=>e.target.setCustomValidity(e.target.value&&new Date(e.target.value+'T00:00').getDay()===5?'We are closed on Fridays. Please choose another day.':'');
f.onsubmit=e=>{e.preventDefault();const m='Site visit request\n'+[...new FormData(f)].filter(x=>x[1].trim()).map(x=>x[0]+': '+x[1].trim()).join('\n'),u='https://wa.me/923442502598?text='+encodeURIComponent(m);$('#msg').textContent=m;$('#wa').href=u;open(u,'_blank','noopener');f.hidden=true;f.style.display='none';done.hidden=false;done.focus()};
$('#back').onclick=()=>{done.hidden=true;f.hidden=false;f.style.display='';$('#name').focus()}}
}
