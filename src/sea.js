import * as T from 'three';

export const SUN_AZ = .315;

// A periodic spectrum split into wave groups moving at different phase velocities.
function waveField() {
  const n=256, pixels=new Uint8Array(n*n*4), table=new Float32Array(n);
  for (let i=0;i<n;i++)table[i]=Math.sin(2*Math.PI*i/n);
  let seed=5788;
  const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296;
  const dx=new Float32Array(n*n),dy=new Float32Array(n*n);
  for(let i=0;i<180;i++) {
    const freq=3*Math.pow(17,rnd()), a=(rnd()-.5)*2.7;
    const x=Math.round(Math.sin(a)*freq), y=Math.round(Math.cos(a)*freq);
    const phase=Math.floor(rnd()*256), amp=5.4/freq;
    for(let v=0,k=0;v<n;v++) for(let u=0,j=phase+v*y;u<n;u++,k++,j+=x) {
      const z=amp*table[j&255]; dx[k]+=x*z; dy[k]+=y*z;
    }
  }
  for(let i=0;i<n*n;i++) {
    pixels[4*i]=Math.min(255,Math.max(0,128+dx[i]));
    pixels[4*i+1]=Math.min(255,Math.max(0,128+dy[i]));
    pixels[4*i+3]=255;
  }
  const t=new T.DataTexture(pixels,n,n);
  t.wrapS=t.wrapT=T.RepeatWrapping; t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter; t.generateMipmaps=t.needsUpdate=true;
  return t;
}

const atmosphere = /* glsl */`
uniform vec3 sun;
uniform sampler2D clouds;
uniform float dusk, time,weather;
const float PI=3.14159265;
vec3 sky(vec3 d, float detail, float blur) {
  float elev=asin(clamp(d.y,0.,1.));
  vec2 uv=vec2(.6089+(atan(d.x,-d.z)-.315)/(2.*PI)+.002*sin(time*.024),
               clamp(elev*.63662,.001,.999));
  vec3 photo=texture2D(clouds,uv,blur).rgb;
  float lum=dot(photo,vec3(.29,.57,.14));
  float da=length(d-sun);
  float warm=exp(-elev*3.4)*(.45+.55*exp(-da*1.5));
  float night=smoothstep(.49,1.,dusk);
  float after=smoothstep(.14,.91,dusk);
  float bright=1.-smoothstep(.53,.76,dusk);
  float v=smoothstep(.39,1.,lum);
  float mist=exp(-elev*12.);
  float haze=exp(-da*3.1);
  if(weather>.5){
    float veil=smoothstep(.03,.44,elev);
    float tint=1.-smoothstep(.25,.94,dusk);
    float overcast=texture2D(clouds,uv+vec2(.17+.00034*time,.053),blur+2.1).r;
    float cloud=(lum-.7)*.27+(overcast-.65)*.32;
    vec3 outColor=vec3(0.);
    if(weather>1.5){
      vec3 fog=mix(vec3(.74,.82,.81),vec3(.94,.94,.859),haze*.85);
      outColor=mix(fog,vec3(.277,.436,.489)+cloud,veil);
      outColor+=vec3(.095,.052,.031)*exp(-da*5.)*tint;
      outColor=mix(outColor,vec3(.053,.12,.171)+.065*cloud+mist*vec3(.14,.17,.153)+haze*.078,
        smoothstep(.11,1.,dusk));
    } else {
      outColor=mix(vec3(.939,.82,.794),vec3(.306,.435,.647)+cloud*1.5,veil);
      outColor=mix(outColor,vec3(.854,.898,.963),.42*(1.-haze));
      outColor+=vec3(.46,.157,.023)*haze*tint;
      outColor=mix(outColor,vec3(.05,.089,.196)+.21*cloud+mist*vec3(.13,.13,.172)+haze*vec3(.21,.061,.1),
        smoothstep(.12,1.,dusk));
      float disk=1.-smoothstep(.028,.034,da);
      outColor=mix(outColor,vec3(1.,.978,.89),disk*bright*detail);
    }
    return clamp(outColor,0.,1.);
  }
  vec3 low=mix(vec3(.29,.20,.30),vec3(.99,.48,.20),v);
  low+=vec3(.22,.37,.29)*v*v+vec3(.36,.12,.005)*mist;
  vec3 high=mix(vec3(.10,.18,.32),vec3(.87,.65,.59),v);
  high+=vec3(.38,.32,.16)*smoothstep(.74,.99,lum);
  vec3 col=mix(high,low,clamp(warm*1.7,0.,1.));
  col+=(photo-lum)*vec3(1.98,1.27,1.1);
  float top=smoothstep(.12,.462,elev);
  col=mix(col,col*vec3(.46,.68,.96)+vec3(.01,.008,.05),top*(1.-.68*smoothstep(.72,1.,v)));
  col=mix(col,vec3(1.04,.47,.18),mist*.37);
  col+=vec3(.27,.04,-.04)*haze;
  vec3 late=mix(vec3(.09,.115,.24),vec3(.66,.25,.32),v)*(.64+.36*warm);
  late+=vec3(.53,.18,.0)*warm + vec3(.6,.21,.035)*haze + vec3(.18,.035,.0)*mist;
  col=mix(col,late,after*.86);
  vec3 blue=mix(vec3(.028,.047,.12),vec3(.22,.24,.41),v*.84);
  blue+=vec3(.32,.12,.084)*pow(warm,2.)+vec3(.29,.085,.06)*haze;
  col=mix(col,blue,night*.93);
  float fireworks=exp(-da*8.);
  vec3 glow=vec3(1.,.46,.055)*pow(fireworks,1.35)*.56+vec3(.4,.33,.23)*pow(fireworks,4.);
  col+=glow*(1.-night)*mix(.53,1.,bright);
  float rad=.032;
  float disk=1.-smoothstep(rad-.0007,rad+.0007,da);
  col+=detail*bright*vec3(.5,.46,.34)*exp(-abs(da-rad)*103.);
  col=mix(col,vec3(1.,1.,.88),disk*bright*detail);
  return clamp(col,0.,1.18);
}
`;

