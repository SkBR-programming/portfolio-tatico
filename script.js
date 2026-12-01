
const OPERADOR_CONTATOS = {
  github: "https://github.com/SkBR-programming",
  whatsapp: ["https://wa.me/","5582","99351","5256"].join(""),
  email: ["mailto:","hello.devsolutions","@","gmail.com"].join(""),
  linkedin: "https://linkedin.com"
};

function updateContactLinks() {
  document.querySelectorAll('[data-contact]').forEach(link => {
    const contactUrl = OPERADOR_CONTATOS[link.dataset.contact];
    if (contactUrl) {
      link.href = contactUrl;
    }
  });
}

updateContactLinks();

const audioToggle = document.getElementById('audio-toggle');
const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
const soundTargetSelector = 'button, a, [onclick], .btn';
let audioCtx = null;
let tacticalAudioEnabled = false;
let ambientTrack = null;
let sonarTimer = null;
const activeAudioVoices = new Set();

function updateAudioToggle() {
  audioToggle.textContent = tacticalAudioEnabled ? '🔊 ÁUDIO: ON' : '🔇 ÁUDIO: OFF';
  audioToggle.setAttribute('aria-pressed', String(tacticalAudioEnabled));
  audioToggle.setAttribute('aria-label', tacticalAudioEnabled ? 'Desativar efeitos sonoros' : 'Ativar efeitos sonoros');
  audioToggle.removeAttribute('title');
}

function schedulePulseEnvelope(gain, startAt, duration, peak, attack) {
  const attackEnd = startAt + attack;
  const releaseStart = startAt + duration * 0.2;

  gain.gain.setValueAtTime(0, startAt);
  gain.gain.linearRampToValueAtTime(peak, attackEnd);
  gain.gain.setValueAtTime(peak, releaseStart);
  gain.gain.linearRampToValueAtTime(0, startAt + duration);
}

function registerOneShotVoice(source, gain, nodes, startAt, duration) {
  const voice = { source, gain, nodes, endAt: startAt + duration, ended: false };
  activeAudioVoices.add(voice);
  source.addEventListener('ended', () => {
    voice.ended = true;
    activeAudioVoices.delete(voice);
    nodes.forEach(node => node.disconnect());
  }, { once: true });
  source.start(startAt);
  source.stop(voice.endAt);
}

function playFilteredNoise(duration, cutoff, peak, startAt) {
  const frameCount = Math.ceil(audioCtx.sampleRate * duration);
  const noiseBuffer = audioCtx.createBuffer(1, frameCount, audioCtx.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < frameCount; i++) {
    samples[i] = Math.random() * 2 - 1;
  }

  const noise = audioCtx.createBufferSource();
  const filter = audioCtx.createBiquadFilter();
  const gain = audioCtx.createGain();

  noise.buffer = noiseBuffer;
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(cutoff, startAt);
  filter.Q.setValueAtTime(0.707, startAt);
  schedulePulseEnvelope(gain, startAt, duration, peak, 0.005);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(audioCtx.destination);
  registerOneShotVoice(noise, gain, [noise, filter, gain], startAt, duration);
}

function playSinePulse(startFrequency, endFrequency, duration, peak, cutoff, attack, startAt) {
  const oscillator = audioCtx.createOscillator();
  const filter = cutoff ? audioCtx.createBiquadFilter() : null;
  const gain = audioCtx.createGain();

  oscillator.type = 'sine';
  oscillator.frequency.setValueAtTime(startFrequency, startAt);
  if (endFrequency !== startFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, startAt + duration);
  }
  schedulePulseEnvelope(gain, startAt, duration, peak, attack);

  if (filter) {
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cutoff, startAt);
    filter.Q.setValueAtTime(0.707, startAt);
    oscillator.connect(filter);
    filter.connect(gain);
  } else {
    oscillator.connect(gain);
  }
  gain.connect(audioCtx.destination);
  const nodes = filter ? [oscillator, filter, gain] : [oscillator, gain];
  registerOneShotVoice(oscillator, gain, nodes, startAt, duration);
}

