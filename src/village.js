import {furnishMarket} from './market.js';
import {blocks,streets,bridge,archHeight,props} from './town.js';
import * as T from 'three';

const PI=Math.PI;
const V=(x,y,z)=>new T.Vector3(x,y,z);

export function waterTown(root,{batch,tex,glow,lightMap,matte,stoneTex,wood,env}){
  let seed=7843;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  const group=(x,z,yaw=0)=>{
    const g=new T.Group();g.position.set(x,0,z);g.rotation.y=yaw;root.add(g);return g;
  };
  const grain=wood.clone();grain.repeat.set(.72,.31);
  const timber=color=>new T.MeshPhongMaterial({color,map:grain,bumpMap:grain,bumpScale:.011,
    specular:0x403025,shininess:28});
  const plank=timber(0x98694c),trim=timber(0x4d4440),wall=matte(0xeee7d7);
  // Bake soft eave shadows and stained limewash once for all waterfront facades.
  const plaster=tex(256,256,c=>{
    const shade=c.createLinearGradient(0,0,0,256);
    for(const [stop,color] of [[0,'#73675f'],[.21,'#eee1cb'],[.68,'#fff6e9'],[1,'#a89683']])
      shade.addColorStop(stop,color);
    c.fillStyle=shade;c.fillRect(0,0,256,256);
    c.fillStyle='#54352309';
    for(let i=0;i<950;i++)c.fillRect((i*107)%257,(i*i*13)%263,1+i%4,2+i%11);
  });
  plaster.colorSpace=T.SRGBColorSpace;
  const relief=stoneTex.clone();relief.repeat.set(1.8,1.65);
  const facade=new T.MeshPhongMaterial({color:0xfff6ef,map:plaster,bumpMap:relief,bumpScale:.035,
    specular:0x151311,shininess:7});
  const ricePaper=tex(128,128,c=>{
    const g=c.createRadialGradient(66,81,3,64,76,87);
    g.addColorStop(0,'#fff8da');g.addColorStop(.57,'#ffdaa1');g.addColorStop(1,'#8c513b');
    c.fillStyle=g;c.fillRect(0,0,128,128);
    for(let i=0;i<240;i++){
      c.fillStyle='#683f2113';c.fillRect(i*73%127,i*139%127,2,1+i%6);
    }
  });
  const amber=new T.MeshBasicMaterial({color:0xffad6b,map:ricePaper});
  const darkTile=matte(0x253237,{side:T.DoubleSide,vertexColors:true});
  const masonry=matte(0x8b9088,{map:stoneTex,side:T.DoubleSide});
  const silk=tex(192,192,c=>{
    const g=c.createLinearGradient(0,0,0,192);
    for(const [q,color] of [[0,'#60121a'],[.2,'#bd1812'],[.52,'#ff6633'],[.83,'#c32310'],[1,'#68151d']])
      g.addColorStop(q,color);
    c.fillStyle=g;c.fillRect(0,0,192,192);
    c.fillStyle='#5313175c';
    for(let i=0;i<192;i+=12){c.fillRect(0,i,192,1);c.fillRect(i,0,1,192);}
  });
  const lit=new T.MeshBasicMaterial({color:0xffd581,map:ricePaper});
  const red=new T.MeshBasicMaterial({map:silk});
  const lights=[];
  function lantern(g,b,x,y,z,r=.32){
    b.add(new T.SphereGeometry(r,18,14),red,x,y,z,[0,0,0],[1,1.28,1]);
    b.cyl(trim,x,y+r*1.68,z,.023,.023,r);
    for(const s of [1,-1])b.cyl(plank,x,y+s*r*1.23,z,.55*r,.55*r,.21*r,8);
    b.cyl(lit,x,y-1.66*r,z,.05,.03,r*.68,6);
    lights.push(glow(g,lightMap,0xff6d23,x,y,z+r*1.1,r*9,.95));
  }

  function roof(b,x,y,z,w,depth,height){
    // Swept eaves with separate ridge caps and tile ribs.
    for(const s of [-1,1]){
      const shape=new T.PlaneGeometry(1,1,26,7),p=shape.attributes.position;
      const at=(u,v)=>V(x+u*w*.5,y+height*(1-v)**1.46+Math.abs(u)**6*(.22+.62*v),z+s*depth*.5*v);
      for(let i=0;i<p.count;i++)p.setXYZ(i,...at(2*p.getX(i),p.getY(i)+.5).toArray());
      shape.computeVertexNormals(); b.add(shape,darkTile,0,0,0);
      b.tube(trim,[-1,-.85,-.58,0,.58,.85,1].map(u=>at(u,1)),.105,16,5);
      for(let j=0;j<=22;j++){
        const u=j/11-1;
        b.tube(j===0||j===22?trim:darkTile,[0,.25,.6,1].map(v=>at(u,v)),j%22===0?.109:.046,5,4);
      }
    }
    b.box(trim,x,y+height+.09,z,w+.18,.22,.28);
    for(const s of [-1,1])b.box(trim,x+s*(w*.5-.11),y+height+.27,z,.83,.18,.29,[0,0,s*.44]);
  }
  const foliage=tex(512,640,c=>{
    for(let k=0;k<31;k++){
      const start=246+rand()*24, span=(rand()-.5)*427, h=24+span*span*.0039+rand()*126;
      c.strokeStyle='#342a21';c.lineWidth=rand()*6+2;c.beginPath();c.moveTo(250,390);
      c.quadraticCurveTo(255+span*.48,h-114,start+span,h);c.stroke();
      for(let j=0;j<10;j++){
        const x=start+span*(.66+.41*rand()),y=h-24*rand(),len=70+rand()**2.1*(405-y*.33+90*Math.cos(span*.035));
        c.strokeStyle='#536044';c.lineWidth=.94;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+6,y+len*.57,x-16,y+len);c.stroke();
        c.fillStyle='hsl('+(76+rand()*37)+',35%,'+(13+rand()*29)+'%)';
        for(let t=0;t<len;t+=4+rand()*5){
          const f=t/len,xx=x+13*f-32*f*f+Math.sin(f*7)*3+rand()*7;
          c.beginPath();c.ellipse(xx,y+t,1+rand()*1.4,4+rand()*7,(rand()-.47)*1.12,0,PI*2);c.fill();
        }
      }
    }
  });
  const leaves=matte(0xabc391,{map:foliage,side:T.DoubleSide,alphaTest:.36});
  function willow(b,x,y,z,h){
    b.tube(plank,[V(x,y,z),V(x+.23,y+h*.25,z),V(x-.39,y+h*.57,z),V(x+.4,y+h*.78,z)],h*.035,8,6);
    for(let j=0;j<3;j++)b.add(new T.PlaneGeometry((.92+rand()*.35)*h,h),leaves,x+j*.38,y+(.49+.19*rand())*h,z+(j-1)*.4,[0,j*1.04,.084*(j-1)]);
  }
  function village(x,z,angle,houses,market=false){
    const g=group(x,z,angle),b=batch(g);
    const extent=houses*9;
    if(!market)b.box(masonry,0,.12,-3,extent+6,2.1,11);
    if(!market)b.box(trim,0,1.12,2.37,extent+6,.19,.36);
    for(let j=0;j<houses;j++){
      const cx=(j+.5)*9-extent*.5,h=j%3===0?5.17:7.9,cz=market?-3:-2.47-rand()*.9;
      const face=cz+3.51;
      b.box(facade,cx,(h+1)/2,cz,8.56,h-1,7);
      roof(b,cx,h,cz,9.41,9.21,1.92);
      for(const edge of [-1,1]){
        const end=cx+edge*4.25;
        for(let k=0;k<4;k++)b.box(wall,end,h+k*.52+.09,cz,.27,.83,7.34-k*1.76);
        b.box(trim,end,h+2.26,cz,.47,.2,2.07);
      }
      for(let floor=0;floor<(h>6?2:1);floor++){
        const center=2.63+floor*3.1;
        b.box(plank,cx,center+1.32,face,8.59,.18,.38);
        for(let k=-1;k<=1;k++){
          const u=cx+k*2.67;
          b.box(plank,u,center,face,1.91,1.88,.18);
          b.box(rand()>.42?((j+k+floor)%3?lit:amber):trim,u,center,face+.117,1.66,1.66,.046);
          for(let a=-2;a<=2;a++)b.box(plank,u+a*.31,center,face+.159,.064,1.65,.058);
          for(const side of [-1,1])b.box(plank,u,center+side*.43,face+.169,1.81,.078,.071);
        }
      }
      if(h>6){
        b.box(darkTile,cx,4.3,face+.76,8.64,.135,1.71,[.26,0,0]);
        b.box(plank,cx,4.04,face+1.57,8.58,.16,.16);
        b.box(plank,cx,5.02,face+1.17,8.6,.11,.12);
        for(let n=-8;n<=8;n++)b.box(plank,cx+n*.51,4.64,face+1.17,.065,.76,.068);
      }
      for(const u of [-3.87,-1.31,1.31,3.87])
        b.cyl(plank,cx+u,2.57,face+1.18,.1,.15,3.12,8);
      for(const u of [-2.84,2.84])lantern(g,b,cx+u,3.37,face+1.48,.35);
    }
    if(market){
      // Both gable ends border pedestrian lanes. Give each a recessed shopfront.
      for(const s of [-1,1]){
        const end=s*8.88;
        b.box(plank,end,2.83,-3,.22,2.84,2.36);
        for(const side of [-1,1]){
          const z=-3+side*2.24;
          b.box(plank,end,2.86,z,.26,1.95,1.72);
          b.box(side>0?amber:lit,end+s*.145,2.86,z,.035,1.67,1.49);
          for(let n=-2;n<=2;n++)b.box(trim,end+s*.18,2.86,z+n*.262,.06,1.72,.046);
          for(const y of [2.41,3.31])b.box(trim,end+s*.18,y,z,.06,.05,1.55);
          for(let k=0;k<4;k++)b.box(trim,end+s*.13,2.78,-3+side*(.1+.277*k),.055,2.66,.025);
          b.add(new T.SphereGeometry(.057,8,6),lit,end+s*.173,2.46,-3+side*.164);
          lantern(g,b,end+s*.59,3.69,-3+side*1.32,.237);
        }
        b.box(trim,end+s*.42,4.18,-3,1.18,.15,7.49,[0,0,-s*.19]);
        b.box(plank,end+s*.1,1.64,-3,.18,.4,7.02);
        for(const z of [-6.44,.44])b.box(plank,end,3.33,z,.29,3.84,.24);
      }
      for(const u of [-7,-3,3,7]){
        b.box(plank,u,2.93,-6.55,2.57,1.96,.16);
        b.box(amber,u,2.93,-6.65,2.27,1.67,.04);
        for(let n=-3;n<=3;n++)b.box(trim,u+n*.302,2.93,-6.71,.071,1.72,.066);
        b.box(trim,u,2.93,-6.72,2.35,.08,.06);
      }
      b.flush();
      return g;
    }
    willow(b,-extent/2+1,1,2.9,12.2);
    willow(b,extent/2-.11,1,2.77,7.6);
    if(houses>=4)willow(b,2.55,1,3,11.2);
    b.flush();return g;
  }
  const west=village(-31,-62,.6,4);
  village(-30,-122,.34,4);
  village(93,-95,-.7,5);
  village(40,-62,-.6,3);
  const tower=group(16,-128),top=batch(tower);
  top.cyl(masonry,0,1,0,7,13,4);
  for(let k=0;k<6;k++){
    const y=2.8+3.11*k,r=5.48-k*.45;
    top.cyl(plank,0,y+1.03,0,r*.57,r*.61,2.43,8);
    top.cyl(darkTile,0,y+2.44,0,r*.56,r,1.48,8);
    top.cyl(trim,0,y+1.83,0,.97*r,1.055*r,.22,8);
    for(let j=0;j<8;j++){
      const a=PI*j/4;
      top.cyl(trim,r*Math.sin(a),y+1.98,r*Math.cos(a),.041,.23,.85,5);
      top.cyl(lit,r*.59*Math.sin(a),y+.98,r*.59*Math.cos(a),.11,.11,.8,6);
    }
  }
  top.cyl(trim,0,22.85,0,.049,.39,5,10);
  top.flush();
  // A raised footbridge built around a semicircular opening. The arch and
  // reflection meet at the waterline, including when seen from the far landing.
  function stoneBridge(){
    const g=group(bridge.x,-bridge.d,bridge.yaw),b=batch(g),span=bridge.span;
    const outline=new T.Shape();
    const top=archHeight;
    outline.moveTo(-span,-1);
    for(let x=-span;x<=span;x+=.5)outline.lineTo(x,top(x));
    outline.lineTo(span,-1);
    const openings=[[15,4.1],[0,8.1],[-15,4.1]];
    for(const [x,r] of openings){
      outline.lineTo(x+r,-1);
      for(let k=0;k<=40;k++){
        const a=k*PI/40;
        outline.lineTo(x+r*Math.cos(a),r*Math.sin(a)*.93);
      }
      outline.lineTo(x-r,-1);
    }
    outline.lineTo(-span,-1);
    const geo=new T.ExtrudeGeometry(outline,{depth:3.6,bevelEnabled:false});
    b.add(geo,masonry,0,0,-1.8);
    const coping=matte(0x8d9590,{vertexColors:true});
    for(const [x,r] of openings){
      for(let j=0;j<23;j++){
        const a=(j+.5)*PI/23;
        b.box(coping,x+(r+.27)*Math.cos(a),(.93*r+.27)*Math.sin(a),1.81,.54,r*.132,.18,[0,0,a],.53+.4*rand());
      }
    }
    for(let s of [-1,1]){
      for(let x=-span;x<=span;x+=1.5){
        b.box(coping,x,top(x)+.53,s*1.48,.23,1.22,.23);
        b.cyl(coping,x,top(x)+1.21,s*1.48,.2,.21,.18,8);
      }
      for(const q of [.14,.93]){
        const points=[];
        for(let x=-span;x<=span;x+=3)points.push(V(x,top(x)+q,s*1.48));
        b.tube(coping,points,.131,44,6);
      }
    }
    for(let s of [-1,1]){
      b.box(masonry,30.5*s,.08,0,10,2.85,6);
      lantern(g,b,26*s,3.21,1.9,.48);
      b.cyl(plank,26*s,2.69,1.92,.09,.11,2.59,8);
      b.add(new T.SphereGeometry(1,15,8),masonry,36*s,-1,0,undefined,[10,2.36,7]);
      willow(b,31*s,1,0,10);
    }
    b.flush();
  }
  stoneBridge();
  function sampan(x,z,yaw,size){
    const g=group(x,z,yaw),b=batch(g);
    g.scale.setScalar(size);
    const curved=new T.SphereGeometry(1,26,10,0,2*PI,PI*.5,PI*.5);
    const p=curved.attributes.position;
    for(let j=0;j<p.count;j++)p.setY(j,p.getY(j)+.37*p.getX(j)**4);
    curved.computeVertexNormals();
    b.add(curved,plank,0,.53,0,[0,0,0],[4.6,1.1,1.2]);
    const cover=new T.CylinderGeometry(1.02,1.02,4.35,16,1,true,0,PI);
    cover.rotateZ(PI/2);
    b.add(cover,darkTile,0,.47,0);
    for(let j=-2;j<=2;j++)b.add(new T.TorusGeometry(1.028,.041,4,12,PI),plank,j*1.065,.49,0,[0,PI/2,0]);
    for(let s of [-1,1]){
      b.tube(trim,[V(-4.56,.93,0),V(-2,.57,s*1.014),V(0,.54,s*1.21),V(2,.57,s*1.014),V(4.56,.93,0)],.056,16,5);
      b.box(plank,2.87*s,.547,0,1.42,.16,1.45);
    }
    b.cyl(plank,-3.19,1.24,0,.037,.055,1.65,7);
    b.box(plank,-3.43,2.03,0,.68,.06,.06);
    lantern(g,b,-3.68,1.62,.08,.21);
    b.tube(plank,[V(2.74,1.1,-.36),V(5,-.12,1.45)],.055,3,6);
    b.flush();
    return (t,sunset)=>{
      g.position.x=(sunset&&x===-10?-6:x)+Math.sin(t*.053)*1.51;
      g.position.y=.027*Math.sin(t*1.65);
      g.rotation.z=.011*Math.sin(t*1.57);g.rotation.x=.027*Math.sin(t*1.37);
    };
  }
  const boats=[sampan(14,-38,.22,.95),sampan(13,-95,.41,.88),sampan(-10,-86,.32,.69)];
  // Drift each little cluster as a unit so its frames and paper share draw calls.
  const riverLights=group(0,0);
  const paper=new T.MeshBasicMaterial({color:0xffd47b});
  const rafts=[[-5.6,-14],[6.4,-18],[-9.2,-34],[5.4,-46]].map(([x,z],i)=>{
    const raft=new T.Group(),b=batch(raft);
    riverLights.add(raft);
    for(const [u,w] of [[0,0],[1.1,-1.65],[-.67,-2.73]]){
      b.box(plank,u,.043,w,.55,.082,.55);
      b.box(paper,u,.283,w,.365,.396,.365);
      for(const y of [.105,.459])b.box(red,u,y,w,.39,.036,.39);
      for(const s of [-1,1])for(const r of [-1,1])
        b.box(plank,u+s*.187,.28,w+r*.187,.023,.392,.023);
      glow(raft,lightMap,0xff842c,u,.3,w+.21,1.75,.94);
    }
    b.flush();
    return t=>{
      const a=t*.38+2.3*i;
      raft.position.set(x+.41*Math.sin(a),.029*Math.sin(4*a),z+.28*Math.cos(a));
      raft.rotation.set(.019*Math.sin(3*a),.5*i+.12*Math.cos(a),.026*Math.cos(4*a));
    };
  });
  // Thin fog banks follow the lake surface and drift between the banks.
  const bankMap=tex(512,128,c=>{
    for(let i=0;i<140;i++){
      const x=45+rand()*422,y=38+rand()*48;
      const radius=17+rand()*45;
      const grad=c.createRadialGradient(x,y,0,x,y,radius);
      grad.addColorStop(0,'#ffffff25');grad.addColorStop(1,'#ffffff00');
      c.fillStyle=grad;c.fillRect(x-radius,y-radius,2*radius,2*radius);
    }
  });
  const fog=new T.MeshBasicMaterial({map:bankMap,transparent:true,side:T.DoubleSide,depthWrite:false,fog:false});
  const banks=[[-20,3,-45,85,10],[22,1.8,-74,91,8],[5,5,-113,168,21],[59,1,-65,81,10],
    [-85,3,-105,156,20],[-64,2,-81,102,12]].map(([x,y,z,w,h])=>{
    const a=new T.Mesh(new T.PlaneGeometry(w,h),fog);
    a.position.set(x,y,z);a.renderOrder=6;root.add(a);return {a,x};
  });

  const market=group(0,0),paving=batch(market);
  for(const r of blocks){
    const row=village(r.x,-r.d+(r.reverse?-3:3),r.reverse?PI:0,2,true);
    market.add(row);
  }
  // Bake stone variation and soft shadows into a single street texture.
  const flags=tex(1536,1536,c=>{
    c.fillStyle='#534942';c.fillRect(0,0,1536,1536);
    for(let i=0;i<96;i++)for(let j=-1;j<48;j++){
      const x=j*32+16*(i%2),y=i*16;
      c.fillStyle='hsl('+(25+rand()*13)+',10%,'+(45+rand()*17)+'%)';
      c.fillRect(x,y,31.3,15.3);
      c.fillStyle='#fff4d638';c.fillRect(x,y,31,1);
      for(let k=0;k<14;k++){
        c.fillStyle=rand()>.5?'#33262119':'#f9eed813';
        c.fillRect(x+rand()*28,y+rand()*14,rand()*4,1);
      }
    }
    const unit=1536/46;
    c.scale(unit,unit);c.translate(60,100);
    for(const r of blocks){
      const x=r.x-9,z=-r.d-3.5;
      c.shadowBlur=36;c.shadowColor='#24182a';c.fillStyle='#302630';
      c.fillRect(x,z,18,7);
      c.shadowBlur=0;
    }
    for(const r of props){
      c.save();c.translate(r.x,-r.d);c.shadowBlur=13;
      c.fillStyle='#17132680';c.shadowColor='#27181d';
      c.fillRect(-r.w/2,-r.h/2,r.w,r.h);
      c.restore();
    }
    for(const d of [62,67,85,90])for(const dx of [-2.4,0,2.4]){
      const g=c.createRadialGradient(-37+dx,-d,0,-37+dx,-d,2.9);
      g.addColorStop(0,'#ff973043');g.addColorStop(1,'#ff762200');
      c.fillStyle=g;c.fillRect(-40+dx,-d-3,6,6);
    }
    c.resetTransform();
    c.globalCompositeOperation='soft-light';c.globalAlpha=.72;
    for(let i=0;i<6;i++)for(let j=0;j<6;j++)c.drawImage(stoneTex.image,i*256,j*256,256,256);
  });
  flags.anisotropy=4;
  // A second, finer rock layer breaks up the grazing reflection on the paving.
  const grit=stoneTex.clone();grit.repeat.set(13,13);grit.anisotropy=4;
  const road=new T.MeshPhongMaterial({map:flags,shininess:26,specular:0x625144,
    specularMap:grit,bumpMap:grit,bumpScale:.028});
  const [square,landing,walk]=streets;
  paving.box(masonry,square.x,.23,-square.d,square.w,2.39,square.h);
  paving.add(new T.PlaneGeometry(46,46),road,square.x,1.44,-square.d,[-PI/2,0,0]);
  // Low crossings leave the middle of each junction entirely open.
  for(const r of [landing,walk]){
    const along=r===landing;
    paving.box(plank,r.x,1.23,-r.d,r.w,.28,r.h);
    const count=(along?r.h:r.w)*3;
    for(let i=0;i<count;i++){
      const q=(i+.5-count/2)/3,x=r.x+(along?0:q),z=-r.d+(along?q:0);
      paving.box(i%5?plank:trim,x,1.404,z,along?4:.319,.068,along?.319:4);
      if(i%8===4&&i>5&&i<count-6)for(const s of [-1,1]){
        const u=x+(along?1.88*s:0),v=z+(along?0:1.88*s);
        paving.cyl(plank,u,.75,v,.096,.13,2.84,8);
        paving.cyl(lit,u,2.193,v,.105,.105,.14,8);
      }
    }
  }
  // Festival lanterns drape between opposite shop eaves above the main lane.
  for(const d of [62,67,85,90]){
    const point=x=>V(-37+x,4.82+.057*x*x,-d);
    for(const side of [-1,1])paving.cyl(plank,-37+side*3.68,4.92,-d,.055,.067,1.78,8);
    paving.tube(trim,[-4,-2,0,2,4].map(point),.021,12,5);
    for(const x of [-2.4,-1.2,0,1.2,2.4]){
      const a=point(x);
      lantern(market,paving,a.x,a.y-.425,a.z,.235);
    }
  }
  paving.flush();
  const streetLife=furnishMarket(market,{batch,tex,matte,plank,lit,lantern,timber});
  market.traverse(o=>{
    if(!o.isMesh||o.isInstancedMesh)return;
    o.castShadow=o.material!==road;
    o.receiveShadow=!o.material.isMeshBasicMaterial;
  });
  return (time,dusk,sunset,battle)=>{
    const wet=env.weather.value===2;
    road.shininess=wet?53:25;
    road.specular.setHex(wet?0xbacada:0x635449);
    market.visible=sunset||battle;west.visible=!market.visible;
    if(market.visible)streetLife(time,battle);
    boats.forEach(f=>f(time,market.visible));
    riverLights.visible=sunset;
    if(sunset)rafts.forEach(f=>f(time));
    banks.forEach(({a,x},i)=>{a.position.x=x+7*Math.sin(time*.084+i*2);});
    fog.opacity=sunset?.26:.49;
    fog.color.setHex(sunset?0xffbf87:0xd4e6e6).lerp(new T.Color(0x234456),dusk);
    lights.forEach((s,i)=>s.material.opacity=.99+dusk*.46+.06*Math.sin(time*2+i));
  };
}
