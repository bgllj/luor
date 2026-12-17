import * as T from 'three';
import {buildings,items,deck,offset} from './campus.js';
const {sin,cos,PI,min,max,floor}=Math;
const ivory=0xeadcc3,ink=0x384556,tile=0xa45642,bronze=0xad7444;
function sign({mesh,canvas},title,x,y,d,w,h,a=0,bg='#243445',fg='#ffe1a1'){
  const map=canvas(512,128,c=>{
    c.fillStyle=bg;c.fillRect(0,0,512,128);c.fillStyle=fg;c.font='600 79px Microsoft YaHei,sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(title,256,67,476);
    c.strokeStyle=fg;c.strokeRect(6,6,500,116);
  });
  const obj=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map}));obj.position.set(x,deck+y,-d);obj.rotation.y=a;
}
export function architecture(lib){
  const {box,ao,stone,steel,light,glass,rand}=lib;
  for(const r of buildings){
    const {kind:k,w,h,a,x,d,step:S,open,height:H}=r;
    const dorm=k==='dorm'||k==='home',wall=k==='glass',arena=k==='gym',studio=k==='art',hall=k==='hall'||k==='wing';
    const col=wall?0x525b66:studio?0xbb6547:arena?0xb4bbb9:hall?0xd2ab84:dorm?(x>0?0xc98568:0xbb705a):0xe0cdb1;
    function b(u,y,v,W,H,D,c=col,m=stone,range=0){const [X,Z]=offset(r,u,v);box(m,c,X,y,Z,W,H,D,a,range);}
    const base=open?6:0;
    ao(x,d,w*1.68,h*1.78,a);b(0,(H+base)/2,0,w,H-base,h);
    if(open){
      for(const s of [-1,1]){
        b(s*(w+14)/4,3,0,(w-14)/2,6,h);
        for(const z of [-1,1])b(s*5,3,z*(h/2-.22),4,6,.44,0x426379,glass);
        b(s*5,.58,0,1,1.16,4,bronze);b(s*5,1.17,0,1.24,.09,4.26,ivory);
        for(let v=-h/2+2;v<h/2;v+=4){
          b(s*6.91,2.55,v,.16,4.9,3.84,0x734936,stone,82);
          for(let j=0;j<6;j++)b(s*6.78,.73+j*.71,v,.18,.54,3.55,j%2?0x785345:0x5c6b72,stone,53);
          b(s*4,5.92,v,.44,.11,3,0xffdd93,light,110);
        }
      }
      b(0,.043,0,14,.1,h,0xc9bba9);b(0,5.97,0,14,.07,h,ivory);
    }
    // Horizontal slab reveals, shaded side returns and independently framed window bays.
    for(let f=0;f<r.floors;f++){
      const y=f*S+(open&&f>0?2:0),ht=open&&f===0?6:S;
      b(0,y+ht-.22,0,w+.8,.38,h+.8,wall?ink:ivory);
      for(let face=0;face<4;face++){
        const end=face>1,s=face%2?1:-1,len=end?h:w,depth=end?w:h;
        const n=max(2,floor(len/(wall?2.55:arena?5:3.8))),unit=(len-1)/n;
        function faceBox(u,Y,v,W,H,D,c,m=stone,lod=0){
          const z=s*(depth/2+v);b(end?z:u,y+Y,end?u:z,end?D:W,H,end?W:D,c,m,lod);
        }
        const balcony=!end&&dorm&&f>0;
        const glassH=ht*(wall?.89:arena?.38:balcony?.71:.57);
        if(!(open&&f===0)&&!balcony)faceBox(0,ht*.52,.059,len-.9,glassH+.18,.1,ink);
        for(let j=0;j<n;j++){
          const u=(j-(n-1)/2)*unit;
          if(!f&&!end&&Math.abs(u)<(open?8:2.7))continue;
          const lit=!wall&&rand()<(dorm?.19:.075);
          const width=unit*(wall?.96:dorm?.75:.84),Y=ht*(arena?.63:.52);
          faceBox(u,Y,.128,width,glassH,.09,lit?0xffce85:rand()<.4?0x526476:0x405468,lit?light:glass);
          faceBox(u,Y,.192,.075,glassH,.06,ink,steel,94);
          faceBox(u,Y+glassH*.24,.192,width,.075,.06,ink,steel,88);
          if(!wall)faceBox(u,Y-glassH*.5,.21,width+.12,.11,.28,ivory,stone,95);
          if(wall||studio||(!dorm&&j%3===0))faceBox(u-unit*.5,ht*.5,.28,wall?.1:.38,ht,.61,wall?ink:studio?tile:ivory);
          if(balcony){
            faceBox(u,1.08,1.24,unit-.08,.08,.08,ink,steel,112);
            faceBox(u,.57,1.17,unit-.09,.88,.09,0xb6b7ac,stone,112);
            faceBox(u,2.55,.99,unit-.34,.047,.05,0xcfcac4,steel,66);
            if(rand()<.4)faceBox(u-.48,1.99,1,.75,1.11,.038,rand()<.55?0x6892ae:ivory,stone,60);
          }
          if(dorm&&end&&j%2===1){faceBox(u,.78,.36,1,.65,.48,0xc5c4b7,stone,85);faceBox(u,.78,.61,.78,.44,.04,ink,stone,72);}
        }
        if(balcony)faceBox(0,.1,.63,w,.19,1.45,ivory);
        if(!end&&k==='class'&&f>0){faceBox(0,.18,.8,w,.28,1.8,ivory);faceBox(0,1.25,1.64,w,.19,.16,ink);}
      }
    }
    b(0,H+.12,0,w+1.15,.28,h+1.15,arena?0x76929b:0x776961);
    for(const s of [-1,1]){
      b(s*w/2,H+.47,0,.3,.76,h+.36,ivory);b(0,H+.47,s*h/2,w,.76,.32,ivory);
      b(s*(w/2-.5),H/2,-h/2-.14,1,H,.5,hall?ivory:col);
      b(s*w*.22,H+.88,1,4,1.34,3.4,0x959896,stone,206);
      for(let j=0;j<5;j++)b(s*w*.22,H+.9,-.74+j*.04,3.86,.09,.15,ink,steel,94);
    }
    if(arena||studio)for(let j=-5;j<=5;j++)b(j*w/11,H+.56+(25-j*j)*.11,0,w/11+.04,.62,h+2.2,arena?0x899fa6:0x9c4e39);
    if(k==='wing')continue;
    if(k==='shop'){
      for(let j=-3;j<=3;j++){
        const u=j*10.6;b(u,3.38,-h/2-1.16,10.49,.27,2.6,j%2?0x21645e:tile);
        const [X,D]=offset(r,u,-h/2-2.5);sign(lib,['海岸书局','花房','便利店','暮光咖啡','茶室','面包坊','照相馆'][j+3],X,3.62,D,5.7,1.16,a);
      }continue;
    }
    const depth=open?4:2.5,span=min(7,w*.34),Y=open?5.7:3.5;
    if(!open)b(0,1.65,-h/2-.13,5.5,3.3,.36,0x374d63,glass);
    for(const s of [-1,1])b(s*span,Y/2,-h/2-depth+.45,.51,Y,.51,ivory);
    b(0,Y+.14,-h/2-depth*.5,span*2+1.6,.28,depth,hall?bronze:ink);b(0,Y-.045,-h/2-depth+.1,span*2+.86,.06,.09,0xffd98f,light);
    for(let i=0;i<3;i++)b(0,.025+i*.034,-h/2-depth+.82+i*.44,span*2-.25,.07,depth+.4-i*.88,0xc8b8a6);
    if(k==='class'){
      for(const side of [-1,1]){
        b(side*(w/2-1),H/2,-h/2-.77,.6,H,1.56,ivory);
        for(let j=0;j<10;j++)b(side*(w/2-1.96),.03+j*.026,-h/2-4+j*.31,1.98,.075+j*.04,.33,ivory,stone,80);
      }
    }
    const [X,D]=offset(r,0,-h/2-depth-.03);
    sign(lib,r.name,X,Y+.62,D,min(8,span*1.65),1.22,a,hall?'#803d2d':'#253e4d');
    if(k==='hall'&&open){
      b(0,H+1,0,16,2,11,ivory);b(0,H+2.28,0,19,.6,13,ink);
      for(const s of [-1,1])b(s*9,H*.54,-h/2-.66,1.45,H*.97,1.3,ivory);
      sign(lib,'暮 光 学 园',x,H-2,d-h/2-1,15,3.25,0,'#864b35');
    }
  }
}
export function furniture(lib){
  const {box,ball,pole,wheel,stone,steel,glass,light,boards,ao,mesh,rand}=lib;
  const jets=[];
  for(const {kind:k,x,d,w,h,height:H} of items){
    const b=(u,y,v,W,Y,D,c,m=stone,a=0)=>box(m,c,x+u,y,d+v,W,Y,D,a);
    const p=(u,y,v,W,Y,c)=>pole(steel,c,x+u,y,d+v,W,Y,W);
    ao(x,d,w+2.5,h+2);
    switch(k){
    case 'gate':
      b(0,H/2,0,w,H,h,ivory);b(0,5.8,-2.59,2.3,11,.4,tile);b(0,5.7,-2.82,.22,11,.09,0xffdb89,light);
      b(0,.49,0,w+1,.98,h+.9,ink);break;
    case 'lodge':b(0,2,0,w,4,h,0xd2af91);b(0,2,-2.57,w-.8,1.66,.17,ink,glass);b(0,4.2,0,w+1,.43,h+1,ink);break;
    case 'rail':case 'wall':{
      const side=h>w,L=max(w,h),n=Math.ceil(L/3);
      for(let j=0;j<=n;j++){
        const t=L*(j/n-.5);b(side?0:t,H/2,side?t:0,.22,H,.22,ivory);
      }
      for(let i=0;i<4;i++)b(0,H*(.22+.25*i),0,w,i===0?.41:.09,h,ink,steel);break;
    }
    case 'bed':
      b(0,.26,0,w,.5,h,0x967155);b(0,.58,0,w-.28,.24,h-.28,0x57704a);
      for(let i=0;i<50;i++)ball(stone,i%3?0x657e37:0xdb8675,x+(rand()-.5)*(w-.45),.68,d+(rand()-.5)*(h-.5),.68,.41,.64,0,72);break;
    case 'lamp':case 'flag':
      p(0,H*.5,0,.15,H,ink);p(0,.43,0,.36,.86,ink);
      if(k==='lamp'){b(0,H,0,1.7,.14,.68,ink);b(0,H-.17,0,1.5,.24,.5,0xffde91,light);}
      else b(1.4,H-1,0,2.8,1.66,.06,0xbf3025);break;
    case 'bench':
      for(const s of [-1,1])b(s, .29,0,.12,.55,.58,ink,steel);
      for(let i=0;i<4;i++)b(0,.55, i*.16-.24,w,.09,.145,0xcc9360,boards);
      b(0,.87,.32,w,.34,.083,0xbc8153,boards);break;
    case 'post':p(0,1.22,0,.14,2.44,ivory);break;
    case 'basket':p(0,1.75,0,.19,3.5,ink);b(0,3.44,0,.15,1.14,1.8,ivory);wheel(steel,tile,x+((x-141)%28?-.35:.35),3.05,d,.55,.55,.55,0,82,PI/2);break;
    case 'stand':
      for(let i=0;i<7;i++)b(0,i*.48,.58*i-1.85,w,.61,.7,i%2?0x859baa:0x577082);
      for(let i=-5;i<=5;i++)b(10*i,2.66,2,.28,5.3,.32,ivory);b(0,5.48,0,w+3,.32,h+3,ivory);break;
    case 'spire':
      p(0,.55,0,4,1.1,ink);for(let i=0;i<8;i++)box(steel,0xc07039,x+1.2*cos(i*.785),5,d+1.2*sin(i*.785),.45,9,.65,i*.785,0,.26);break;
    case 'fountain':
      p(0,.3,0,10,.6,ivory);p(0,.62,0,9.4,.07,0x74adb7);p(0,1.4,0,1.5,2.8,ivory);
      const jet=new T.InstancedMesh(new T.SphereGeometry(.084,5,4),new T.MeshBasicMaterial({color:0xffe3ac}),48);
      jet.position.set(x,deck,-d);jet.boundingSphere=new T.Sphere(new T.Vector3(),8);lib.root.add(jet);jets.push(jet);break;
    case 'car':b(0,.58,0,w,.75,h,ink);b(0,1.1,0,w-.3,.61,h-1.66,0x546c7c,glass);b(0,1.46,0,w-.35,.08,h-1.68,ink);break;
    case 'bike':case 'scooter':
      for(const s of [-1,1])wheel(steel,0x272632,x,.39,d+s*.54,.68,.68,.68,PI/2,75);
      b(0,.56,0,.18,.24,1.18,k==='bike'?0xe7a633:0x67a0a3);p(0,.91,.51,.07,.68,ink);b(0,1.24,.5,.65,.09,.09,ink);b(0,.87,-.32,.28,.14,.57,ink);break;
    case 'board':case 'bus':
      for(const s of [-1,1])p(s*(w*.5-.12),H/2,0,.13,H,ink);
      b(0,H,0,w,.16,h,ink);b(0,H*.62,.12,w,.54*H,.16,0x467a81,glass);sign(lib,k==='bus'?'校 园 巴 士   01':'← 图书馆   体育馆 →',x,H*.66,d-.08,w*.9,.86);break;
    default:b(0,H/2,0,w,H,h,k==='vend'?tile:ink);b(0,H*.68,-h/2,w*.9,H*.49,.1,0x85a9ad,glass);
    }
  }
  box(stone,0x873e2e,0,9.95,-465,37,3.4,4.9);box(stone,0xe2c09e,0,11.87,-465,41,.52,6.3);
  box(steel,bronze,0,8.36,-465,38,.39,5.6);box(light,0xffdd91,0,8.12,-467.5,35,.083,.18);
  sign(lib,'暮  光  学  园',0,10,-467.52,15,2.96,0,'#873e2e');sign(lib,'暮  光  学  园',0,10,-462.48,15,2.96,PI,'#873e2e');
  for(const s of [-1,1])box(stone,ivory,221+s*52.5,2.48,-400,.16,.16,7.45);
  const dust=new T.BufferGeometry(),pts=new Float32Array(200*3);
  dust.setAttribute('position',new T.BufferAttribute(pts,3));
  const falling=new T.Points(dust,new T.PointsMaterial({color:0xffc574,size:.07}));falling.frustumCulled=false;lib.root.add(falling);
  return (t,pos)=>{
    for(const jet of jets){
      const matrix=new T.Matrix4();
      for(let i=0;i<48;i++){const a=i*2.4,u=(a+t*.8)%1;jet.setMatrixAt(i,matrix.makeTranslation(4*u*cos(a),2.8+5*u-7*u*u,4*u*sin(a)));}
      jet.instanceMatrix.needsUpdate=true;
    }
    for(let i=0;i<200;i++){pts[3*i]=pos.x+sin(i*34)*22+sin(t+i);pts[3*i+1]=deck+8-(t*.83+i*53.51)%8;pts[3*i+2]=pos.z+cos(i*4.3)*22;}
    dust.attributes.position.needsUpdate=true;
  };
}
