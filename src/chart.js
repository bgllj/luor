import {campusChart} from './campus-map.js';
import {blocks,streets} from './town.js';
import {hasTown,coast,trees,docks,destinations,shoals} from './explore';

export function drawChart(el,weather,x,d,yaw,jump){
  el.classList.toggle('campus',weather===0);
  if(weather===0)return campusChart(el,x,d,yaw,jump);
  const bank=Array.from({length:160},(_,i)=>i-80).map(a=>a+','+coast(a).toFixed(1)).join(' ');
  const markers=destinations(weather);
  const shape=hasTown(weather)?
    `<path d="${weather===0?"":"M-50 52l35 22"}M-47 115l34 13m86-18 35-26M29 70l22-16" fill="none" stroke="#46655c" stroke-width="10"/>
     <ellipse cx="16" cy="128" rx="12" ry="10" fill="#567466"/>
     <path d="M20 98L84 112" stroke="#d7cbab" stroke-width="3"/>
     <path d="M20 98L84 112" stroke="#485854" stroke-dasharray="1 2" stroke-width="1"/>`:
    `<path d="M-93 131Q-71 159-48 145T-10 133Q-29 110-65 118Z" fill="#526f62" stroke="#89a18b"/>
     <path d="M-44 129v12m-3 0h6m-3 0-4 4m4-4 4 4" stroke="#eec78a" stroke-width="1.4"/>`;
  const labels=hasTown(weather)?[[weather===0?-74:-31,82,'水乡'],[13,144,'古塔'],[58,121,'石拱桥']]:[[-48,154,'灯塔岛']];
  el.innerHTML=`<svg viewBox="0 0 226 237" aria-hidden="true">
   <defs>
     <pattern id="grid" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M0 22V0H22" fill="none" stroke="#c8eeee" opacity=".11" stroke-width=".65"/></pattern>
     <linearGradient id="lake" x2="0%" y2="100%"><stop stop-color="#1b3544"/><stop offset="1" stop-color="#356673"/></linearGradient>
   </defs>
   <rect width="226" height="237" fill="url(#lake)"/><rect width="226" height="237" fill="url(#grid)"/>
   <g transform="translate(113 182) scale(1 -1)">
    <path d="M-100 1V171H100V1" stroke-dasharray="2 2" stroke="#f0e5c134" stroke-width=".75"/>
    <path d="M-83 -60V0L${bank}L84 -62Z" fill="#577465" stroke="#97c1a5" stroke-width=".7"/>
    <polyline points="${bank}" stroke="#d8cbaa" stroke-width="3" fill="none"/>
    ${trees.filter(t=>Math.abs(t.x)<69).map(t=>`<path transform="translate(${t.x} ${t.d})" d="M-1.6 0L0 3.4 1.6 0Z" fill="#264439" opacity=".53"/>`).join('')}
    <path d="M-66 -4h132M-17 -4v-20L22 -34V-4" stroke-dasharray="1 1.6" stroke="#f7e1aa" stroke-width="1.1"/>
    ${shoals.map(r=>`<circle cx="${r.x}" cy="${r.d}" r="${r.r}" fill="#43616a"/>`).join('')}
    ${shape}
    ${weather===0?[...streets,...blocks].map(r=>`<rect x="${r.x-r.w/2}" y="${r.d-r.h/2}" width="${r.w}" height="${r.h}" fill="${r.reverse===undefined?'#c8ab82':'#654536'}"/>`).join(''):''}
    ${docks.map(a=>`<path d="M${a.x} 0V${a.end}m-3 0h6" stroke="#ebd6aa" stroke-width="2.4"/>`).join('')}
   </g>
   ${labels.map(([a,b,label])=>`<text x="${113+a}" y="${182-b}" font-size="6.1" fill="#dce9e1" text-anchor="middle" letter-spacing="1">${label}</text>`).join('')}
   <g transform="translate(200 27)" stroke="#e3ddc3" stroke-width=".7" opacity=".8">
    <circle r="9"/><path d="M0-12V12M-11 0H11M-3 4L0-9 3 4 0 2Z" fill="#dfc699"/></g>
   <path d="M11 228v3h20v-3" stroke="#e6eed6" stroke-width=".8"/>
   <text x="21" y="226" font-size="5.3" fill="#ecf2d7" text-anchor="middle">20 m</text>
  </svg>`;
  const offsets={town:[-1,-16],base:[0,-12],camp:[-20,-4],ridge:[18,3],west:[-14,-9],east:[14,-9],view:[0,-11],bay:[-19,-14],far:[5,-14]};
  for(const loc of markers){
    const b=document.createElement('button'),[ox,oy]=offsets[loc.id];
    b.className='place';b.dataset.place=loc.id;b.textContent=loc.name;
    b.style.left=(113+loc.x+ox)/2.26+'%';b.style.top=(182-loc.d-oy)/2.37+'%';
    b.onclick=()=>jump(loc);el.append(b);
  }
  const pointer=document.createElement('div');
  pointer.id='here';pointer.style.left=(113+x)/2.26+'%';pointer.style.top=(182-d)/2.37+'%';
  pointer.style.rotate=yaw+'rad';el.append(pointer);
}
