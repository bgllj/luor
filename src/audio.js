// The sea uses two filtered noise layers, each with its own slow swell.
const sound = (() => {
  let ctx, master, buffer, on = true, next, beat = 0, footTime = -1,season=0,drip=0;
  const atmosphere=[];
  function weather(index){
    season=index;
    const levels=[[1,0,0],[.35,1,0],[.17,0,1]][season];
    atmosphere.forEach((v,i)=>v.gain.setTargetAtTime(levels[i],ctx.currentTime,.33));
  }
  function start() {
    if (!on || !window.AudioContext) return;
    if (ctx) { if(ctx.state==='suspended') ctx.resume().catch(()=>{}); return; }
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);
    buffer = ctx.createBuffer(1, ctx.sampleRate*7, ctx.sampleRate);
    const a = buffer.getChannelData(0);
    for(let i=0; i<a.length; i++) a[i] = Math.random()*2-1;
    for(let i=0;i<3;i++){
      const bus=ctx.createGain();bus.gain.value=0;bus.connect(master);atmosphere.push(bus);
    }
    weather(season);
    for (const [freq, gain, period, kind] of [[370, .115, 8.2,0], [1350, .032, 5.8,0],[540,.062,12,1],[235,.084,17,1],[2100,.084,13,2],[7600,.028,8,2]]) {
      const s=ctx.createBufferSource(), f=ctx.createBiquadFilter(), v=ctx.createGain();
      s.buffer=buffer; s.loop=true; f.type='lowpass'; f.frequency.value=freq; f.Q.value=-2;
      v.gain.value=gain;
      const lfo=ctx.createOscillator(), depth=ctx.createGain();
      lfo.frequency.value=1/period; depth.gain.value=gain*(kind===2?.12:.76);
      lfo.connect(depth).connect(v.gain); lfo.start();
      s.connect(f).connect(v).connect(atmosphere[kind]); s.start(0, period%3);
    }
    master.gain.setTargetAtTime(.72,ctx.currentTime,.65);
    next=ctx.currentTime+.4;
  }
  function note(midi, strength=.1, duration=2, delay=0, attack=.01) {
    if (!ctx || !on) return;
    const now=ctx.currentTime+delay;
    const pitch=440*Math.pow(2,(midi-69)/12);
    for(const [k, mult] of [[1,1],[2.001,.22],[3.995,.046]]) {
      const o=ctx.createOscillator(), v=ctx.createGain();
      o.frequency.value=pitch*k;
      v.gain.setValueAtTime(.00001,now);
      v.gain.linearRampToValueAtTime(strength*mult,now+attack);
      v.gain.exponentialRampToValueAtTime(.00001,now+duration/Math.sqrt(k));
      o.connect(v).connect(master); o.start(now); o.stop(now+duration+.05);
    }
  }
  function noise(freq, strength, duration) {
    if(!ctx || !on) return;
    const t=ctx.currentTime, s=ctx.createBufferSource(), f=ctx.createBiquadFilter(), v=ctx.createGain();
    s.buffer=buffer; f.frequency.value=freq; f.Q.value=-3;
    v.gain.setValueAtTime(strength,t); v.gain.exponentialRampToValueAtTime(.0001,t+duration);
    s.connect(f).connect(v).connect(master); s.start(t,Math.random()*5,duration);
  }
  const chords = [[41,53,60,64,69,72,76],[43,55,62,67,69,74,79],[40,52,59,64,67,71,76],[45,57,64,67,72,76,79],
    [41,53,60,65,69,72,76],[48,55,60,64,67,72,76],[38,50,57,62,65,69,74],[43,55,62,67,69,74,79]];
  function tick() {
    if(ctx&&on&&!document.hidden&&season===2&&ctx.currentTime>drip){
      noise(2400+Math.random()*4800,.024+Math.random()*.055,.04+Math.random()*.1);
      drip=ctx.currentTime+.038+Math.random()*.105;
    }
    if (!ctx || !on || ctx.currentTime<next || document.hidden) return;
    const chord=chords[Math.floor(beat/8)%chords.length], i=beat%8;
    if(!i) { note(chord[0],.07,6,0,.18); note(chord[3],.035,5,.08,.32); }
    const j=[1,2,4,-1,5,3,4,-1][i];
    if(j>=0 && (i<3 || Math.random()>.32)) {
      const n=chord[j+(i===4 && Math.random()<.45?1:0)];
      note(n,.042+Math.random()*.019,3.7,0,.018); note(n,.013,2.5,.38,.03);
    }
    next=ctx.currentTime+.64; beat++;
  }
  return {
    start,tick,weather,
    toggle() {
      on=!on; start();
      if(ctx) master.gain.setTargetAtTime(on?.72:0,ctx.currentTime,.09);
      if (on) note(72,.06,1.8); return on;
    },
    visibility() { if(ctx) {if(document.hidden) ctx.suspend(); else if(on) ctx.resume().catch(()=>{});} },
    paddle() {noise(1220,.105,.61);},
    step(wood=false) {
      if(!ctx || ctx.currentTime-footTime<.27) return;
      footTime=ctx.currentTime;
      if(season===1){noise(1640,.095,.31);noise(620,.057,.19);return;}
      if(season===2)noise(2950,.054,.12);
      noise(wood?490:940,.1,.17); if(wood)note(45,.025,.14);
    },
    cast(spell){
      if(spell==='rise'){[55,62,67,74].forEach((n,i)=>note(n,.035,.56,i*.088));}
      else if(spell==='ready'){note(88,.052,.88);note(95,.029,.95,.053);}
      else if(spell==='seal'){noise(310,.22,.64);[43,55,67,74,86].forEach((n,i)=>note(n,.066,1.27,.02*i));}
      else if(spell==='flame'){noise(460,.19,.4);note(52,.08,.39);note(64,.047,.35,.04);}
      else if(spell==='ward'){[74,81,86,90].forEach((n,i)=>note(n,.055,1.15,.055*i));}
      else {note(76,.044,.18);note(88,.032,.36,.035);}
    },
    chime(i) { const n=[72,74,76,79,81,84,88][i%7];note(n,.1,2);note(n+7,.052,1.7,.09); },
    click() { noise(3200,.28,.085);setTimeout(()=>noise(1750,.31,.12),90); },
    land() {noise(620,.18,.23);},
    finish() { [60,67,72,76,79,84,88].forEach((n,i)=>note(n,.065,4,i*.16)); }
  };
})();
export default sound;
