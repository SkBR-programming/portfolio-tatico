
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