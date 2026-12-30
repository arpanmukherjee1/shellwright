// Generates 03-STORYBOARD.svg (campaign scenes) and 05-TURN-STORYBOARD.svg (one turn, beat by beat).
import { writeFileSync } from 'node:fs';
const W=400,H=225,G=26,T=62;
const pal={salt:['#f3b36b','#8d4a35','#3a2320'],rust:['#e9a27b','#a2432a','#451a14'],rime:['#c9dce8','#7d9bb0','#2c4152'],drown:['#75857f','#3a4a48','#141d1e'],caul:['#5a2320','#2b1416','#0c0708']};
const tank=(x,y,s=1,a=-35)=>`<g transform="translate(${x} ${y}) scale(${s})"><path d="M-24 0h48l-6 10h-36z" fill="#111"/><path d="M-18-12h34l8 12h-48z" fill="#222"/><path d="M-9-20h16l5 8h-24z" fill="#2c2c2c"/><rect x="0" y="-18" width="32" height="4" fill="#222" transform="rotate(${a} 0 -16)"/></g>`;
const person=(x,y,s=1)=>`<g transform="translate(${x} ${y}) scale(${s})" fill="#151010"><circle cy="-46" r="8"/><path d="M-10-36q10-6 20 0l4 36h-28z"/></g>`;
const boom=(x,y,r)=>`<circle cx="${x}" cy="${y}" r="${r*1.6}" fill="#ffb45a" opacity=".35"/><circle cx="${x}" cy="${y}" r="${r}" fill="#ffe2a0"/>`;
const arc=(x0,y0,cx,cy,x1,y1)=>`<path d="M${x0} ${y0}Q${cx} ${cy} ${x1} ${y1}" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="5 5"/>`;
const hill=(y,a,c,p=0)=>{let d=`M0 ${H}`;for(let x=0;x<=W;x+=10)d+=`L${x} ${(y+Math.sin(x/47+p)*a+Math.sin(x/19+p*2)*a*.3).toFixed(1)}`;return`<path d="${d}L${W} ${H}z" fill="${c}"/>`};
const S=[
['Title','Slow drift over salt at dusk. Two machines far apart. Menu left.','salt',(c)=>hill(150,10,c[1])+hill(178,14,c[2],2)+tank(90,172,.7)+tank(330,168,.7,215)],
['Workshop, dawn','Close on Wren, shell in hand, her tank behind. Push in.','salt',(c)=>hill(170,5,c[1])+tank(270,185,2)+person(110,205,1.9)],
['The raid','Wide. First shell lands short, dust rolls across the lens.','salt',(c)=>hill(165,9,c[2])+boom(210,160,26)+tank(80,160,.8)],
['Aim','Player side at left third. Arc guide, ghost of last shot, wind flag.','salt',(c)=>hill(165,14,c[2],1)+arc(80,140,190,-20,300,150)+tank(70,158,.9)+tank(320,166,.7,215)],
['Flight','Camera rides behind the shell, ground small below.','rust',(c)=>hill(195,10,c[2])+arc(20,190,160,40,260,70)+'<ellipse cx="268" cy="72" rx="16" ry="6" fill="#111" transform="rotate(12 268 72)"/>'],
['Impact','Cut low beside target. Flash, then crater, then dirt rain. Hold one beat.','rust',(c)=>hill(178,8,c[2])+boom(190,165,40)+tank(290,172,1.1,215)],
['Inferno','Oil lights left to right. Silhouettes only.','rust',(c)=>hill(178,6,c[2])+[60,110,165,215,270].map((x,i)=>boom(x,172,9+i*3)).join('')+tank(340,170,1,215)],
['Thin ice','High angle. Dark water opening between two tanks.','rime',(c)=>hill(140,8,c[1])+hill(180,6,'#eef5f9')+`<ellipse cx="200" cy="192" rx="80" ry="12" fill="${c[2]}"/>`+tank(80,175,.8)+tank(320,175,.8,215)],
['Order dated yesterday','Two figures under a dead coral trunk, rain, one page between them.','drown',(c)=>hill(185,5,c[2])+`<path d="M300 225q-20-120 20-200M305 120q-50-30-60-70M312 90q30-20 40-60" stroke="${c[2]}" stroke-width="16" fill="none"/>`+person(140,205,1.6)+person(205,205,1.6)+'<rect x="166" y="150" width="14" height="18" fill="#eee"/>'],
['Crossfire','Symmetrical wide. Two arcs meet and burst mid-air.','drown',(c)=>hill(180,8,c[2])+arc(70,165,130,20,200,60)+arc(330,165,270,20,200,60)+boom(200,60,18)+tank(65,175,.9)+tank(335,175,.9,215)],
['The Abacus','Low angle. A tower of beads and dials against lava light. Wren tiny.','caul',(c)=>`<path d="M150 225l20-190h70l20 190z" fill="${c[2]}"/>`+[60,85,110,135,160].map((y,i)=>`<path d="M168 ${y}h74" stroke="#d3743c" stroke-width="2"/><circle cx="${180+i*11}" cy="${y}" r="5" fill="#ffb067"/>`).join('')+hill(200,5,'#1a0d0d')+person(70,212,.6)],
['The sea returns','Dawn. Thin water slides over salt, both machines parked, guns lowered.','salt',(c)=>hill(140,6,c[1])+`<rect y="165" width="400" height="60" fill="#d9a07c"/><path d="M0 180h400M40 195h260M90 210h280" stroke="#fff" opacity=".5"/>`+tank(140,168,.9,5)+tank(240,168,.9,175)],
];

