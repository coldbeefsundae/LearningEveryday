/* StarQuest · Mythicals · Shrine music (26.11.181)
   Made by code while it plays (no music files). Quiet, slow, looping.
   It grows with her collection: tier = which awakening this is (1..12).
     1+  : low hum + music-box melody
     4+  : slow soft chords underneath
     8+  : high echo notes on top
     12  : a second, lower melody joins (the shrine is complete)
   Star chimes: one music-box note per star as the constellation lights up.
   Use: Shrine.start(ctx, {vol:.3, tier:6}); Shrine.chime(i); Shrine.stop(fadeSec); */
(function(){
  var S = {ctx:null, out:null, wet:null, timer:null, on:false, tier:1, vol:.3, step:0, next:0, hum:[], chimeVol:1};
  var STEP = 1.25;                          // seconds per melody step (slow, no beat)
  function hz(m){ return 440*Math.pow(2, (m-69)/12); }
  /* D minor pentatonic (D F G A C), two phrases, 32 steps ≈ 40 s, then it loops */
  var MEL = [74,77,79,81, 79,0,77,74, 72,74,0,77, 74,0,0,0,
             81,0,84,81, 79,0,77,79, 81,0,79,77, 74,0,0,0];
  var PENTA = [62,65,67,69,72,74,77,79,81,84,86];
  function below(m){ var i = PENTA.indexOf(m); return i >= 2 ? PENTA[i-2] : m-12; }   // a harmony note two scale steps lower
  var CHORDS = [[50,53,57],[46,50,53],[48,52,55],[50,53,57]];   // Dm, Bb, C, Dm (8 s each)

  function impulse(ctx){
    var len = Math.floor(ctx.sampleRate*4), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for(var c = 0; c < 2; c++){ var d = b.getChannelData(c);
      for(var i = 0; i < len; i++) d[i] = (Math.random()*2-1)*Math.exp(-i/ctx.sampleRate*1.5); }
    return b;
  }
  function pan(ctx, node, p){ if(!ctx.createStereoPanner) return node; var s = ctx.createStereoPanner(); s.pan.value = p; node.connect(s); return s; }

  /* one music-box note: bright start, long soft fade, plus echo */
  function bell(t, m, amp, decay, p){
    var ctx = S.ctx, f = hz(m), g = ctx.createGain(), o1 = ctx.createOscillator(), o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o1.type = 'sine'; o1.frequency.value = f; o2.type = 'sine'; o2.frequency.value = f*2.001;
    g2.gain.setValueAtTime(.3, t); g2.gain.exponentialRampToValueAtTime(.001, t+.6);
    o1.connect(g); o2.connect(g2); g2.connect(g);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t+.006); g.gain.exponentialRampToValueAtTime(.0001, t+decay);
    var o = pan(ctx, g, p || 0); o.connect(S.out); o.connect(S.wet);
    o1.start(t); o2.start(t); o1.stop(t+decay+.1); o2.stop(t+decay+.1);
  }
  /* a slow chord swell (9 s) */
  function swell(t, ch){
    var ctx = S.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 900; g.connect(lp); lp.connect(S.out); lp.connect(S.wet);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t+4); g.gain.linearRampToValueAtTime(0, t+9);
    ch.forEach(function(m){ [-3, 3].forEach(function(dt){ var o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = hz(m); o.detune.value = dt;
      o.connect(g); o.start(t); o.stop(t+9.2); }); });
  }
  function hum(){
    var ctx = S.ctx, g = ctx.createGain(), lp = ctx.createBiquadFilter(), lfo = ctx.createOscillator(), lg = ctx.createGain(), t = ctx.currentTime;
    lp.type = 'lowpass'; lp.frequency.value = 500; g.connect(lp); lp.connect(S.out); lp.connect(S.wet);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07, t+4);
    lfo.frequency.value = 1/9; lg.gain.value = .025; lfo.connect(lg); lg.connect(g.gain); lfo.start();   // slow breathing
    var parts = [[38,'sine',1],[45,'sine',.6],[50,'triangle',.35],[57,'sine',.12]];   // D2 A2 D3 A3 (the higher ones carry on tablet speakers)
    S.hum = [lfo];
    parts.forEach(function(p){ var o = ctx.createOscillator(), pg = ctx.createGain(); o.type = p[1]; o.frequency.value = hz(p[0]); o.detune.value = p[0] === 50 ? 4 : 0;
      pg.gain.value = p[2]; o.connect(pg); pg.connect(g); o.start(); S.hum.push(o); });
  }
  function tick(){
    if(!S.on || !S.ctx) return;
    var ctx = S.ctx;
    while(S.next < ctx.currentTime + 1.2){
      var k = S.step % 32, m = MEL[k], t = S.next;
      if(m) bell(t, m, .11, 3.2, (k%2 ? .15 : -.15));
      if(S.tier >= 12 && m && k%2 === 0) bell(t+.02, below(m), .06, 3.4, -.3);
      if(S.tier >= 8 && m && k%4 === 0) bell(t+STEP/2, m+12, .035, 2.6, .45);
      if(S.tier >= 4 && S.step % 8 === 0) swell(t, CHORDS[(S.step/8)%4]);
      S.step++; S.next += STEP;
    }
  }
  function vis(){ if(!S.ctx) return; try{ document.hidden ? S.ctx.suspend() : S.ctx.resume(); }catch(_){} }

  window.Shrine = {
    start: function(ctx, op){
      op = op || {}; if(!ctx) return; this.stop(0);
      S.ctx = ctx; S.vol = op.vol == null ? .3 : op.vol; S.tier = Math.max(1, Math.min(12, op.tier || 1));
      S.master = ctx.createGain(); S.master.gain.setValueAtTime(0, ctx.currentTime); S.master.gain.linearRampToValueAtTime(S.vol, ctx.currentTime+3);
      S.master.connect(ctx.destination);
      S.out = ctx.createGain(); S.out.gain.value = .55; S.out.connect(S.master);
      S.wet = ctx.createConvolver(); S.wet.buffer = impulse(ctx); var wg = ctx.createGain(); wg.gain.value = .9; S.wet.connect(wg); wg.connect(S.master);
      if(op.melody !== false){ S.on = true; S.step = 0; S.next = ctx.currentTime + (op.delay == null ? 3 : op.delay); }
      if(op.hum !== false) hum();
      tick(); S.timer = setInterval(tick, 250);
      document.addEventListener('visibilitychange', vis);
    },
    /* the i-th star of the constellation lights: notes climb the scale */
    chime: function(i, ctx, vol){
      if(!S.ctx && ctx){ this.start(ctx, {vol: vol == null ? .3 : vol, hum:false, melody:false}); }
      if(!S.ctx) return;
      bell(S.ctx.currentTime+.01, PENTA[i % PENTA.length], .08*S.chimeVol, 2.4, ((i%5)-2)*.2);
    },
    vol: function(v){ S.vol = v; if(S.master){ try{ S.master.gain.cancelScheduledValues(S.ctx.currentTime); S.master.gain.setTargetAtTime(v, S.ctx.currentTime, .2); }catch(_){} } },
    tier: function(n){ S.tier = Math.max(1, Math.min(12, n)); },
    playing: function(){ return !!S.master; },
    stop: function(fade){
      if(!S.master) return; var ctx = S.ctx, mg = S.master, hum = S.hum, f = fade == null ? 2 : fade, t = ctx.currentTime;
      S.on = false; clearInterval(S.timer); S.timer = null; document.removeEventListener('visibilitychange', vis);
      try{ mg.gain.cancelScheduledValues(t); mg.gain.setValueAtTime(mg.gain.value, t); mg.gain.linearRampToValueAtTime(0, t+Math.max(.05, f)); }catch(_){}
      setTimeout(function(){ hum.forEach(function(o){ try{ o.stop(); }catch(_){} }); try{ mg.disconnect(); }catch(_){} }, (Math.max(.05, f)+.2)*1000);
      S.master = null; S.hum = []; S.ctx = null;
    }
  };
})();
