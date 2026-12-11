export function createAudio() {
  let context = null, master = null, started = false, muted = false, volume = .45, interval = 0;
  let ambience = null, water = null, music = null, musicGain = null;
  const ensure = () => {
    if (context) { if (context.state === 'suspended') context.resume(); return; }
    if (!music) { music = new Audio(`${import.meta.env.BASE_URL}audio/oriente-o-vagabundo-e-a-dama.mp3`); music.loop = true; music.preload = 'auto'; }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext(); master = context.createGain(); master.gain.value = muted ? 0 : volume; master.connect(context.destination);
    const musicSource = context.createMediaElementSource(music); musicGain = context.createGain(); musicGain.gain.value = .27;
    musicSource.connect(musicGain).connect(master);
    ambience = context.createGain(); ambience.gain.value = .0001; ambience.connect(master);
    water = context.createGain(); water.gain.value = .08; water.connect(master);
    // Keep the original ambient pad quiet under the requested background song.
    const pad = [196, 246.94, 293.66];
    pad.forEach((hz, i) => { const oscillator=context.createOscillator(), gain=context.createGain(); oscillator.type=i===1?'triangle':'sine'; oscillator.frequency.value=hz; gain.gain.value=[.12,.055,.045][i]; oscillator.connect(gain).connect(ambience); oscillator.start(); });
    const buffer=context.createBuffer(1,context.sampleRate*2,context.sampleRate), data=buffer.getChannelData(0);
    for(let i=0;i<data.length;i++) data[i]=(Math.random()*2-1)*.28;
    const noise=context.createBufferSource(), filter=context.createBiquadFilter(), noiseGain=context.createGain();
    noise.buffer=buffer;noise.loop=true;filter.type='lowpass';filter.frequency.value=700;noiseGain.gain.value=.14;noise.connect(filter).connect(noiseGain).connect(water);noise.start();
    interval=window.setInterval(chirp,6500);
  };
  const chirp = () => {
    if (!context || muted || Math.random()>.72) return;
    const osc=context.createOscillator(), gain=context.createGain(), now=context.currentTime;
    osc.type='sine';osc.frequency.setValueAtTime(1600+Math.random()*600,now);osc.frequency.exponentialRampToValueAtTime(2300+Math.random()*500,now+.13);
    gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(.025,now+.025);gain.gain.exponentialRampToValueAtTime(.0001,now+.2);
    osc.connect(gain).connect(master);osc.start(now);osc.stop(now+.21);
  };
  return {
    start() {
      ensure();
      if(music) music.play().catch(error=>console.warn('NÃ£o foi possÃ­vel iniciar a mÃºsica de fundo.',error));
      else if(!context&&music) music.volume=muted?0:volume*.27;
      if(!context||started)return;
      started=true;ambience.gain.setTargetAtTime(.08,context.currentTime,1.8);
    },
    setVolume(value) { volume=Math.max(0,Math.min(1,Number(value)));if(master&&!muted)master.gain.setTargetAtTime(volume,context.currentTime,.08);else if(music&&!context)music.volume=muted?0:volume*.27; },
    setMuted(value) { muted=!!value;if(master)master.gain.setTargetAtTime(muted?0:volume,context.currentTime,.08);else if(music)music.volume=muted?0:volume*.27; },
    setFinale(value) { if(ambience&&context)ambience.gain.setTargetAtTime(value?.32:.24,context.currentTime,2.2);if(water&&context)water.gain.setTargetAtTime(value?.035:.08,context.currentTime,1.2); },
    interaction() { ensure();if(!context||muted)return;const o=context.createOscillator(),g=context.createGain(),n=context.currentTime;o.type='sine';o.frequency.setValueAtTime(680,n);o.frequency.exponentialRampToValueAtTime(980,n+.11);g.gain.setValueAtTime(.0001,n);g.gain.exponentialRampToValueAtTime(.045,n+.025);g.gain.exponentialRampToValueAtTime(.0001,n+.24);o.connect(g).connect(master);o.start(n);o.stop(n+.25); },
    dispose() { clearInterval(interval);context?.close(); }
  };
}
