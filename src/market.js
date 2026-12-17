import * as T from 'three';
import {props,district} from './town.js';
import {HEIGHT} from './explore.js';

const v=(...xyz)=>new T.Vector3(...xyz);
const {PI,sin,cos}=Math;

// All the street furniture sits on the same stone square as the shopfronts.
export function furnishMarket(market,{batch,tex,matte,plank,lit,lantern,timber}){
  const furniture=new T.Group(),gates=new T.Group();
  furniture.position.y=HEIGHT;market.add(furniture);furniture.add(gates);
  const b=batch(furniture);
  let seed=1907;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const pine=timber(0xffc78a),rim=matte(0xe4ae58),clay=timber(0xc17b54);
  const weave=tex(128,128,c=>{
    c.fillStyle='#fff8e9';c.fillRect(0,0,128,128);
    for(let i=0;i<128;i+=2){
      c.fillStyle='#55402b1c';c.fillRect(i,0,1,128);
      c.fillStyle='#654e3830';c.fillRect(0,i,128,1);
    }
    for(let j=0;j<900;j++){
      c.fillStyle='#4229131c';c.fillRect(rand()*128,rand()*128,2,4);
    }
  });
  const linen=color=>matte(color,{map:weave});
  const ivory=linen(0xffe1a3),carmine=linen(0xb62620),jade=linen(0x116866);
  const slate=matte(0x676461),moss=matte(0x435b32);
  const fruit=[0xf49326,0xcd331d,0x8ca445].map(color=>
    new T.MeshPhongMaterial({color,specular:0x63432b,shininess:26,vertexColors:true}));
  const flowers=tex(256,256,c=>{
    for(let i=0;i<390;i++){
      const a=rand()*2*PI,r=Math.sqrt(rand())*111;
      const x=128+r*cos(a),y=128+r*sin(a);
      c.fillStyle=['#ffdbca','#ef8f8b','#c95666','#922e51','#ffb9a2'][i%5];
      c.beginPath();c.ellipse(x,y,4+rand()*8,2+rand()*5,a,0,2*PI);c.fill();
      c.fillStyle='#fff3d5';c.fillRect(x,y,3,3);
    }
  });
  const bloom=matte(0xffeee3,{map:flowers,alphaTest:.42,side:T.DoubleSide,vertexColors:true});
  function tree(x,z,w){
    b.box(slate,x,.29,z,w,.58,w);
    b.box(moss,x,.588,z,w-.13,.065,w-.13);
    for(const s of [-1,1]){
      b.box(ivory,x+s*(w-.12)/2,.58,z,.12,.105,w);
      b.box(ivory,x,.58,z+s*(w-.12)/2,w,.105,.12);
    }
    b.tube(plank,[v(x,.42,z),v(x-.06,1.57,z),v(x+.13,2.53,z),v(x,3.71,z)],.159,9,8);
    for(let j=0;j<9;j++){
      const a=j*2.4,rad=1.72-j*.16;
      const u=x+cos(a)*rad,y=3.05+rand()*.42+j*.164,t=z+sin(a)*rad;
      b.tube(plank,[v(x,1.85+j*.2,z),v(x+.47*(u-x),y-.61,z+.4*(t-z)),v(u,y,t)],.062,5,5);
      for(let k=0;k<7;k++){
        const angle=a+k*2.4,r=.27+.59*rand();
        const tip=v(u+cos(angle)*r,y+rand()*.72-.18,t+sin(angle)*r);
        b.tube(plank,[v(u,y-.19,t),tip],.019,2,4);
        // Layer curved sprays at different depths around each twig.
        const spray=new T.SphereGeometry(1,6,4,0,2*PI,0,PI*.71);
        b.add(spray,bloom,tip.x,tip.y,tip.z,[.37*sin(angle),angle,.48*cos(angle)],
          [.52+rand()*.36,.39+rand()*.19,.59],.48+.44*rand());
      }
    }
  }
  function cargo(x,z){
    for(const s of [-1,1])for(const y of [.52,1.55]){
      const u=x+s*.54;
      b.box(pine,u,y,z,1.04,1,1.08);
      for(const sign of [-1,1]){
        b.box(plank,u,y+sign*.451,z,1.07,.09,1.14);
        b.box(plank,u+sign*.446,y,z,.079,.93,1.123);
        b.box(clay,u,y,z+.551*sign,.082,1.14,.042,[0,0,.73*s]);
        b.box(clay,u+.523*sign,y,z,.036,1.15,.085,[.73,0,0]);
        for(let j=-1;j<=1;j++)b.box(clay,u,y+j*.21,z+sign*.542,1,.016,.012);
      }
    }
  }
  function stall(x,z,cloth){
    b.box(pine,x,.49,z,3.3,.98,1.54);
    for(let i=-6;i<=6;i++)b.box(clay,x+i*.25,.46,z,.025,.9,1.55);
    b.box(plank,x,.94,z,3.33,.11,1.55);
    for(const s of [-1,1]){
      for(const q of [-1,1])b.cyl(plank,x+1.52*s,1.18,z+.62*q,.058,.072,2.36,8);
      b.box(plank,x,2.33,z+s*.62,3.55,.11,.1);
      for(let i=-5;i<=5;i++){
        const u=x+i*.34,mat=i%2?cloth:ivory;
        b.box(mat,u,2.54,z+s*.576,.342,.06,1.233,[.345*s,0,0]);
        b.box(mat,u,2.236,z+s*1.144,.34,.196,.045);
        b.box(rim,u,2.15,z+s*1.144,.34,.026,.053);
      }
    }
    for(let j=-1;j<=1;j++){
      const u=x+j*.99;
      b.box(pine,u,1.042,z,.93,.125,1.27);
      for(let k=0;k<20;k++){
        const a=u+(k%4-1.5)*.215,y=1.174+rand()*.033,t=z+(Math.floor(k/4)-2)*.225;
        b.add(new T.SphereGeometry(.111,10,7),fruit[j+1],a,y,t,undefined,[1,.87+rand()*.16,1],.62+.42*rand());
        b.cyl(plank,a,y+.107,t,.006,.009,.042,5);
        if(k%3===0)b.add(new T.SphereGeometry(.042,6,4),moss,a+.033,y+.119,t,[0,k,.3],[1,.16,.5]);
      }
    }
    lantern(furniture,b,x-1.29,1.93,z+.76,.154);
    lantern(furniture,b,x+1.29,1.93,z-.76,.154);
  }
  for(const r of props){
    if(r.kind==='stall')stall(r.x,-r.d,r.x<-37?carmine:jade);
    if(r.kind==='tree')tree(r.x,-r.d,r.w);
    if(r.kind==='cargo')cargo(r.x,-r.d);
  }

  // Vertical silk shop signs face the two approaches to the crossroads.
  for(const [i,word] of ['茶','酒','香','布'].entries()){
    const side=i%2?1:-1,near=i<2;
    const x=-37+side*2.71,z=near?-68.9:-83.1;
    const sign=tex(192,384,c=>{
      c.fillStyle=side>0?'#124442':'#91261a';c.fillRect(0,0,192,384);
      c.lineWidth=4;c.strokeStyle='#f6ba61';c.strokeRect(10,10,172,364);
      c.fillStyle='#fff0bc';c.font='bold 138px serif';c.textAlign='center';c.textBaseline='middle';
      c.fillText(word,96,191);
      for(const y of [55,329]){
        c.save();c.translate(96,y);c.rotate(PI/4);c.strokeRect(-14,-14,28,28);c.restore();
      }
    });
    const silk=new T.MeshBasicMaterial({map:sign});
    b.box(plank,x+side*.49,3.68,z,2.05,.088,.094);
    b.add(new T.PlaneGeometry(.73,1.46),silk,x,2.871,z,[0,near?0:PI,0]);
    b.box(rim,x,2.132,z,.79,.058,.07);
    for(const s of [-1,1])b.cyl(carmine,x+s*.32,2,z,.02,.041,.25,6);
  }

  // Leave both crossings open during free exploration.
  const locks=batch(gates);
  function rail(target,x,z,horizontal,length){
    const count=Math.ceil(length/2.9);
    for(let i=0;i<=count;i++){
      const u=(i/count-.5)*length,a=x+(horizontal?u:0),t=z+(horizontal?0:u);
      target.box(plank,a,.48,t,.147,1,.147);
      target.box(rim,a,.97,t,.174,.069,.174);
      if(i%3===0)target.box(lit,a,1.053,t,.115,.098,.115);
    }
    for(const y of [.33,.84])target.box(plank,x,y,z,horizontal?length:.095,.091,horizontal?.095:length);
  }
  const {x,d,w,h}=district;
  rail(b,x,-d-h/2,true,w);rail(b,x-w/2,-d,false,h);
  rail(b,-50,-54,true,20);rail(b,-25,-54,true,22);rail(b,-14,-75.5,false,43);
  rail(locks,-38,-54,true,4);rail(locks,-14,-98.5,false,3);
  locks.flush();b.flush();

  const petals=new T.InstancedMesh(new T.CircleGeometry(.047,5).scale(1,.56,1),
    new T.MeshBasicMaterial({color:0xffb9a3,side:T.DoubleSide}),144);
  const trees=props.filter(r=>r.kind==='tree'),pose=new T.Object3D();
  petals.frustumCulled=false;furniture.add(petals);
  return (time,battle)=>{
    gates.visible=battle;
    for(let i=0;i<petals.count;i++){
      const p=trees[i%trees.length],f=(time*(.098+.016*(i%4))+i*.618)%1;
      pose.position.set(p.x+1.72*sin(i*31)+f*2.8+.37*cos(time+i),4.1*(1-f),-p.d+1.73*cos(i*19)+.56*sin(i+time*1.28));
      pose.rotation.set(time*2+i,i+f*13,i+time*.9);
      pose.updateMatrix();petals.setMatrixAt(i,pose.matrix);
    }
    petals.instanceMatrix.needsUpdate=true;
  };
}
