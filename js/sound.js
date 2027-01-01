// One drop, with the short upward chirp of air trapped under the surface.
function waterDrop(ctx, output) {
  const sr = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, Math.ceil(sr * .88), sr);
  const wave = buffer.getChannelData(0);
  function bubble(delay, hz, rise, decay, strength) {
    let phase = 0;
    for (let n = 0, i = Math.round(delay * sr); i < wave.length && n < 9 * decay * sr; i++, n++) {
      const t = n / sr;
      phase += 2 * Math.PI * (hz + rise * (1 - Math.exp(-t / .028))) / sr;
      wave[i] += strength * Math.sin(phase) * Math.exp(-t / decay) * (1 - Math.exp(-t / .0019));
    }
  }
  bubble(0, 235, 78, .019, .19);
  bubble(.006, 665, 508, .032, .36);
  bubble(.012, 1390, 680, .015, .095);
  bubble(.042, 1820, 458, .013, .049);
  bubble(.154, 950, 538, .021, .094);
  bubble(.202, 2010, 310, .012, .026);
  let noise = 0;
  for (let i = 0; i < wave.length; i++) {
    noise += .27 * (Math.random() * 2 - 1 - noise);
    wave[i] += .16 * noise * Math.exp(-i / (.036 * sr));
  }
  // Diffuse, very quiet reflections behind the direct sound.
  for (const delay of [.029, .0431, .061, .0837, .127, .177]) {
    const shift = Math.round(delay * sr);
    for (let i = wave.length - 1; i >= shift; i--) wave[i] += wave[i - shift] * (.108 - .34 * delay);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.connect(output);
  source.onended = () => source.disconnect();
  source.start(ctx.currentTime + .43);
}