export function ocean(scene, cloudMap, renderer,climate) {
  cloudMap.wrapS=T.RepeatWrapping;
  const mirror = new T.WebGLRenderTarget(656,400,{depthBuffer:true});
  mirror.texture.colorSpace=T.SRGBColorSpace;
  const reflected=new T.PerspectiveCamera();
  reflected.layers.set(1);
  const matrix=new T.Matrix4(), direction=new T.Vector3();
  const shared={...climate,sun:{value:new T.Vector3()},dusk:{value:0},time:{value:0},clouds:{value:cloudMap}};
  const dome=new T.Mesh(new T.SphereGeometry(1900,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:shared,
    vertexShader:`
      varying vec3 dir;
      void main(){dir=position; gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}
    `,
    fragmentShader:atmosphere+`
      varying vec3 dir;
      float hash(vec2 p) { return fract(52.982*fract(dot(p,vec2(.06711056,.00583715)))); }
      void main(){
        vec3 ray=normalize(dir);
        vec3 c=sky(ray,1.,-.25);
        if(dusk>.63 && ray.y>.04 && weather<1.5){
          vec2 st=ray.xz/(ray.y+.32)*208.;
          vec2 cell=floor(st);
          float seed=hash(cell);
          float star=1.-smoothstep(.0,.31,length(fract(st)-.24-.52*vec2(hash(cell*1.6),hash(cell*2.3))));
          star*=smoothstep(.987,1.,seed)*(.8+.2*sin(2.*time+cell.y));
          c+=star*smoothstep(.63,.98,dusk)*smoothstep(.04,.32,ray.y);
        }
        gl_FragColor=vec4(c+(hash(gl_FragCoord.xy)-.5)*.005,1.);
      }
    `
  }));
  dome.frustumCulled=false; dome.renderOrder=5; scene.add(dome);

  const plane = new T.PlaneGeometry(2,2,150,150);
  plane.rotateX(-Math.PI/2);
  const p=plane.attributes.position;
  // Concentrate vertices around the viewer, keeping a continuous far horizon.
  function stretch(x) { return x*(16+24*x*x+1490*Math.pow(x,10)); }
  for(let i=0;i<p.count;i++) p.setXYZ(i,stretch(p.getX(i)),0,stretch(p.getZ(i)));
  const water=new T.Mesh(plane,new T.ShaderMaterial({
    uniforms:{...shared, waves:{value:waveField()}, reflected:{value:mirror.texture},project:{value:matrix}},
    vertexShader:`
      varying vec3 world;
      varying vec2 slope;
      uniform float time,weather;
      void wave(vec2 k, float rate, float height){
        float a=dot(k,world.xz)-rate*time;
        world.y+=height*sin(a); slope+=height*k*cos(a);
      }
      void main(){
        world=position+vec3(cameraPosition.x,0.,cameraPosition.z);
        slope=vec2(0.);
        wave(vec2(.41,-1.35),1.42,.054);
        wave(vec2(1.4,2.11),1.85,.025);
        wave(vec2(-.57,3.8),2.48,.014);
        wave(vec2(-1.74,1.33),1.77,.018);
        wave(vec2(-.47,-.5),1.07,.078);
        float amp=weather>1.5?.22:(weather>.5?.63:.16);
        world.y*=amp;slope*=amp;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }
    `,
    fragmentShader:atmosphere+`
      uniform sampler2D waves,reflected;
      uniform mat4 project;
      varying vec3 world;
      varying vec2 slope;
      vec2 ripples(vec2 p){return texture2D(waves,p).xy-.5;}
      // Two independent sheets of circular ripples on the lake.
      vec2 ring(vec2 pos){
        vec2 cell=floor(pos);
        vec3 seed=fract(vec3(cell.xyx)*vec3(.1031,.103,.0973));
        seed+=dot(seed,seed.yzx+33.33);
        vec3 q=fract((seed.xxy+seed.yzz)*seed.zyx);
        vec2 dp=fract(pos)-.28-.44*q.xy;
        float age=fract(time*1.11+q.z);
        float r=length(dp);
        float x=(r-age*.31);
        return dp/(r+.001)*cos(180.*x)*exp(-630.*x*x)*(1.-age)*smoothstep(0.,.08,age);
      }
      void main(){
        vec3 dir=normalize(world-cameraPosition);
        float dist=distance(world,cameraPosition);
        vec2 p=world.xz;
        vec2 w1=ripples(p*vec2(.036,.047)+time*vec2(.003,.017));
        vec2 w2=ripples(p*vec2(.083,.107)-time*vec2(.011,.021));
        vec2 w3=ripples(p*vec2(.23,.29)+time*vec2(-.027,.035));
        vec2 w4=ripples(p*vec2(.49,.63)+time*vec2(.06,-.045));
        vec2 gradient=slope*.64/(1.+dist*.009)+w1*.24+w2*.19+w3*.124+w4*.063;
        if(weather<.5)gradient*=.14+.09*(1.-smoothstep(3.,28.,dist));
        if(weather>1.5){
          gradient*=.23;
          if(dist<22.)gradient+=(ring(p*1.4)+ring(p*1.74+.15))*.076*(1.-smoothstep(8.,22.,dist));
        }
        vec3 n=normalize(vec3(-gradient.x,1.,-gradient.y));
        vec3 r=reflect(dir,n);
        float facing=clamp(dot(n,-dir),0.,1.);
        float fresnel=.18+.82*pow(1.-facing,3.4);
        vec4 clip=project*vec4(world.x,0.,world.z,1.);
        vec2 delta=vec2(dot(gradient,normalize(vec2(-dir.z,dir.x)+.00001)),dot(gradient,dir.xz));
        vec2 uv=clip.xy/clip.w*.5+.5;
        vec2 off=vec2(delta.x*.25,delta.y)*(.19+1.43/(dist+2.));
        if(weather<.5){
          off*=vec2(.58,.48);
          // Short cross-ripples break up vertical light bands without smearing the skyline.
          off.y+=w3.y*.008*(1.-smoothstep(28.,92.,dist));
        }
        vec4 reflectedCol=texture2D(reflected,clamp(uv+off,.001,.999));
        vec3 reflectedRay=normalize(vec3(r.x,max(.016,abs(r.y)),r.z));
        vec3 c=sky(reflectedRay,0.,2.8)*vec3(.96,.95,1.);
        float night=smoothstep(.46,.98,dusk);
        float glint=length(r-sun);
        float streak=abs(dot(dir.xz,vec2(sun.z,-sun.x)));
        vec3 deep=mix(vec3(.027,.124,.184),vec3(.009,.027,.067),night);
        vec3 sea=mix(deep,c,clamp(fresnel+.09,.0,1.));
        sea+=vec3(.38,.19,.075)*pow(1.-streak,8.)*exp(-facing*2.)*(1.-night);
        float scatter=.42*exp(-glint*13.)+2.58*exp(-glint*41.)+3.8*exp(-glint*122.);
        sea+=scatter*vec3(1.,.76,.34)*(1.-smoothstep(.47,.687,dusk));
        if(weather>.5){
          bool rain=weather>1.5;
          deep=mix(rain?vec3(.073,.213,.22):vec3(.064,.168,.256),vec3(.019,.046,.093),night);
          sea=mix(deep,c*(rain?vec3(.88,.935,.92):vec3(.83,.864,.91)),clamp(fresnel+.07,.0,1.));
          if(!rain)sea+=vec3(.7,.46,.22)*scatter*.34*(1.-smoothstep(.49,.72,dusk));
        }
        float alpha=reflectedCol.a*(.74+.26*(1.-facing));
        vec3 land=pow(max(vec3(0.),reflectedCol.rgb),vec3(.4545));
        if(weather<.5){
          float mirrorWeight=.41+.57*pow(1.-facing,1.65);
          vec3 glass=mix(deep,land*vec3(1.,.96,.93),mirrorWeight);
          float shimmer=pow(max(0.,1.-abs(w2.y+w3.x*.55)),10.);
          float path=exp(-streak*24.)*(1.-smoothstep(.43,.73,dusk));
          glass+=vec3(.32,.125,.028)*shimmer*smoothstep(.42,.93,land.r);
          sea=mix(sea,glass,reflectedCol.a);
          sea+=vec3(.55,.28,.086)*path*shimmer*(1.-.8*reflectedCol.a);
          sea=mix(sea,vec3(.98,.55,.32),.12*exp(-abs(dir.y)*18.)*(1.-night));

        }else sea=mix(sea,mix(deep,land,weather>1.5?.94:.79),alpha*.95);
        if(weather<.5){
          float edge=min(340.-abs(world.x),250.-abs(world.z-250.));
          float extra=abs(world.x)<52.&&world.z<0.?0.:2.4+1.5*sin(world.x*.09-world.z*.14)+.79*sin(world.x*.37+world.z*.31);
          float foam=1.-smoothstep(.25,1.85,abs(edge+extra+5.45+.54*sin(time*1.5+world.x*.5)+w2.x*1.45));
          sea=mix(sea,vec3(.98,.88,.73),foam*(.41+w3.x*.39));
        }
        sea=mix(sea,c*.87,smoothstep(155.,1250.,dist)*.48);
        gl_FragColor=vec4(sea,1.);
      }
    `
  }));
  water.frustumCulled=false;
  water.renderOrder=3;
  scene.add(water);
  let last=-1, lastDusk=-1;
  return (camera, t, dusk, refresh,quality='high')=>{
    // Preserve the viewport aspect and limit the reflection cost on smaller devices.
    const {width,height}=renderer.domElement;
    const cap={smooth:640,high:1280,ultra:2048}[quality];
    const scale=Math.min(1,cap/Math.max(width,height));
    const w=Math.max(1,Math.round(width*scale)),h=Math.max(1,Math.round(height*scale));
    if(mirror.width!==w||mirror.height!==h){mirror.setSize(w,h);refresh=true;}
    const el=.112-dusk*.186;
    shared.time.value=t; shared.dusk.value=dusk;
    shared.sun.value.set(Math.sin(SUN_AZ)*Math.cos(el),Math.sin(el),-Math.cos(SUN_AZ)*Math.cos(el));
    const campus=climate.weather.value===0;
    const inland=campus&&camera.position.y<12&&camera.position.z>52&&camera.position.z<452&&Math.abs(camera.position.x)<292;
    // The mirror is below the horizon and completely hidden by land away from shore and ponds.
    const {x,z}=camera.position;
    const dry=inland&&Math.abs(z-81)>52&&Math.hypot(x-150,z-305)>96&&Math.hypot(x+133,z-404)>86&&Math.hypot(x,z-155)>70;
    if(dry&&t-last<.22&&quality!=='ultra')return;
    const interval=quality==='smooth'?.083:.033;
    if(campus&&last>=0&&t-last<(inland?interval:interval*.5)&&quality!=='ultra')return;
    if(refresh || last<0 || t-last>.14 || Math.abs(dusk-lastDusk)>.02){
      last=t; lastDusk=dusk;
      reflected.position.copy(camera.position); reflected.position.y*=-1;
      camera.getWorldDirection(direction); direction.y*=-1;
      reflected.lookAt(direction.add(reflected.position));
      reflected.projectionMatrix.copy(camera.projectionMatrix);
      reflected.updateMatrixWorld();
      matrix.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse);
      const shadowRefresh=renderer.shadowMap.needsUpdate;renderer.shadowMap.needsUpdate=false;renderer.setRenderTarget(mirror);
      renderer.setClearColor(0x000000,0);
      renderer.render(scene,reflected);
      renderer.setRenderTarget(null);renderer.shadowMap.needsUpdate=shadowRefresh;
    }
  };
}