function playTacticalSound(type) {
  if (!tacticalAudioEnabled || !audioCtx || audioCtx.state !== 'running') {
    return;
  }

  const startAt = audioCtx.currentTime;
  if (type === 'hover') {
    playSinePulse(110, 55, 0.025, 0.08, 300, 0.003, startAt);
    return;
  }

  if (type === 'sonar') {
    playSinePulse(440, 440, 1.4, 0.02, 700, 0.02, startAt);
    return;
  }

  playSinePulse(140, 40, 0.045, 0.1, null, 0.003, startAt);
  playFilteredNoise(0.025, 500, 0.04, startAt);
}

function startAmbientTrack() {
  if (ambientTrack || !audioCtx || audioCtx.state !== 'running') {
    return;
  }

  const startAt = audioCtx.currentTime;
  const filter = audioCtx.createBiquadFilter();
  const masterGain = audioCtx.createGain();
  const oscillators = [];
  const oscillatorGains = [];

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(140, startAt);
  filter.Q.setValueAtTime(0.707, startAt);
  masterGain.gain.setValueAtTime(0, startAt);
  masterGain.gain.linearRampToValueAtTime(1, startAt + 0.6);
  filter.connect(masterGain);
  masterGain.connect(audioCtx.destination);

  [55, 82.4].forEach(frequency => {
    const oscillator = audioCtx.createOscillator();
    const oscillatorGain = audioCtx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, startAt);
    oscillatorGain.gain.setValueAtTime(0.02, startAt);
    oscillator.connect(oscillatorGain);
    oscillatorGain.connect(filter);
    oscillator.start(startAt);
    oscillators.push(oscillator);
    oscillatorGains.push(oscillatorGain);
  });

  ambientTrack = { filter, masterGain, oscillators, oscillatorGains };
}

function fadeGainToZero(gainParam, now, duration) {
  if (typeof gainParam.cancelAndHoldAtTime === 'function') {
    gainParam.cancelAndHoldAtTime(now);
  } else {
    const currentValue = gainParam.value;
    gainParam.cancelScheduledValues(now);
    gainParam.setValueAtTime(currentValue, now);
  }
  gainParam.linearRampToValueAtTime(0, now + duration);
}

function fadeOutActiveVoices(duration) {
  if (!audioCtx) {
    return;
  }

  const now = audioCtx.currentTime;
  activeAudioVoices.forEach(voice => {
    if (voice.ended || voice.endAt <= now) {
      return;
    }

    fadeGainToZero(voice.gain.gain, now, duration);
    voice.endAt = now + duration;
    voice.source.stop(voice.endAt);
  });
}

function stopAmbientTrack(duration) {
  if (!ambientTrack || !audioCtx) {
    return;
  }

  const track = ambientTrack;
  ambientTrack = null;
  const now = audioCtx.currentTime;
  fadeGainToZero(track.masterGain.gain, now, duration);
  track.oscillators.forEach(oscillator => {
    oscillator.stop(now + duration);
  });

  window.setTimeout(() => {
    track.oscillatorGains.forEach(gain => gain.disconnect());
    track.filter.disconnect();
    track.masterGain.disconnect();
  }, duration * 1000 + 50);
}

function scheduleNextSonarPulse() {
  if (!tacticalAudioEnabled) {
    return;
  }

  const delay = 6000 + Math.random() * 4000;
  sonarTimer = window.setTimeout(() => {
    sonarTimer = null;
    if (!tacticalAudioEnabled) {
      return;
    }
    playTacticalSound('sonar');
    scheduleNextSonarPulse();
  }, delay);
}

function stopTacticalAudio() {
  tacticalAudioEnabled = false;
  if (sonarTimer !== null) {
    window.clearTimeout(sonarTimer);
    sonarTimer = null;
  }
  fadeOutActiveVoices(0.06);
  stopAmbientTrack(0.25);
}

