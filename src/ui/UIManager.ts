import { EMOTES, LOCAL_PLAYER_PRESETS } from '../core/constants';
import type { GameMode, GameSnapshot, SimEvent } from '../core/types';
import type { InputManager } from '../input/InputManager';

export interface UICallbacks {
  onStartGame: (mode: GameMode, localCount: number, localFillBots: boolean) => void;
  onContinueEndless: () => void;
  onBackToMenu: () => void;
  onToggleMute: () => boolean;
  onChangeVolume: (vol01: number) => void;
  onSendEmote: (emoteIndex: number) => void;
}

const ICON_SPEAKER_HIGH = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7m2.8-9.8a9 9 0 0 1 0 12.6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`;
const ICON_SPEAKER_LOW = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`;
const ICON_SPEAKER_MUTE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M21 9l-6 6m0-6l6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;

const ICON_CROWN = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 18h18M4 15l2-8 6 4 6-4 2 8H4z" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const ICON_BOLT = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export class UIManager {
  private readonly hudTop = document.getElementById('hud-top')!;
  private readonly hudRoundVal = document.getElementById('hud-round-val')!;
  private readonly hudWallVal = document.getElementById('hud-wall-val')!;
  private readonly hudWallBar = document.getElementById('hud-wall-bar')!;
  private readonly hudAliveVal = document.getElementById('hud-alive-val')!;
  private readonly hudLapBar = document.getElementById('hud-lap-bar')!;
  private readonly btnHudMute = document.getElementById('btn-hud-mute')!;
  private readonly sliderHudVolume = document.getElementById('slider-hud-volume') as HTMLInputElement;
  private readonly btnBackMenu = document.getElementById('btn-back-menu')!;

  private readonly emoteFeed = document.getElementById('emote-feed')!;
  private readonly emoteBar = document.getElementById('emote-bar')!;
  private readonly centerCallout = document.getElementById('center-callout')!;
  private readonly hudBottom = document.getElementById('hud-bottom')!;
  private readonly soloHint = document.getElementById('solo-hint')!;
  private readonly localRoster = document.getElementById('local-roster')!;

  private readonly menuScreen = document.getElementById('menu-screen')!;
  private readonly recWins = document.getElementById('rec-wins')!;
  private readonly recBestRound = document.getElementById('rec-best-round')!;
  private readonly localSetup = document.getElementById('local-setup')!;
  private readonly localKeyTest = document.getElementById('local-key-test')!;
  private readonly toggleLocalBots = document.getElementById('toggle-local-bots') as HTMLInputElement;
  private readonly btnMenuMute = document.getElementById('btn-menu-mute')!;
  private readonly sliderMenuVolume = document.getElementById('slider-menu-volume') as HTMLInputElement;
  private readonly menuVolumePct = document.getElementById('menu-volume-pct')!;

  private readonly endScreen = document.getElementById('end-screen')!;
  private readonly endIcon = document.getElementById('end-icon')!;
  private readonly endTitle = document.getElementById('end-title')!;
  private readonly endSubtitle = document.getElementById('end-subtitle')!;
  private readonly endRound = document.getElementById('end-round')!;
  private readonly endWall = document.getElementById('end-wall')!;
  private readonly btnContinueEndless = document.getElementById('btn-continue-endless')!;
  private readonly btnPlayAgain = document.getElementById('btn-play-again')!;
  private readonly btnEndMenu = document.getElementById('btn-end-menu')!;

  private selectedLocalCount = 2;
  private lastMode: GameMode = 'tournament';
  private calloutTimeout: number | null = null;
  private lastPhase = '';

  constructor(
    private readonly callbacks: UICallbacks,
    private readonly input: InputManager,
    initialVolume01: number,
    initialMuted: boolean
  ) {
    this.bindEvents();
    this.renderLocalKeyTest();
    this.renderEmoteBar();
    this.syncAudioUI(initialVolume01, initialMuted);
  }

  private bindEvents(): void {
    document.getElementById('btn-mode-tournament')!.addEventListener('click', () => {
      this.lastMode = 'tournament';
      this.callbacks.onStartGame('tournament', this.selectedLocalCount, this.toggleLocalBots.checked);
    });

    document.getElementById('btn-mode-local')!.addEventListener('click', () => {
      this.localSetup.classList.toggle('hidden');
    });

    document.getElementById('player-count-pills')!.addEventListener('click', (e) => {
      const target = (e.target as HTMLElement).closest<HTMLButtonElement>('.count-pill');
      if (!target) return;
      const count = Number(target.dataset.count);
      if (count >= 2 && count <= 6) {
        this.selectedLocalCount = count;
        document.querySelectorAll('.count-pill').forEach((el) => {
          el.classList.toggle('active', el === target);
        });
        this.renderLocalKeyTest();
      }
    });

    document.getElementById('btn-start-local')!.addEventListener('click', () => {
      this.lastMode = 'local';
      this.callbacks.onStartGame('local', this.selectedLocalCount, this.toggleLocalBots.checked);
    });

    const handleMuteToggle = (e: Event) => {
      e.stopPropagation();
      const muted = this.callbacks.onToggleMute();
      const vol = Number(this.sliderMenuVolume.value) / 100;
      this.syncAudioUI(vol, muted);
    };

    this.btnHudMute.addEventListener('click', handleMuteToggle);
    this.btnMenuMute.addEventListener('click', handleMuteToggle);

    const handleSliderInput = (slider: HTMLInputElement) => {
      const pct = Number(slider.value);
      const vol01 = Math.max(0, Math.min(1, pct / 100));
      this.callbacks.onChangeVolume(vol01);
      this.syncAudioUI(vol01, vol01 === 0);
    };

    for (const slider of [this.sliderMenuVolume, this.sliderHudVolume]) {
      slider.addEventListener('pointerdown', (e) => e.stopPropagation());
      slider.addEventListener('input', () => handleSliderInput(slider));
    }

    this.btnBackMenu.addEventListener('click', () => this.callbacks.onBackToMenu());
    this.btnEndMenu.addEventListener('click', () => this.callbacks.onBackToMenu());

    this.btnPlayAgain.addEventListener('click', () => {
      this.callbacks.onStartGame(
        this.lastMode,
        this.selectedLocalCount,
        this.toggleLocalBots.checked
      );
    });

    this.btnContinueEndless.addEventListener('click', () => {
      this.callbacks.onContinueEndless();
    });

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space' && !this.endScreen.classList.contains('hidden')) {
        e.preventDefault();
        this.callbacks.onStartGame(
          this.lastMode,
          this.selectedLocalCount,
          this.toggleLocalBots.checked
        );
      }
    });
  }

  public syncAudioUI(volume01: number, muted: boolean): void {
    const pct = Math.round(Math.max(0, Math.min(1, volume01)) * 100);
    const displayPct = muted ? 0 : pct;
    const icon =
      muted || pct === 0
        ? ICON_SPEAKER_MUTE
        : pct < 45
          ? ICON_SPEAKER_LOW
          : ICON_SPEAKER_HIGH;

    this.btnMenuMute.innerHTML = icon;
    this.btnHudMute.innerHTML = icon;
    this.menuVolumePct.textContent = `${displayPct}%`;

    for (const slider of [this.sliderMenuVolume, this.sliderHudVolume]) {
      slider.value = String(pct);
      slider.setAttribute('aria-valuetext', muted ? 'Silenciado' : `${pct}%`);
      // Sync CSS custom properties per Modern Web Guidance (slider) for Safari/WebKit fallback
      slider.style.setProperty('--attr-min', slider.min || '0');
      slider.style.setProperty('--attr-max', slider.max || '100');
      slider.style.setProperty('--control-value', String(muted ? 0 : pct));
    }
  }

  private renderLocalKeyTest(): void {
    this.localKeyTest.innerHTML = '';
    for (let i = 0; i < this.selectedLocalCount; i++) {
      const preset = LOCAL_PLAYER_PRESETS[i];
      const badge = document.createElement('div');
      badge.className = 'key-badge';
      badge.dataset.code = preset.code;
      badge.style.borderColor = preset.cssColor;
      badge.innerHTML = `<span>${preset.name}</span><kbd>${preset.keyDisplay}</kbd>`;
      this.localKeyTest.appendChild(badge);
    }
  }

  private renderEmoteBar(): void {
    this.emoteBar.innerHTML = '';
    EMOTES.forEach((em, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emote-key-btn';
      btn.dataset.emoteIdx = String(idx);
      btn.title = `${em.label} (${em.keyNum})`;
      btn.innerHTML = `<kbd>${em.keyNum}</kbd><span>${em.emoji}</span>`;
      btn.addEventListener('pointerdown', (e) => e.stopPropagation());
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.pulseEmoteButton(idx);
        this.callbacks.onSendEmote(idx);
      });
      this.emoteBar.appendChild(btn);
    });
  }

  public pulseEmoteButton(emoteIndex: number): void {
    const btn = this.emoteBar.querySelector<HTMLElement>(`[data-emote-idx="${emoteIndex}"]`);
    if (!btn) return;
    btn.classList.remove('is-pop');
    void btn.offsetWidth;
    btn.classList.add('is-pop');
    window.setTimeout(() => btn.classList.remove('is-pop'), 220);
  }

  public handleEvents(events: SimEvent[]): void {
    for (const ev of events) {
      if (ev.type === 'emote') {
        this.pushEmoteBubble(ev.senderName, ev.emoji, ev.color);
      }
    }
  }

  private pushEmoteBubble(senderName: string, emoji: string, colorHex: number): void {
    const bubble = document.createElement('div');
    bubble.className = 'emote-bubble';
    const cssColor = `#${colorHex.toString(16).padStart(6, '0')}`;
    bubble.innerHTML = `
      <span class="emote-bubble-dot" style="background:${cssColor}"></span>
      <span>${senderName}</span>
      <span class="emote-bubble-emoji">${emoji}</span>
    `;
    this.emoteFeed.appendChild(bubble);

    while (this.emoteFeed.children.length > 5) {
      this.emoteFeed.removeChild(this.emoteFeed.firstElementChild!);
    }

    window.setTimeout(() => {
      bubble.remove();
    }, 2100);
  }

  public showCallout(text: string, durationMs = 1500): void {
    this.centerCallout.textContent = text;
    this.centerCallout.classList.remove('hidden');
    if (this.calloutTimeout !== null) {
      window.clearTimeout(this.calloutTimeout);
    }
    this.calloutTimeout = window.setTimeout(() => {
      this.centerCallout.classList.add('hidden');
    }, durationMs);
  }

  public update(snap: GameSnapshot): void {
    this.recWins.textContent = String(snap.highScores.tournamentWins);
    this.recBestRound.textContent = `Ronda ${snap.highScores.bestRound}`;

    if (snap.phase === 'menu' && !this.localSetup.classList.contains('hidden')) {
      this.localKeyTest.querySelectorAll<HTMLElement>('.key-badge').forEach((el) => {
        const code = el.dataset.code ?? '';
        el.classList.toggle('is-active', this.input.isCodePressed(code));
      });
    }

    const isMenu = snap.phase === 'menu';
    const isGameOver = snap.phase === 'game_over';

    this.menuScreen.classList.toggle('hidden', !isMenu);
    this.hudTop.classList.toggle('hidden', isMenu);
    this.emoteFeed.classList.toggle('hidden', isMenu);
    this.hudBottom.classList.toggle('hidden', isMenu || isGameOver);
    this.endScreen.classList.toggle('hidden', !isGameOver);

    if (isMenu && this.emoteFeed.children.length > 0) {
      this.emoteFeed.innerHTML = '';
    }

    if (snap.phase !== this.lastPhase) {
      if (snap.phase === 'drop_in') {
        this.showCallout(
          snap.round === 1 ? '¡AGÁRRATE AL MURO!' : `RONDA ${snap.round} · ${snap.targetWallHeight.toFixed(1)}m`,
          1350
        );
      } else if (snap.phase === 'round_clear') {
        this.showCallout(`¡RONDA ${snap.round} SUPERADA!`, 1250);
      }
      this.lastPhase = snap.phase;
    }

    if (isMenu) return;

    this.hudRoundVal.textContent = String(snap.round);
    this.hudWallVal.textContent = `${snap.wallHeight.toFixed(1)}m`;
    const wallPct = Math.max(8, Math.min(100, (snap.wallHeight / 12.0) * 100));
    this.hudWallBar.style.width = `${wallPct}%`;

    this.hudAliveVal.textContent = `${snap.aliveCount} / ${snap.totalCount}`;
    this.hudLapBar.style.width = `${(snap.lapRatio * 100).toFixed(1)}%`;

    if (snap.mode === 'local') {
      this.soloHint.classList.add('hidden');
      this.localRoster.classList.remove('hidden');
      this.localRoster.innerHTML = snap.humans
        .map(
          (h) => `
          <div class="roster-chip ${h.alive ? '' : 'is-out'}" style="border-color: ${h.cssColor}">
            <span class="roster-dot" style="background: ${h.cssColor}"></span>
            <span>${h.name}</span>
            <kbd>${h.keyLabel}</kbd>
          </div>`
        )
        .join('');
    } else {
      this.localRoster.classList.add('hidden');
      this.soloHint.classList.toggle('hidden', snap.round > 1);
    }

    if (isGameOver) {
      const won = snap.winnerName !== null && (snap.mode === 'tournament' || snap.mode === 'local');
      this.endIcon.innerHTML = won ? ICON_CROWN : ICON_BOLT;

      if (snap.mode === 'local') {
        this.endTitle.textContent = snap.winnerName ? `¡GANA ${snap.winnerName}!` : 'EMPATE TOTAL';
        this.endSubtitle.textContent = `Último superviviente en la Ronda ${snap.round}.`;
      } else if (won) {
        this.endTitle.textContent = '¡CAMPEÓN DE DR8P!';
        this.endSubtitle.textContent = `Superaste a los 19 bots en la Ronda ${snap.round}.`;
      } else {
        this.endTitle.textContent = '¡AL VACÍO!';
        this.endSubtitle.textContent = `Llegaste hasta la Ronda ${snap.round} (${snap.wallHeight.toFixed(1)}m).`;
      }

      this.endRound.textContent = String(snap.round);
      this.endWall.textContent = `${snap.wallHeight.toFixed(1)}m`;

      const showEndless = snap.mode === 'tournament' && won && !snap.endlessAfterWin;
      this.btnContinueEndless.classList.toggle('hidden', !showEndless);
    }
  }
}