export function createSound({load, save, prefs, onError}) {
  const byId = id => document.getElementById(id);
  const playlist = byId('playlist'), pause = byId('pause'), volume = byId('volume');
  const score = byId('score'), single = byId('single'), note = byId('sound-note');
  const song = byId('song'), tune = byId('tune');
  let tracks = [], scene = {track:0, offset:0}, active = false, paused = false, failed = false;
  let ctx, master, bed, voice, pending, revision = 0, fadeEnd = 0;
  let decoding = Promise.resolve();
  prefs.volume = Number.isFinite(prefs.volume) ? Math.max(0, Math.min(prefs.volume, 100)) : 50;
  prefs.manual ??= null;
  const selected = () => prefs.manual ?? scene.track;
  const level = () => (prefs.volume / 100) ** 1.2;

  function render() {
    const index = selected(), track = tracks[index];
    const playing = active && !paused && !failed;
    const audible = playing && voice && ctx?.state === 'running';
    const label = track?.label || '音乐';
    song.classList.toggle('playing', !!audible && prefs.volume > 0);
    tune.textContent = label;
    song.setAttribute('aria-label', '音乐，' + label);
    pause.querySelector('use').setAttribute('href', playing ? '#i-pause' : '#i-play');
    pause.setAttribute('aria-label', playing ? '暂停音乐' : '播放音乐');
    score.setAttribute('aria-pressed', String(prefs.manual == null));
    single.setAttribute('aria-pressed', String(prefs.manual != null));
    Array.from(playlist.children).forEach((row, i) => {
      row.classList.toggle('chosen', i === index);
      row.setAttribute('aria-pressed', String(i === index));
    });
    volume.value = prefs.volume;
    byId('vol-out').textContent = prefs.volume + '%';
    note.textContent = failed ? '音乐未能播放，轻触播放键重试。'
      : paused ? '已暂停' : pending != null ? '正在载入音乐…'
      : prefs.volume === 0 ? '已静音' : prefs.manual == null ? '音乐随剧情切换。' : '正在循环播放所选曲目。';
  }

  function fail() {
    if (failed) return;
    failed = true;
    render();
    onError('音乐未能播放，可以在音乐面板重试。');
  }

  // Called directly from a gesture. Keep a single context across all tracks.
  function wake() {
    if (!ctx) {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) { fail(); return; }
      try {
        try { ctx = new Context({sampleRate: 32000}); }
        catch { ctx = new Context(); }
        master = ctx.createGain();
        master.gain.value = level();
        master.connect(ctx.destination);
        bed = ctx.createGain();
        bed.connect(master);
        ctx.onstatechange = render;
      } catch { fail(); return; }
    }
    const current = ctx;
    // Queue resume even if a very recent pause has not yet taken effect.
    ctx.resume().catch(() => {
      if (ctx === current && !paused) fail();
    });
  }

  function unlock() {
    wake();
    if (ctx) waterDrop(ctx, master);
  }

  // A short cutaway ducks the playing track. Its clock, loop and manual
  // selection keep running underneath, including when the cue is skipped.
  function decodeEffect(data) {
    if (!ctx) return null;
    return new Promise((resolve,reject) => {
      const result = ctx.decodeAudioData(data.slice(0),resolve,reject);
      result?.catch(reject);
    });
  }
  function effect(buffer) {
    if (!ctx || paused || !buffer || prefs.volume === 0 || ctx.state !== 'running') return () => {};
    const c=ctx, at=c.currentTime, base=bed.gain;
    const source=c.createBufferSource(), mix=c.createGain();
    source.buffer=buffer;
    source.connect(mix);
    mix.connect(master);
    const ride=(gain,to,seconds)=>{
      const time=c.currentTime, value=gain.value;
      gain.cancelScheduledValues(time);
      gain.setValueAtTime(value,time);
      gain.linearRampToValueAtTime(to,time+seconds);
    };
    ride(base,0,.085);
    source.start(at);
    let done=false;
    function restore(){
      if(done)return;
      done=true;
      ride(base,1,.54);
    }
    source.onended=()=>{restore();source.disconnect();mix.disconnect()};
    return ()=>{
      if(done)return;
      ride(mix.gain,0,.065);
      source.stop(c.currentTime+.08);
      restore();
    };
  }

  // Fade completely out before the next downbeat. If another selection arrives
  // during the fade, cancel the queued source without layering a third track.
  function retire() {
    if (!voice) return;
    const {source, fader, from} = voice;
    const now = ctx.currentTime;
    if (from >= now || ctx.state !== 'running') {
      source.stop();
    } else {
      const gain = fader.gain;
      const current = gain.value;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(current, now);
      fadeEnd = now + .46;
      gain.linearRampToValueAtTime(0, fadeEnd);
      source.stop(fadeEnd);
    }
    voice = null;
  }

  function play(index, buffer) {
    const first = !voice && !fadeEnd;
    retire();
    const from = Math.max(ctx.currentTime, fadeEnd);
    const source = ctx.createBufferSource(), fader = ctx.createGain();
    source.buffer = buffer;
    source.loop = true;
    const end = tracks[index].loopEnd;
    if (end > 0 && end < buffer.duration) source.loopEnd = end;
    // A reprise enters partway through the recording once, then loops in full.
    const cue = prefs.manual == null ? scene.offset : 0;
    const offset = cue > 0 && cue < (source.loopEnd || buffer.duration) ? cue : 0;
    source.connect(fader);
    fader.connect(bed);
    source.onended = () => { source.disconnect(); fader.disconnect(); };
    fader.gain.setValueAtTime(0, from);
    fader.gain.linearRampToValueAtTime(tracks[index].level ?? 1, from + (first ? 1.65 : .75));
    source.start(from, offset);
    voice = {index, source, fader, from, offset};
  }

  async function sync() {
    const index = selected();
    if (!active || !ctx || failed || pending === index) return;
    const id = ++revision;
    pending = null;
    if (voice?.index === index) {
      // A chapter jump may land in a different passage of the same piece.
      if (!paused && prefs.manual == null && voice.offset !== scene.offset) {
        play(index, voice.source.buffer);
      }
      render();
      return;
    }
    if (paused || !tracks[index]) {
      if (paused) retire();
      render();
      return;
    }
    pending = index;
    render();
    try {
      const data = await load(tracks[index]);
      if (id !== revision) return;
      // A single decoder bounds peak memory when the reader skips chapters.
      // Copy compressed bytes because decodeAudioData detaches its argument.
      const next = decoding.then(() => {
        if (id === revision) {
          return new Promise((resolve, reject) => {
            const result = ctx.decodeAudioData(data.slice(0), resolve, reject);
            result?.catch(reject);
          });
        }
      });
      decoding = next.then(() => {}, () => {});
      const buffer = await next;
      if (id !== revision) return;
      pending = null;
      play(index, buffer);
      render();
    } catch {
      if (id !== revision) return;
      pending = null;
      retire();
      fail();
    }
  }

  function setTracks(items) {
    tracks = items;
    if (!Number.isInteger(prefs.manual) || !tracks[prefs.manual]) prefs.manual = null;
    playlist.replaceChildren(...tracks.map(({label, by}, i) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'track';
      const title = document.createElement('span');
      title.textContent = label;
      button.append(title);
      if (by) {
        const author = document.createElement('small');
        author.textContent = by;
        button.append(author);
      }
      button.addEventListener('click', () => choose(i, true));
      return button;
    }));
    render();
    sync();
  }

  function start({track, offset = 0} = scene) {
    scene = {track, offset};
    active = true;
    failed = paused = false;
    wake();
    return sync();
  }
  function follow({track, offset = 0}) {
    if (scene.track === track && scene.offset === offset) return;
    scene = {track, offset};
    if (prefs.manual == null) return sync();
  }
  function stop() {
    ++revision;
    pending = voice = null;
    active = failed = paused = false;
    fadeEnd = 0;
    if (ctx) {
      ctx.onstatechange = null;
      ctx.close().catch(() => {});
      ctx = master = null;
    }
    render();
  }
  function choose(index, resume = false) {
    prefs.manual = index;
    save();
    if (resume) paused = false;
    failed = false;
    if (!paused) wake();
    render();
    sync();
  }
  score.addEventListener('click', () => {
    choose(null);
    playlist.children[scene.track]?.scrollIntoView({block:'nearest'});
  });
  single.addEventListener('click', () => choose(selected()));
  pause.addEventListener('click', () => {
    if (paused || failed || !active) {
      start();
    } else {
      paused = true;
      ctx?.suspend().catch(() => {});
      render();
    }
  });
  volume.addEventListener('input', () => {
    prefs.volume = volume.valueAsNumber;
    master?.gain.setTargetAtTime(level(), ctx.currentTime, .016);
    save();
    render();
  });
  // iOS can interrupt Web Audio when the tab loses focus or a call arrives.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || paused || !active || failed) return;
    wake();
  });
  document.addEventListener('pointerdown', () => {
    if (active && !paused && !failed && ctx?.state !== 'running') wake();
  }, {passive: true});
  return {wake, unlock, decodeEffect, effect, setTracks, start, follow, stop,
    get following() {return active && !paused && !failed && prefs.manual == null && prefs.volume > 0;}
  };
}