const card=(x,y,w,t,on)=>`<rect x="${x}" y="${y}" width="${w}" height="24" rx="3" fill="${on?'#ff5a36':'#14201e'}"/><text x="${x+w/2}" y="${y+16}" font-size="11" text-anchor="middle" fill="#efe6d6">${t}</text>`;
const finger=(x,y,dx,dy)=>`<path d="M${x} ${y}l${dx} ${dy}" stroke="#fff" stroke-width="3"/><circle cx="${x+dx}" cy="${y+dy}" r="13" fill="#fff" opacity=".8"/>`;
// One turn, beat by beat.
const T2=[
['Meet the enemy, 1.6 s','Fight opens close on the enemy gun with name and title, then sweeps across the field to you. Tap skips.','rust',(c)=>hill(185,6,c[2])+tank(240,180,2.4,215)+card(20,30,130,'Brasso, Arsonist')],
['Your turn, 0.7 s','Short push toward your gun, then ease out until both tanks are framed.','rust',(c)=>hill(180,9,c[2])+tank(110,176,1.9)+tank(350,178,.8,215)],
['Pick a shell','Shell cards always carry the name. The choice made while waiting is already loaded.','rust',(c)=>hill(160,8,c[2])+tank(70,156,.9)+tank(330,160,.8,215)+card(20,192,84,'Ramrod')+card(110,192,84,'Oilskin',1)+card(200,192,84,'Firepot')+card(290,192,84,'Trident')],
['Aim with one thumb','Phone: drag anywhere. Up lifts the arc, sideways throws it further. The finger never hides the tank.','rust',(c)=>hill(165,8,c[2])+tank(70,160,.9)+tank(330,164,.8,215)+arc(88,142,190,10,300,130)+finger(210,200,40,-22)],
['Your shell, followed','Camera rides with your shell exactly as it does with theirs. Clean smoke line, steady tracer, top of screen clear.','rust',(c)=>hill(200,6,c[2])+'<path d="M10 200Q110 90 220 78" stroke="#ddd" stroke-width="5" fill="none" opacity=".6"/><ellipse cx="228" cy="77" rx="13" ry="5" fill="#111"/>'],
['Impact, 1 s hold','Number, reaction name, then what the ground became.','rust',(c)=>hill(180,6,c[2])+boom(190,165,36)+tank(290,174,1.2,215)+'<text x="200" y="70" font-size="34" font-weight="700" text-anchor="middle" fill="#ffe2a0">57</text>'],
['Their turn, your choice','Camera leans to their gun as it hunts for the range. Below, choose your next shell by name.','rust',(c)=>hill(165,8,c[2])+tank(300,158,1.6,205)+'<text x="24" y="182" font-size="12" fill="#efe6d6">Next shell</text>'+card(20,192,84,'Ramrod')+card(110,192,84,'Oilskin')+card(200,192,84,'Firepot',1)+card(290,192,84,'Trident')],
['Last hit','Winning shell: time slows to a third, camera holds low on the wreck, then the result.','rust',(c)=>hill(185,5,c[2])+boom(220,150,54)+tank(225,185,1.6,215)],
];
function sheet(S,file){
let o='';S.forEach(([t,d,p,f],i)=>{const x=G+(i%3)*(W+G),y=G+Math.floor(i/3)*(H+T+G),c=pal[p];
const words=d.split(' ');const L=[''];for(const w of words){if((L.at(-1)+w).length>54)L.push('');L[L.length-1]+=w+' '}
o+=`<g transform="translate(${x} ${y})"><clipPath id="c${i}"><rect width="${W}" height="${H}"/></clipPath><linearGradient id="g${i}" x2="0" y2="1"><stop stop-color="${c[1]}"/><stop offset=".75" stop-color="${c[0]}"/></linearGradient><g clip-path="url(#c${i})"><rect width="${W}" height="${H}" fill="url(#g${i})"/>${f(c)}</g><text y="${H+19}" font-weight="700" font-size="15">${i+1}. ${t}</text>${L.map((l,k)=>`<text y="${H+37+k*16}" font-size="13">${l}</text>`).join('')}</g>`});
const w=G+3*(W+G),h=G+Math.ceil(S.length/3)*(H+T+G);
writeFileSync(new URL(file,import.meta.url),`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="Segoe UI,Arial" fill="#1c1512"><rect width="${w}" height="${h}" fill="#f4efe8"/>${o}</svg>`);
}
sheet(S,'./03-STORYBOARD.svg');sheet(T2,'./05-TURN-STORYBOARD.svg');
