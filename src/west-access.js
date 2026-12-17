// West gate in local metres. The fixed housings are also the parked extent of
// the moving leaves. During a duel the leaves stay parked on every machine.
export const drive={d:-465.35,outer:5.48,clear:3.16,height:1.61,depth:.58};
export const walkGates=[-16,-14,14,16];
export const walkD=-465.3;
export function opening(x,d,centre,driveway,battle){
  if(battle)return 1;
  const span=driveway?drive.clear+.75:1.15;
  const distance=Math.hypot(Math.max(0,Math.abs(x-centre)-span),d-(driveway?drive.d:walkD));
  const f=Math.max(0,Math.min(1,((driveway?9:3.6)-distance)/(driveway?6:2)));
  return f*f*(3-2*f);
}
export function addAccess(put){
  for(const side of [-1,1]){
    const place=(kind,x,...args)=>put(kind,side*x,...args);
    place('vehicle',(drive.outer+drive.clear)/2,drive.d,drive.outer-drive.clear,drive.depth,drive.height);
    place('iron',11.94,walkD,1.54,.24,4.05);
    place('iron',18.1,walkD,1.56,.24,4.05);
    place('shelter',15,walkD,7.76,4.9,3.43,3.18);
    for(const x of [11.34,18.65])for(const delta of [-2,2])place('canopyPost',x,walkD+delta,.12,.12,3.23);
    for(const x of [13,15,17]){
      place('reader',x,walkD,.44,1.86,1.07);
      for(const dz of [-.64,.64])place('scanner',x,walkD+dz,.25,.25,1.51);
    }
  }
}
