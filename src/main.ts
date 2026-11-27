import Phaser from 'phaser';
import { HarvestScene, type GameSnapshot } from './game/HarvestScene';
import { FarmAudio } from './game/audio';
import { WORLD_W, WORLD_H } from './game/art';
import type { Direction } from './game/model';
import '@fontsource/libre-caslon-display/latin-400.css';
import '@fontsource/dm-sans/latin-400.css';
import '@fontsource/dm-sans/latin-500.css';
import '@fontsource/dm-sans/latin-600.css';
import '@fontsource/dm-sans/latin-700.css';
import './style.css';

const icons = {
  grain: '<path d="M12 21V3m0 7C5 10 5 5 5 5s7 0 7 5Zm0 6c7 0 7-5 7-5s-7 0-7 5Z"/>',
  sound: '<path d="m11 5-6 4H2v6h3l6 4V5Zm4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>',
  mute: '<path d="m11 5-6 4H2v6h3l6 4V5Zm5 4 6 6m0-6-6 6"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  play: '<path d="m9 5 11 7-11 7V5Z"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  rain: '<path d="M6 14a4 4 0 0 1 0-8 6 6 0 0 1 11-1 4.5 4.5 0 1 1 1 9M7 17l-1 3m6-3-1 3m6-3-1 3"/>',
  tractor: '<path d="M4 15V9h10l4 4h3v5h-3M8 18h5M10 9V4h5l3 9M2 18a3 3 0 1 0 6 0 3 3 0 0 0-6 0Zm12 0a2 2 0 1 0 4 0 2 2 0 0 0-4 0Z"/>',
  silo: '<path d="M5 21V8l7-5 7 5v13M5 9h14M5 13h14M5 17h14M3 21h18M10 21v-4h4v4"/>',
  trophy: '<path d="M8 3h8v7a4 4 0 0 1-8 0V3Zm0 2H4v3a4 4 0 0 0 4 4m8-7h4v3a4 4 0 0 1-4 4m-4 2v5m-4 2h8"/>',
  share: '<path d="M12 16V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2"/>',
};
const icon = (name: keyof typeof icons, className = ''): string => `<svg class="icon ${className}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;

document.querySelector<HTMLDivElement>('#app')!.innerHTML = `
  <header class="site-header">
    <a class="brand" href="./" aria-label="Comboio da Colheita, início"><span class="brand-symbol">${icon('grain')}</span><span>COMBOIO<span class="brand-bottom">DA COLHEITA</span></span></a>
    <span class="header-note">UM PEQUENO JOGO. UMA GRANDE SAFRA.</span>
    <button class="sound-toggle" id="sound-toggle" aria-label="Desativar som" aria-pressed="true">${icon('sound')}<span>Som ligado</span></button>
  </header>

  <main class="layout">
    <section class="intro" aria-labelledby="headline">
      <div class="eyebrow"><span></span> TEMPO DE COLHER</div>
      <h1 id="headline">Só mais<br>uma <em>safra.</em></h1>
      <p class="intro-text">O campo é seu.<br>A chuva está chegando.<br>Quanto você consegue colher?</p>
      <div class="intro-facts"><span><strong>80</strong> segundos</span><span><strong>1</strong> dedo</span><span><strong>∞</strong> tentativas</span></div>
      <div class="field-note"><span class="note-line"></span><p>Um pouco de coragem.<br>Uma boa hora de voltar.</p></div>
      <div class="desktop-controls"><span class="controls-label">NO TECLADO</span><div class="keyboard"><kbd>←</kbd><div><kbd>↑</kbd><kbd>↓</kbd></div><kbd>→</kbd><span>ou WASD</span></div><span class="controls-caption">P para pausar · Arraste no celular</span></div>
    </section>

    <section class="game-column" aria-label="Jogo Comboio da Colheita">
      <div class="game-shell">
        <div class="game-hud">
          <div class="score-block">${icon('grain')}<div><span class="micro-label">NO SILO</span><strong id="score">0 <small>sacas</small></strong></div></div>
          <div class="weather-block"><span>${icon('rain')}<span id="weather-label">CHUVA EM</span></span><strong id="timer">1:20</strong></div>
          <button class="icon-button" id="pause" aria-label="Pausar jogo" disabled>${icon('pause')}</button>
        </div>
        <div class="game-stage">
          <div id="game-host" role="img" aria-label="Talhão visto de cima. Controle a colheitadeira com setas, WASD, deslizes ou botões abaixo."></div>
          <div class="rain-progress" aria-hidden="true"><div id="rain-bar"></div></div>
          <div class="overlay" id="overlay">
            <div class="overlay-card" id="welcome-card">
              <span class="card-tag">BEM-VINDO À BOA VISTA</span>
              <h2>Bora colher?</h2>
              <p>Encha o comboio. Volte ao silo.<br>Não bata nem deixe a chuva ganhar.</p>
              <button class="primary-button" id="start" disabled><span>Preparando o campo</span>${icon('arrow')}</button>
              <span class="card-footnote">Sem cadastro. Só mais uma partida.</span>
            </div>
            <div class="overlay-card" id="pause-card" hidden>
              <span class="card-tag">RESPIRO NO CAMPO</span><h2>Uma pausa.</h2><p>Sua safra espera por você.<br>O relógio também.</p>
              <button class="primary-button" id="resume"><span>Voltar à colheita</span>${icon('play')}</button>
            </div>
            <div class="overlay-card result-card" id="result-card" hidden>
              <span class="card-tag" id="result-tag">FIM DA SAFRA</span><h2 id="result-title">Até a próxima!</h2><p id="result-message"></p>
              <div class="result-score"><strong id="result-score">0</strong><span>sacas entregues</span></div>
              <div class="result-detail" id="result-detail"></div>
              <button class="primary-button" id="restart"><span>Colher de novo</span>${icon('arrow')}</button>
              <button class="share-button" id="share">${icon('share')} Compartilhar safra</button>
            </div>
          </div>
          <div class="toast" id="toast" role="status" aria-live="polite"></div>
        </div>
        <div class="cargo-panel"><div class="cargo-heading"><span>${icon('tractor')} <strong id="trailers">0 carretas</strong></span><span id="cargo-value">Comboio vazio</span><b id="multiplier">1×</b></div><div class="cargo-meter"><div id="cargo-fill"></div></div><p id="cargo-hint">Com 4 carretas, sua entrega vale o dobro.</p></div>
      </div>
      <div class="under-game"><span class="live-dot"></span><span id="game-caption">FEITO PARA QUEM GOSTA DE COLHER.</span><span class="edition" id="compact-record">RECORDE: 0</span></div>
      <div class="touch-controls" aria-label="Controles de direção"><button data-direction="left" aria-label="Virar à esquerda">←</button><button data-direction="up" aria-label="Virar para cima">↑</button><button data-direction="down" aria-label="Virar para baixo">↓</button><button data-direction="right" aria-label="Virar à direita">→</button></div>
    </section>

    <aside class="sidebar">
      <div class="how-to"><span class="eyebrow">PEGUE O JEITO</span><h2>A regra é simples.</h2>
        <div class="instruction"><span class="instruction-icon">${icon('grain')}</span><div><h3>Colha pelo caminho.</h3><p>Passe pela lavoura dourada e encha suas carretas.</p></div></div>
        <div class="instruction"><span class="instruction-icon">${icon('tractor')}</span><div><h3>Arrisque um pouco.</h3><p>Comboio maior, entrega melhor. Cuidado nas curvas.</p></div></div>
        <div class="instruction"><span class="instruction-icon">${icon('silo')}</span><div><h3>Saiba a hora de voltar.</h3><p>Entre na área marcada junto ao silo para guardar a safra.</p></div></div>
      </div>
      <div class="record-card"><span class="record-top">${icon('trophy')} SUA MELHOR SAFRA</span><strong id="record">0 <small>sacas</small></strong><span class="record-bottom" id="record-note">Todo recorde começa no campo.</span></div>
      <p class="small-note">A safra só conta<br>quando chega ao silo.</p>
    </aside>
  </main>
  <footer class="site-footer"><span>CULTIVE UMA BOA PAUSA.</span><span>Do campo, com calma. <span class="footer-flower">✳</span></span></footer>