if (audioToggle && !AudioContextConstructor) {
  audioToggle.disabled = true;
  audioToggle.textContent = '⚠ ÁUDIO INDISPONÍVEL';
  audioToggle.setAttribute('aria-label', 'Efeitos sonoros indisponíveis neste navegador');
  audioToggle.title = 'Este navegador não oferece suporte à Web Audio API.';
} else if (audioToggle) {
  audioToggle.addEventListener('click', async () => {
    if (tacticalAudioEnabled) {
      stopTacticalAudio();
      updateAudioToggle();
      return;
    }

    audioToggle.disabled = true;
    try {
      if (!audioCtx) {
        audioCtx = new AudioContextConstructor();
      }
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }
      if (audioCtx.state !== 'running') {
        throw new Error(`AudioContext is ${audioCtx.state}`);
      }
      tacticalAudioEnabled = true;
      updateAudioToggle();
      playTacticalSound('click');
      startAmbientTrack();
      scheduleNextSonarPulse();
    } catch (error) {
      stopTacticalAudio();
      audioToggle.textContent = '⚠ ÁUDIO: ERRO';
      audioToggle.setAttribute('aria-pressed', 'false');
      audioToggle.setAttribute('aria-label', 'Falha ao ativar efeitos sonoros');
      audioToggle.title = 'Não foi possível iniciar o áudio. Consulte o console e tente novamente.';
      console.error('Falha ao ativar os efeitos sonoros:', error);
    } finally {
      audioToggle.disabled = false;
    }
  });
}

document.addEventListener('pointerover', event => {
  if (!tacticalAudioEnabled || event.pointerType !== 'mouse' || !(event.target instanceof Element)) {
    return;
  }

  const target = event.target.closest(soundTargetSelector);
  if (!target || (event.relatedTarget instanceof Node && target.contains(event.relatedTarget))) {
    return;
  }

  playTacticalSound('hover');
});

document.addEventListener('click', event => {
  if (!(event.target instanceof Element) || !event.target.closest(soundTargetSelector)) {
    return;
  }

  playTacticalSound('click');
}, true);

