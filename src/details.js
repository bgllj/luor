import * as T from 'three';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const pi=Math.PI;
// Group static trim by material to keep draw calls low on phones.
export function details(parent,build){
  const batches=new Map();
  function add(shape,mat,x,y,z,rx=0,ry=0,rz=0){
    const g=shape.index?shape.toNonIndexed():shape;
    g.rotateX(rx);g.rotateY(ry);g.rotateZ(rz);g.translate(x,y,z);
    if(!batches.has(mat))batches.set(mat,[]);
    batches.get(mat).push(g);
  }
  function box(mat,x,y,z,w,h,d,r=.004,...rot){
    add(new RoundedBoxGeometry(w,h,d,2,r),mat,x,y,z,...rot);
  }
  function disc(mat,z,r,h,x=0,y=0,n=32){
    add(new T.CylinderGeometry(r,r,h,n),mat,x,y,z,pi/2);
  }
  function loop(mat,z,r,t,x=0,y=0){
    add(new T.TorusGeometry(r,t,8,48),mat,x,y,z);
  }
  function limb(mat,a,b,r1,r2=r1){
    const v=b.clone().sub(a),mid=a.clone().lerp(b,.5);
    const shape=new T.CylinderGeometry(r2,r1,v.length(),16);
    shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
    add(shape,mat,mid.x,mid.y,mid.z);
  }
  build({add,box,disc,loop,limb});
  for(const [mat,parts] of batches){
    parent.add(new T.Mesh(mergeGeometries(parts),mat));
    for(const g of parts)g.dispose();
  }
}