`;

function element<T extends HTMLElement = HTMLElement>(id: string): T {
  const result = document.getElementById(id);
  if (!result) throw new Error(`Elemento ausente: ${id}`);
  return result as T;
}

const audio = new FarmAudio();
const recordKey = 'comboio-colheita-record-v1';
let record = 0;
try {
  const saved = Number(localStorage.getItem(recordKey));
  if (Number.isFinite(saved) && saved >= 0) record = Math.floor(saved);
  audio.setEnabled(localStorage.getItem('comboio-colheita-sound') !== 'off');
} catch { /* Private browsing may disable persistent storage. */ }

let lastStatus: GameSnapshot['status'] = 'ready';
let snapshot: GameSnapshot | null = null;
let toastTimeout: ReturnType<typeof setTimeout> | undefined;
const format = (value: number): string => value.toLocaleString('pt-BR');

function showToast(message: string): void {
  clearTimeout(toastTimeout);
  element('toast').textContent = message;
  element('toast').classList.add('visible');
  toastTimeout = setTimeout(() => element('toast').classList.remove('visible'), 3200);
}

function updateRecord(): void {
  element('record').innerHTML = `${format(record)} <small>sacas</small>`;
  element('compact-record').textContent = `RECORDE: ${format(record)}`;
  if (record > 0) element('record-note').textContent = 'Salvo neste aparelho. Bora superar?';
}

function updateAudioButton(): void {
  const button = element<HTMLButtonElement>('sound-toggle');
  button.innerHTML = `${icon(audio.enabled ? 'sound' : 'mute')}<span>${audio.enabled ? 'Som ligado' : 'Som desligado'}</span>`;
  button.setAttribute('aria-label', audio.enabled ? 'Desativar som' : 'Ativar som');
  button.setAttribute('aria-pressed', String(audio.enabled));
}

function render(state: GameSnapshot): void {
  snapshot = state;
  element('score').innerHTML = `${format(state.score)} <small>sacas</small>`;
  const seconds = Math.ceil(state.remaining);
  element('timer').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
  element('timer').classList.toggle('urgent', seconds <= 15);
  element('rain-bar').style.width = `${(1 - state.remaining / 80) * 100}%`;
  element('trailers').textContent = `${state.trailers} ${state.trailers === 1 ? 'carreta' : 'carretas'}`;
  element('cargo-value').textContent = state.cargo ? `${format(state.cargo * 20 * state.multiplier)} sacas a entregar` : 'Comboio vazio';
  element('multiplier').textContent = `${state.multiplier}×`;
  element('multiplier').classList.toggle('boosted', state.multiplier === 2);
  element('cargo-fill').style.width = `${Math.min(100, state.cargo / 20 * 100)}%`;
  element('cargo-hint').textContent = state.multiplier === 2 ? 'Entrega em dobro! Volte ao silo para garantir.' : `Com 4 carretas, sua entrega vale o dobro.`;
  element<HTMLButtonElement>('pause').disabled = state.status === 'ready' || state.status === 'over';
  element('pause').innerHTML = icon(state.status === 'paused' ? 'play' : 'pause');
  element('pause').setAttribute('aria-label', state.status === 'paused' ? 'Retomar jogo' : 'Pausar jogo');
  element('overlay').hidden = state.status === 'playing';
  element('welcome-card').hidden = state.status !== 'ready';
  element('pause-card').hidden = state.status !== 'paused';
  element('result-card').hidden = state.status !== 'over';
  element('game-caption').textContent = state.status === 'playing' ? 'COLHA. ARRISQUE. VOLTE A TEMPO.' : 'FEITO PARA QUEM GOSTA DE COLHER.';
  document.body.dataset.state = state.status;

  if (state.status === 'over' && lastStatus !== 'over') {
    const newRecord = state.score > record;
    if (newRecord) {
      record = state.score;
      try { localStorage.setItem(recordKey, String(record)); } catch { /* Keep the session record even without storage. */ }
      updateRecord();
    }
    element('result-tag').textContent = newRecord ? 'SUA NOVA MELHOR SAFRA' : 'FIM DA SAFRA';
    element('result-title').textContent = state.reason === 'rain' ? 'A chuva chegou.' : state.reason === 'complete' ? 'Safra perfeita!' : 'Opa, bateu!';
    element('result-message').textContent = state.reason === 'collision' ? 'Na próxima curva, um pouco mais de espaço.' : state.reason === 'complete' ? 'Todo o campo colhido. Tudo no silo.' : 'O que chegou ao silo está garantido.';
    element('result-score').textContent = format(state.score);
    element('result-detail').textContent = state.cargo > 0 ? `${format(state.cargo * 20)} sacas ficaram pelo caminho.` : state.delivered > 0 ? `${state.delivered} ${state.delivered === 1 ? 'entrega feita' : 'entregas feitas'}. Cada volta valeu.` : 'Dica: entre na marcação abaixo da lavoura.';
    clearTimeout(toastTimeout); element('toast').classList.remove('visible');
    element('restart').focus({ preventScroll: true });
  }
  if (state.status === 'paused' && lastStatus !== 'paused') element('resume').focus({ preventScroll: true });
  lastStatus = state.status;
}

const scene = new HarvestScene(audio, {
  change: render,
  toast: showToast,
  ready: () => {
    const start = element<HTMLButtonElement>('start');
    start.disabled = false;
    start.innerHTML = `<span>Começar a colher</span>${icon('arrow')}`;
  },
});

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-host',
  width: WORLD_W,
  height: WORLD_H,
  backgroundColor: '#a4ab77',
  scene,
  render: { antialias: true, roundPixels: false, powerPreference: 'low-power' },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  audio: { noAudio: true },
  banner: false,
});

async function start(): Promise<void> {
  await audio.unlock();
  updateAudioButton();
  scene.startRound();
  (document.activeElement as HTMLElement | null)?.blur();
}

element('start').addEventListener('click', () => void start());
element('restart').addEventListener('click', () => void start());
element('pause').addEventListener('click', () => scene.togglePause());
element('resume').addEventListener('click', () => { scene.togglePause(); element('resume').blur(); });
element('sound-toggle').addEventListener('click', async () => {
  const enabled = !audio.enabled;
  await audio.unlock();
  audio.setEnabled(enabled);
  if (snapshot?.status === 'playing') audio.play();
  updateAudioButton();
  try { localStorage.setItem('comboio-colheita-sound', enabled ? 'on' : 'off'); } catch { /* Sound still works without storage. */ }
});

document.querySelectorAll<HTMLButtonElement>('[data-direction]').forEach((button) => {
  button.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    scene.turn(button.dataset.direction as Direction);
  });
  button.addEventListener('click', (event) => {
    if (event.detail === 0) scene.turn(button.dataset.direction as Direction);
  });
});

document.addEventListener('keydown', (event) => {
  if ((event.key.toLowerCase() === 'p' || event.key === 'Escape') && (snapshot?.status === 'playing' || snapshot?.status === 'paused')) {
    event.preventDefault(); scene.togglePause();
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && snapshot?.status === 'playing') scene.togglePause();
});
window.addEventListener('blur', () => {
  if (snapshot?.status === 'playing') scene.togglePause();
});

element('share').addEventListener('click', async () => {
  if (!snapshot) return;
  const text = `Minha safra rendeu ${format(snapshot.score)} sacas no Comboio da Colheita. Você consegue colher mais?`;
  try {
    if (navigator.share) await navigator.share({ title: 'Comboio da Colheita', text });
    else { await navigator.clipboard.writeText(text); showToast('Resultado copiado. É só colar e compartilhar.'); }
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') return;
    showToast(`Sua safra: ${format(snapshot.score)} sacas. Não foi possível compartilhar automaticamente.`);
  }
});

updateRecord();
updateAudioButton();

// The development-only hook supports deterministic browser checks; production exposes no game state.
if (import.meta.env.DEV) {
  Object.assign(window, { __harvest: { scene, game, audio } });
}
