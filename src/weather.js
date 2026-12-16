import * as T from 'three';

// Shared shader inputs for clouds, water, land and the walking surface.
export function climate(){
  return {weather:{value:0},elapsed:{value:0},evening:{value:0}};
}

// Wrap a volume of precipitation around the camera in world space. In particular,
// turning or walking does not turn or drag the flakes along with the viewer.
export function precipitation(scene, uniforms, renderer){
  function volume(snow){
    const count=snow?8400:6700;
    const geo=new T.BufferGeometry(), coords=[], extra=[];
    for(let i=0;i<count;i++){
      const x=Math.random(),y=Math.random(),z=Math.random(),seed=Math.random();
      for(let j=0;j<(snow?1:2);j++){
        coords.push(x,y,z);extra.push(seed,j);
      }
    }
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.setAttribute('particle',new T.Float32BufferAttribute(extra,2));
    const shader=new T.ShaderMaterial({
      uniforms:{...uniforms,pixels:{value:1}},transparent:true,depthWrite:false,
      defines:snow?{FLAKE:1}:{},
      vertexShader:`
        attribute vec2 particle;
        uniform float elapsed, pixels;
        varying float alpha;
        void main(){
          float f=particle.x;
          vec3 box=vec3(33.,15.,33.);
          vec3 p=position*box;
          #ifdef FLAKE
            float angle=6.283*position.y+elapsed*(.58+f);
            p+=vec3(.63*elapsed+.41*sin(angle),-(.78+f*.94)*elapsed,.47*cos(angle)+.09*elapsed);
          #else
            p+=vec3(1.3,-10.5-f*4.,-.36)*elapsed;
          #endif
          p=mod(p-cameraPosition+.5*box,box)-.5*box;
          vec3 world=p+cameraPosition;
          float dist=length(p);
          float floorY=abs(world.x)<(world.z< -45.87?3.66:1.58)&&world.z>-52.05&&world.z<4.1?1.44:0.;
          if(abs(abs(world.x)-38.)<(world.z< -34.87?3.66:1.58)&&world.z>-41.05&&world.z< -3.65)floorY=1.44;
          alpha=(1.-smoothstep(9.,16.,dist))*smoothstep(.02,.19,world.y-floorY)*smoothstep(.18,1.1,dist);
          #ifdef FLAKE
            float size=mix(.018,.054,f*f);
            float defocus=1.-smoothstep(.24,2.2,dist);
            gl_PointSize=clamp(size*pixels/max(.45,dist)*(1.+1.2*defocus),1.25,74.);
            alpha*=(.46+.53*f)*(1.-.83*defocus);
          #else
            world+=vec3(-.026,.23+.14*f,.006)*particle.y;
            alpha*=(.07+.24*f)*(.45+.55*particle.y)*clamp(pixels/800.,.8,1.55);
          #endif
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:`
        varying float alpha;
        uniform float evening;
        void main(){
          float a=alpha;
          #ifdef FLAKE
            vec2 xy=gl_PointCoord*2.-1.;
            a*=1.-smoothstep(.18,1.,dot(xy,xy));
            vec3 color=mix(vec3(.99,.999,1.),vec3(.63,.77,.96),evening);
          #else
            vec3 color=mix(vec3(.85,.94,1.),vec3(.47,.67,.78),evening);
          #endif
          gl_FragColor=vec4(color,a);
        }`
    });
    const a=snow?new T.Points(geo,shader):new T.LineSegments(geo,shader);
    a.frustumCulled=false;a.renderOrder=10;
    a.onBeforeRender=(_,__,camera)=>{shader.uniforms.pixels.value=renderer.domElement.height*camera.projectionMatrix.elements[5]*.5;};
    scene.add(a);return a;
  }
  const flakes=volume(true),drops=volume(false);
  return (t,dusk)=>{
    uniforms.elapsed.value=t;uniforms.evening.value=dusk;
    flakes.visible=uniforms.weather.value===1;drops.visible=uniforms.weather.value===2;
  };
}

const surfaceGLSL=`
  uniform float weather,evening,elapsed;
  varying vec3 vPlace, vUp;
  float fleck(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float grain(vec2 p){
    vec2 f=fract(p);f=f*f*(3.-2.*f);
    vec2 c=floor(p);
    return mix(mix(fleck(c),fleck(c+vec2(1,0)),f.x),
      mix(fleck(c+vec2(0,1)),fleck(c+vec2(1)),f.x),f.y);
  }
`;

// Accumulation uses the original geometric surface normal, before the wood
// normal map. Use a separate path down the middle where boots wear snow away.
export function weatherMaterial(mat,uniforms,kind='general'){
  mat.customProgramCacheKey=()=> 'coast-'+kind;
  mat.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader='varying vec3 vPlace,vUp;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vPlace=(modelMatrix*vec4(position,1.)).xyz;
      vUp=normalize(mat3(modelMatrix)*normal);
    `);
    shader.fragmentShader=surfaceGLSL+shader.fragmentShader.replace('#include <opaque_fragment>',`
      if(weather>.5){
        vec2 p=vPlace.xz;
        #if defined(PATH_SNOW) || defined(TIMBER)
          if(abs(p.x)>32.)p-=vec2(sign(p.x)*38.,11.);
        #endif
        float up=max(vUp.y,0.);
        float flakes=grain(p*3.15)*.65+grain(p*13.2)*.25+grain(p*79.)*.1;
        float path=abs(p.x+.15*sin(p.y*.83)+.21*sin(p.y*.35));
        float cover=smoothstep(.48,.67,up+.53*(flakes-.51));
        float lampZ=mod(p.y+2.92+(p.x<0.?0.:6.18)+6.18,12.36)-6.18;
        float lamp=exp(-1.32*length(vec2(abs(p.x)-1.52,lampZ)));
        float late=smoothstep(.08,1.,evening);
        if(weather<1.5){
          vec3 snow=mix(vec3(.66,.807,.923),vec3(.082,.144,.24),late);
          snow*=.67+.38*flakes+.085*vUp.z-.06*vUp.x;
          #ifdef PATH_SNOW
            float track=smoothstep(.24,.7,flakes+.32*path);
            float dirt=grain(p*vec2(2.,5.5))*.56+grain(p*22.)*.34+flakes*.1;
            cover*=mix(smoothstep(.34,.73,dirt)*.85,1.,smoothstep(.44,1.12,path+.52*(flakes-.5)));
            snow*=.89+.11*track;
          #endif
          #ifdef NEEDLES
            cover=smoothstep(.33,.77,flakes+.105*sin(vPlace.y*6.))*.51;
          #endif
          outgoingLight=mix(outgoingLight,snow,cover);
        } else {
          #ifdef PATH_SNOW
            float spec=pow(1.-clamp(normalize(cameraPosition-vPlace).y,0.,1.),2.);
            float pool=smoothstep(.31,.68,flakes);
            float textureMask=.4+.6*clamp(outgoingLight.r*18.,0.,1.);
            float wave=.84+.16*sin(vPlace.z*98.+elapsed*2.+flakes*80.);
            outgoingLight*=.62;
            outgoingLight+=mix(vec3(.49,.67,.68),vec3(.06,.12,.17),late)*
              textureMask*up*spec*wave*(.08+.61*pool);
          #endif
        }
        #if defined(PATH_SNOW) || defined(TIMBER)
          outgoingLight+=vec3(.64,.232,.052)*lamp*(.33+.67*up)*(.35+.85*late);
        #endif
      }
      #ifdef PATH_SNOW
        if(weather<.5 && vUp.y>.6){
          vec2 deck=vPlace.xz;
          if(abs(deck.x)>32.)deck-=vec2(sign(deck.x)*38.,11.);
          vec3 eye=normalize(cameraPosition-vPlace);
          float grazing=pow(1.-clamp(eye.y,0.,1.),3.);
          float varnish=.4+.6*grain(deck*vec2(2.6,32.));
          float sunset=pow(max(0.,dot(eye,normalize(vec3(-.31,.13,.95)))),65.);
          float lampZ=mod(deck.y+2.92+(deck.x<0.?0.:6.18)+6.18,12.36)-6.18;
          vec2 lamp=vec2(abs(deck.x)-1.5,lampZ);
          float edge=smoothstep(.08,.42,length(lamp));
          outgoingLight*=.62+.38*edge;
          outgoingLight+=varnish*grazing*(vec3(.068,.075,.11)+vec3(.73,.29,.065)*sunset)*(1.-.92*evening);
          outgoingLight+=vec3(.56,.19,.032)*exp(-1.65*length(lamp))*(.38+varnish)*edge;
        }
      #endif
      #include <opaque_fragment>
    `);
    if(kind!=='general')shader.fragmentShader='#define '+kind+' 1\n'+shader.fragmentShader;
  };
  return mat;
}