// 1. TROCA INTERATIVA DE CLASSES (ABAS E CORES DO HUD)
    // Variável global para controle do timer da barra de progresso (evita sobreposição)
    let radioSignalInterval = null;

    // Nomes oficiais para exibição da telemetria
    const classDisplayNames = {
      'assalto': 'ASSALTO',
      'engenheiro': 'ENGENHEIRO',
      'suporte': 'SUPORTE',
      'comandante': 'COMANDANTE'
    };

    function startRadioSignalLoading(className) {
      // 1. Cancela contagem anterior caso o usuário clique rápido
      if (radioSignalInterval) {
        clearInterval(radioSignalInterval);
        radioSignalInterval = null;
      }

      const displayName = classDisplayNames[className] || className.toUpperCase();
      const statusLabels = document.querySelectorAll('.radio-status-text');
      const progressBars = document.querySelectorAll('.radio-progress-bar');

      let progress = 0;

      // Estado inicial (0%)
      statusLabels.forEach(label => {
        label.classList.remove('online');
        label.innerText = `TRANSMITINDO SINAL [${displayName}]... 0%`;
      });

      progressBars.forEach(bar => {
        bar.classList.remove('online');
        bar.style.width = '0%';
      });

      // Animação de 0% a 100% em aproximadamente 1.2 segundos
      radioSignalInterval = setInterval(() => {
        // Incremento dinâmico com variação realista
        const increment = Math.floor(Math.random() * 5) + 3;
        progress += increment;

        if (progress >= 100) {
          progress = 100;
          clearInterval(radioSignalInterval);
          radioSignalInterval = null;

          // Ao atingir 100%: trava a barra e muda texto e cor para verde tático
          statusLabels.forEach(label => {
            label.classList.add('online');
            label.innerText = 'SINAL TRANSMITIDO // ONLINE';
          });

          progressBars.forEach(bar => {
            bar.classList.add('online');
            bar.style.width = '100%';
          });
        } else {
          // Durante o carregamento (0% a 99%)
          statusLabels.forEach(label => {
            label.innerText = `TRANSMITINDO SINAL [${displayName}]... ${progress}%`;
          });

          progressBars.forEach(bar => {
            bar.style.width = progress + '%';
          });
        }
      }, 40);
    }

    function switchClass(className, clickedButton) {
      document.querySelectorAll('.class-tab').forEach(btn => btn.classList.remove('active'));
      clickedButton.classList.add('active');

      // Troca o tema dinâmico no body
      document.body.className = 'theme-' + className;

      // Alterna exibição das abas
      document.querySelectorAll('.tab-content').forEach(tab => tab.classList.remove('active'));
      const activeTab = document.getElementById('tab-' + className);
      if (activeTab) {
        activeTab.classList.add('active');
      }

      // Reinicia a barra de progresso tática na cor da classe selecionada
      startRadioSignalLoading(className);
    }

    // 2. INCLINAÇÃO 3D REALISTA DA DOG TAG COM O MOUSE
    function tiltTag(e, card) {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((centerY - y) / centerY) * 18;
      const rotateY = ((x - centerX) / centerX) * 18;

      card.style.transition = 'transform 0.08s ease-out';
      card.style.transform = `perspective(800px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(1.03)`;

      const glare = card.querySelector('.dogtag-glare');
      if (glare) {
        glare.style.opacity = '1';
        glare.style.background = `radial-gradient(circle 160px at ${x}px ${y}px, rgba(255, 255, 255, 0.65) 0%, rgba(255, 255, 255, 0.15) 45%, transparent 75%)`;
      }
    }

    function resetTag(card) {
      card.style.transition = 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)';
      card.style.transform = 'perspective(800px) rotateX(0deg) rotateY(0deg) scale(1)';
      const glare = card.querySelector('.dogtag-glare');
      if (glare) glare.style.opacity = '0';
    }

    // 3. EFEITO PARALLAX DO GRID COM O MOUSE
    const grid = document.getElementById('tactical-grid');
    document.addEventListener('mousemove', (e) => {
      const x = (e.clientX / window.innerWidth) - 0.5;
      const y = (e.clientY / window.innerHeight) - 0.5;
      if (grid) grid.style.transform = `translate(${-x * 24}px, ${-y * 24}px)`;
    });

    // 4. PARTÍCULAS / FAÍSCAS LARANJAS NO FUNDO
    const canvas = document.getElementById('embers-canvas');
    const ctx = canvas.getContext('2d');
    let width, height;
    const particles = [];

    function resize() {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    }
    window.addEventListener('resize', resize);
    resize();

    class Ember {
      constructor() { this.reset(true); }
      reset(init = false) {
        this.x = Math.random() * width;
        this.y = init ? Math.random() * height : height + 10;
        this.size = Math.random() * 2.2 + 0.6;
        this.speedY = Math.random() * 0.8 + 0.3;
        this.speedX = (Math.random() - 0.5) * 0.5;
        this.opacity = Math.random() * 0.65 + 0.2;
      }
      update() {
        this.y -= this.speedY;
        this.x += this.speedX;
        if (this.y < -10) this.reset(false);
      }
      draw() {
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 115, 0, ${this.opacity})`;
        ctx.fill();
      }
    }

    for (let i = 0; i < 45; i++) particles.push(new Ember());

    function loop() {
      ctx.clearRect(0, 0, width, height);
      particles.forEach(p => { p.update(); p.draw(); });
      requestAnimationFrame(loop);
    }
    loop();

    // Inicia o carregamento tático automático de rádio na abertura da página
    startRadioSignalLoading("assalto"); 