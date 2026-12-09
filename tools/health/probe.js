// Site health: runs inside each page (see audit.mjs) and returns what it finds.
// smallTap skips invisible inputs (opacity 0): their visible label is the real tap target.
(()=>{const W=innerWidth,out={};const vis=e=>{const r=e.getBoundingClientRect();const cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'};
const name=e=>(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')&&[...e.getAttribute('aria-labelledby').split(' ')].map(i=>document.getElementById(i)?.textContent).join(' ')||e.textContent||e.getAttribute('title')||[...e.querySelectorAll('img[alt]')].map(i=>i.alt).join(' ')||(e.querySelector('svg title')?.textContent)||'').trim();
const sel=e=>e.tagName.toLowerCase()+(e.id?'#'+e.id:'')+(e.className&&typeof e.className==='string'?'.'+e.className.trim().split(/\s+/).slice(0,2).join('.'):'');
out.overflow=document.documentElement.scrollWidth>W+1?document.documentElement.scrollWidth:0;
out.wide=[...document.querySelectorAll('body *')].filter(e=>{if(!vis(e))return false;const r=e.getBoundingClientRect();if(r.right<=W+1&&r.left>=-1)return false;let a=e.parentElement;while(a&&a!==document.body){const o=getComputedStyle(a).overflowX;if(o!=='visible')return false;a=a.parentElement}return true}).slice(0,6).map(e=>sel(e)+' '+Math.round(e.getBoundingClientRect().right));
out.imgNoAlt=[...document.querySelectorAll('img:not([alt])')].map(i=>i.src.split('/').pop()).slice(0,6);
out.unnamed=[...document.querySelectorAll('a[href],button,[role=button],input:not([type=hidden]),select,textarea,summary')].filter(e=>vis(e)&&!name(e)&&!(e.labels&&[...e.labels].some(l=>l.textContent.trim()))&&!e.getAttribute('placeholder')).slice(0,6).map(sel);
out.inputNoLabel=[...document.querySelectorAll('input:not([type=hidden]):not([type=submit]):not([type=button]),select,textarea')].filter(e=>vis(e)&&!(e.labels&&e.labels.length)&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).slice(0,6).map(sel);
const ids={};document.querySelectorAll('[id]').forEach(e=>ids[e.id]=(ids[e.id]||0)+1);out.dupIds=Object.keys(ids).filter(k=>ids[k]>1);
const hs=[...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(vis).map(h=>+h.tagName[1]);out.h1=hs.filter(h=>h===1).length;out.hSkip=hs.some((h,i)=>i&&h>hs[i-1]+1)?hs.join(''):'';
out.lang=document.documentElement.lang;out.title=document.title;out.desc=!!document.querySelector('meta[name=description]');
// contrast: text nodes on solid backgrounds
const lum=c=>{const [r,g,b]=c.map(v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const rgb=s=>{const m=s.match(/[\d.]+/g);return m?m.map(Number):null};
const bgOf=e=>{let a=e;while(a){const cs=getComputedStyle(a);if(cs.backgroundImage!=='none')return null;const c=rgb(cs.backgroundColor);if(c&&(c.length<4||c[3]>0.95))return c;if(c&&c[3]>0.05)return null;a=a.parentElement}return [255,255,255]};
const low=[];const seen=new Set();
for(const e of document.querySelectorAll('body *')){if(!vis(e))continue;if(![...e.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))continue;const cs=getComputedStyle(e);if(+cs.opacity<1)continue;const fg=rgb(cs.color);if(!fg||(fg[3]!==undefined&&fg[3]<1))continue;const bg=bgOf(e);if(!bg)continue;
 const L1=lum(fg),L2=lum(bg.slice(0,3));const ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);const size=parseFloat(cs.fontSize),bold=+cs.fontWeight>=700;const large=size>=24||(size>=18.66&&bold);
 if(ratio<(large?3:4.5)){const k=cs.color+'|'+bg.join(',')+'|'+size;if(seen.has(k))continue;seen.add(k);low.push(ratio.toFixed(2)+' '+sel(e)+' "'+e.textContent.trim().slice(0,30)+'" '+size+'px')}}
out.contrast=low.slice(0,8);
const imgs=[...document.querySelectorAll('img')].filter(vis);out.oversized=imgs.filter(i=>i.naturalWidth>i.getBoundingClientRect().width*devicePixelRatio*2.2&&i.naturalWidth>400).map(i=>i.currentSrc.split('/').pop()+' '+i.naturalWidth+'>'+Math.round(i.getBoundingClientRect().width)).slice(0,5);
out.broken=imgs.filter(i=>i.complete&&i.naturalWidth===0).map(i=>i.src.split('/').pop());
out.smallTap=W<600?[...document.querySelectorAll('a[href],button,[role=button],summary,input[type=checkbox],input[type=radio]')].filter(e=>{if(!vis(e)||getComputedStyle(e).opacity==='0')return false;const r=e.getBoundingClientRect();return (r.height<24||r.width<24)&&getComputedStyle(e).display!=='inline'}).slice(0,6).map(e=>sel(e)+' '+Math.round(e.getBoundingClientRect().width)+'x'+Math.round(e.getBoundingClientRect().height)):[];
out.links=[...new Set([...document.querySelectorAll('a[href]')].map(a=>a.href).filter(h=>h.startsWith(location.origin)))];
return out})()
