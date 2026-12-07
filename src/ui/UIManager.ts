import { EMOTES, LOCAL_PLAYER_PRESETS } from '../core/constants';
import {
  CUSTOM_HATS,
  getColorOptionByColor,
  getUnlockedColors,
  getUnlockedFlames,
  getUnlockedVisors,
  loadSecretColorUnlockCount,
  sanitizePlayerName,
  type PlayerCustomization,
} from '../core/customization';
import type { GameMode, GameSnapshot, SimEvent } from '../core/types';
import { isTouchDevice, type InputManager } from '../input/InputManager';
import {
  CharacterPreview,
  generateOptionThumbnails,
  type CustomizationThumbnails,
} from '../render/CharacterPreview';
import { initMagnetism } from './magnetism';

export interface UICallbacks {
  onStartGame: (mode: GameMode, localCount: number, localFillBots: boolean, startMapNumber: number) => void;
  onContinueEndless: () => void;
  onBackToMenu: () => void;
  onToggleMute: () => { muted: boolean; volume: number };
  onChangeVolume: (vol01: number) => void;
  onSendEmote: (emoteIndex: number) => void;
  onSpamVictoryFire: () => void;
  onChangeCustomization: (custom: PlayerCustomization) => void;
}

const ICON_SPEAKER_HIGH = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7m2.8-9.8a9 9 0 0 1 0 12.6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`;
const ICON_SPEAKER_LOW = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg>`;
const ICON_SPEAKER_MUTE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5L6 9H3v6h3l5 4V5z" fill="currentColor"/><path d="M21 9l-6 6m0-6l6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;

export class UIManager {
  private readonly hudTop = document.getElementById('hud-top')!;
  private readonly hudRoundLabel = document.getElementById('hud-round-label')!;
  private readonly hudRoundVal = document.getElementById('hud-round-val')!;
  private readonly hudDistVal = document.getElementById('hud-dist-val')!;
  private readonly hudLapBar = document.getElementById('hud-lap-bar')!;
  private readonly hudAliveVal = document.getElementById('hud-alive-val')!;
  private readonly hudAliveBar = document.getElementById('hud-alive-bar')!;
  private readonly btnHudMute = document.getElementById('btn-hud-mute')!;
  private readonly sliderHudVolume = document.getElementById('slider-hud-volume') as HTMLInputElement;
  private readonly btnBackMenu = document.getElementById('btn-back-menu')!;

  private readonly emoteFeed = document.getElementById('emote-feed')!;
  private readonly emoteBar = document.getElementById('emote-bar')!;
  private readonly topNotice = document.getElementById('top-notice')!;
  private readonly centerCallout = document.getElementById('center-callout')!;
  private readonly hudBottom = document.getElementById('hud-bottom')!;
  private readonly localRoster = document.getElementById('local-roster')!;
  private readonly localTouchPads = document.getElementById('local-touch-pads')!;

  private readonly menuScreen = document.getElementById('menu-screen')!;
  private readonly recWins = document.getElementById('rec-wins')!;
  private readonly recBestRound = document.getElementById('rec-best-round')!;
  private readonly modeLocalShell = document.getElementById('mode-local-shell')!;
  private readonly btnModeLocal = document.getElementById('btn-mode-local')!;
  private readonly localSetup = document.getElementById('local-setup')!;
  private readonly btnLocalMinus = document.getElementById('btn-local-minus') as HTMLButtonElement;
  private readonly btnLocalPlus = document.getElementById('btn-local-plus') as HTMLButtonElement;
  private readonly localPlayerCountVal = document.getElementById('local-player-count')!;
  private readonly localKeyTest = document.getElementById('local-key-test')!;
  private readonly toggleLocalBots = document.getElementById('toggle-local-bots') as HTMLInputElement;
  private readonly btnMenuMute = document.getElementById('btn-menu-mute')!;
  private readonly sliderMenuVolume = document.getElementById('slider-menu-volume') as HTMLInputElement;
  private readonly menuVolumePct = document.getElementById('menu-volume-pct')!;

  private readonly endScreen = document.getElementById('end-screen')!;
  private readonly endIcon = document.getElementById('end-icon')!;
  private readonly endTitle = document.getElementById('end-title')!;
  private readonly endSubtitle = document.getElementById('end-subtitle')!;
  private readonly endDistance = document.getElementById('end-distance')!;
  private readonly endAliveBox = document.getElementById('end-alive-box')!;
  private readonly endAlive = document.getElementById('end-alive')!;
  private readonly btnVictoryFire = document.getElementById('btn-victory-fire')!;
  private readonly btnDebugRound = document.getElementById('btn-debug-round')!;
  private readonly customizePreviewHost = document.getElementById('customize-preview-host')!;
  private readonly customNameInput = document.getElementById('customize-name-input') as HTMLInputElement;
  private readonly customSkinNameEl = document.getElementById('custom-skin-name')!;
  private readonly customColorsEl = document.getElementById('custom-colors')!;
  private readonly customHatsEl = document.getElementById('custom-hats')!;
  private readonly customVisorsEl = document.getElementById('custom-visors')!;
  private readonly customFlamesEl = document.getElementById('custom-flames')!;
  private readonly btnContinueEndless = document.getElementById('btn-continue-endless')!;

  private readonly charPreview: CharacterPreview;
  private readonly customThumbs: CustomizationThumbnails;
  private readonly btnPlayAgain = document.getElementById('btn-play-again')!;
  private readonly btnEndMenu = document.getElementById('btn-end-menu')!;

  private selectedLocalCount = 2;
  private debugStartMap = 8;
  private lastMode: GameMode = 'tournament';
  private calloutTimeout: number | null = null;
  private topNoticeTimeout: number | null = null;
  private endScreenTimeout: number | null = null;
  private lastPhase = '';
  private lastUnlockedColorCount = loadSecretColorUnlockCount();
  private renderedTouchPadCount = 0;
  private readonly touchMode = isTouchDevice();

  constructor(
    private readonly callbacks: UICallbacks,
    private readonly input: InputManager,
    initialVolume01: number,
    initialMuted: boolean,
    private customization: PlayerCustomization
  ) {
    if (this.touchMode) {
      document.documentElement.classList.add('is-touch');
      this.btnPlayAgain.textContent = '¡Otra Vez!';
    }
    this.charPreview = new CharacterPreview(this.customizePreviewHost, this.customization);
    this.customThumbs = generateOptionThumbnails();
    this.bindEvents();
    this.syncLocalStepper();
    this.renderLocalKeyTest();
    this.renderCustomizePanel();
    this.renderEmoteBar();
    this.syncAudioUI(initialVolume01, initialMuted);
    initMagnetism();
  }

  public updatePreview(elapsed: number, dt = 1 / 60): void {
    if (!this.menuScreen.classList.contains('hidden')) {
      this.charPreview.update(elapsed, dt);
    }
  }

  private bindEvents(): void {
    document.getElementById('btn-mode-tournament')!.addEventListener('click', () => {
      this.lastMode = 'tournament';
      this.callbacks.onStartGame('tournament', this.selectedLocalCount, this.toggleLocalBots.checked, this.debugStartMap);
    });

    this.btnDebugRound.addEventListener('click', () => {
      this.debugStartMap = this.debugStartMap <= 0 ? 8 : this.debugStartMap - 1;
      this.btnDebugRound.textContent = `Debug Ronda: ${this.debugStartMap}`;
    });

    this.btnModeLocal.addEventListener('click', () => {
      const isOpen = this.modeLocalShell.classList.toggle('is-open');
      this.btnModeLocal.setAttribute('aria-expanded', String(isOpen));
      this.localSetup.setAttribute('aria-hidden', String(!isOpen));
    });

    const updateLocalCount = (delta: number) => {
      const next = Math.max(2, Math.min(8, this.selectedLocalCount + delta));
      if (next === this.selectedLocalCount) return;
      this.selectedLocalCount = next;
      this.syncLocalStepper();
      this.renderLocalKeyTest();
    };

    this.btnLocalMinus.addEventListener('click', () => updateLocalCount(-1));
    this.btnLocalPlus.addEventListener('click', () => updateLocalCount(1));

    this.localSetup.addEventListener('contextmenu', (e) => e.preventDefault());

    document.getElementById('btn-start-local')!.addEventListener('click', () => {
      this.lastMode = 'local';
      this.callbacks.onStartGame('local', this.selectedLocalCount, this.toggleLocalBots.checked, this.debugStartMap);
    });

    const handleMuteToggle = (e: Event) => {
      e.stopPropagation();
      const { muted, volume } = this.callbacks.onToggleMute();
      this.syncAudioUI(volume, muted);
    };

    this.btnHudMute.addEventListener('click', handleMuteToggle);
    this.btnMenuMute.addEventListener('click', handleMuteToggle);

    const handleSliderInput = (slider: HTMLInputElement) => {
      const pct = Math.round(Math.max(0, Math.min(100, Number(slider.value))));
      const vol01 = pct / 100;
      this.callbacks.onChangeVolume(vol01);
      this.syncAudioUI(vol01, pct === 0);
    };

    for (const slider of [this.sliderMenuVolume, this.sliderHudVolume]) {
      slider.addEventListener('pointerdown', (e) => e.stopPropagation());
      slider.addEventListener('input', () => handleSliderInput(slider));
      slider.addEventListener('change', () => handleSliderInput(slider));
    }

    this.btnBackMenu.addEventListener('click', () => this.callbacks.onBackToMenu());
    this.btnEndMenu.addEventListener('click', () => this.callbacks.onBackToMenu());

    this.btnPlayAgain.addEventListener('click', () => {
      this.callbacks.onStartGame(
        this.lastMode,
        this.selectedLocalCount,
        this.toggleLocalBots.checked,
        this.debugStartMap
      );
    });

    this.btnContinueEndless.addEventListener('click', () => {
      this.callbacks.onContinueEndless();
    });

    this.btnVictoryFire.addEventListener('click', (e) => {
      e.stopPropagation();
      this.btnVictoryFire.classList.remove('is-pop');
      void this.btnVictoryFire.offsetWidth;
      this.btnVictoryFire.classList.add('is-pop');
      window.setTimeout(() => this.btnVictoryFire.classList.remove('is-pop'), 180);
      this.callbacks.onSpamVictoryFire();
    });

    const syncNameInputWidth = () => {
      const len = Math.max(2, this.customNameInput.value.length);
      this.customNameInput.style.width = `${len + 0.4}ch`;
    };
    this.customNameInput.value = this.customization.name;
    syncNameInputWidth();
    this.customNameInput.addEventListener('input', () => {
      syncNameInputWidth();
      this.customization = {
        ...this.customization,
        name: sanitizePlayerName(this.customNameInput.value),
      };
      this.callbacks.onChangeCustomization(this.customization);
    });
    this.customNameInput.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        if (e.isComposing || e.keyCode === 229) return;
        this.customNameInput.blur();
      }
    });
    this.customNameInput.addEventListener('blur', () => {
      const clean = sanitizePlayerName(this.customNameInput.value);
      this.customNameInput.value = clean;
      syncNameInputWidth();
      this.customization = { ...this.customization, name: clean };
      this.callbacks.onChangeCustomization(this.customization);
    });

    window.addEventListener('keydown', (e) => {
      const active = document.activeElement;
      if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' && !this.endScreen.classList.contains('hidden')) {
        e.preventDefault();
        this.callbacks.onStartGame(
          this.lastMode,
          this.selectedLocalCount,
          this.toggleLocalBots.checked,
          this.debugStartMap
        );
      }
    });
  }

  public syncAudioUI(volume01: number, muted: boolean): void {
    const pct = Math.round(Math.max(0, Math.min(1, volume01)) * 100);
    const isEffectivelyMuted = muted || pct === 0;
    const icon = isEffectivelyMuted
      ? ICON_SPEAKER_MUTE
      : pct < 45
        ? ICON_SPEAKER_LOW
        : ICON_SPEAKER_HIGH;
    const muteTooltip = isEffectivelyMuted ? 'Activar audio' : 'Silenciar audio';

    for (const btn of [this.btnMenuMute, this.btnHudMute]) {
      btn.innerHTML = icon;
      btn.title = muteTooltip;
      btn.setAttribute('aria-label', muteTooltip);
      btn.setAttribute('aria-pressed', String(isEffectivelyMuted));
      btn.classList.toggle('is-muted', isEffectivelyMuted);
      btn.closest('.audio-pill')?.classList.toggle('is-muted', isEffectivelyMuted);
    }

    // Preserve previous selected volume percentage & slider position while muted
    this.menuVolumePct.textContent = `${pct}%`;

    for (const slider of [this.sliderMenuVolume, this.sliderHudVolume]) {
      slider.value = String(pct);
      slider.setAttribute('aria-valuetext', isEffectivelyMuted ? `${pct}% (silenciado)` : `${pct}%`);
      slider.style.setProperty('--attr-min', slider.min || '0');
      slider.style.setProperty('--attr-max', slider.max || '100');
      slider.style.setProperty('--control-value', String(pct));
    }
  }

  private renderCustomizePanel(): void {
    this.charPreview.setCustomization(this.customization);
    this.customSkinNameEl.textContent = getColorOptionByColor(this.customization.color).label;

    this.customColorsEl.innerHTML = '';
    const unlockedColors = getUnlockedColors();
    const baseColors = unlockedColors.filter((c) => !c.fluorescent);
    const secretColors = unlockedColors.filter((c) => Boolean(c.fluorescent));

    const appendSwatches = (container: HTMLElement, list: typeof unlockedColors) => {
      for (const c of list) {
        const btn = document.createElement('button');
        const isActive = this.customization.color === c.color;
        btn.type = 'button';
        btn.className = `custom-swatch ${isActive ? 'active' : ''} ${c.fluorescent ? 'is-fluorescent' : ''}`;
        btn.dataset.magnetic = '3.2';
        btn.style.background = c.swatchCss;
        if (c.fluorescent) {
          btn.style.color = c.cssColor;
        }
        btn.title = c.label;
        btn.setAttribute('aria-label', c.label);
        btn.setAttribute('aria-pressed', String(isActive));
        btn.addEventListener('click', () => {
          this.customization = {
            ...this.customization,
            color: c.color,
            accentColor: c.accentColor,
            cssColor: c.cssColor,
            fluorescent: Boolean(c.fluorescent),
            skinPattern: c.pattern,
            patternColor: c.patternColor,
            noseColor: c.noseColor,
          };
          this.callbacks.onChangeCustomization(this.customization);
          this.renderCustomizePanel();
          this.renderLocalKeyTest();
        });
        container.appendChild(btn);
      }
    };

    const baseRow = document.createElement('div');
    baseRow.className = 'custom-swatches-base';
    appendSwatches(baseRow, baseColors);
    this.customColorsEl.appendChild(baseRow);

    if (secretColors.length > 0) {
      const secretRow = document.createElement('div');
      secretRow.className = 'custom-swatches-secret';
      secretRow.setAttribute('aria-label', 'Estilos secretos desbloqueados');
      appendSwatches(secretRow, secretColors);
      this.customColorsEl.appendChild(secretRow);
    }

    const renderThumbOptions = <T extends string>(
      container: HTMLElement,
      items: Array<{ id: T; label: string }>,
      thumbs: Record<T, string>,
      activeId: T,
      onSelect: (id: T) => void,
      secretIds: ReadonlySet<T> = new Set()
    ) => {
      container.innerHTML = '';
      for (const item of items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        const isSecret = secretIds.has(item.id);
        btn.className = `custom-thumb-btn ${activeId === item.id ? 'active' : ''} ${isSecret ? 'is-secret-unlock' : ''}`;
        btn.dataset.magnetic = '3.5';
        btn.innerHTML = `<img class="custom-thumb-img" src="${thumbs[item.id]}" alt="${item.label}" /><span>${item.label}</span>`;
        btn.addEventListener('click', () => {
          onSelect(item.id);
          this.callbacks.onChangeCustomization(this.customization);
          this.renderCustomizePanel();
        });
        container.appendChild(btn);
      }
    };

    renderThumbOptions(
      this.customHatsEl,
      CUSTOM_HATS,
      this.customThumbs.hats,
      this.customization.hat,
      (hat) => {
        this.customization = { ...this.customization, hat };
      }
    );
    renderThumbOptions(
      this.customVisorsEl,
      getUnlockedVisors(),
      this.customThumbs.visors,
      this.customization.visor,
      (visor) => {
        this.customization = { ...this.customization, visor };
      },
      new Set(['laser'])
    );
    renderThumbOptions(
      this.customFlamesEl,
      getUnlockedFlames(),
      this.customThumbs.flames,
      this.customization.flame,
      (flame) => {
        this.customization = { ...this.customization, flame };
      },
      new Set(['plasma'])
    );
  }

  private syncLocalStepper(): void {
    this.localPlayerCountVal.textContent = String(this.selectedLocalCount);
    this.btnLocalMinus.disabled = this.selectedLocalCount <= 2;
    this.btnLocalPlus.disabled = this.selectedLocalCount >= 8;
  }

  private renderLocalKeyTest(): void {
    this.localKeyTest.innerHTML = '';
    for (let i = 0; i < this.selectedLocalCount; i++) {
      const preset = LOCAL_PLAYER_PRESETS[i];
      if (!preset) break;
      const playerColor = i === 0 ? this.customization.cssColor : preset.cssColor;
      const badge = document.createElement('div');
      badge.className = 'key-badge';
      badge.dataset.playerIndex = String(i);
      badge.style.borderColor = playerColor;
      badge.innerHTML = this.touchMode
        ? `<span class="key-badge-player"><span class="key-badge-dot" style="background:${playerColor};color:${playerColor}"></span><span>${preset.label}</span></span>`
        : `<span class="key-badge-player"><span class="key-badge-dot" style="background:${playerColor};color:${playerColor}"></span><span>${preset.label}</span></span><kbd class="key-badge-kbd">${preset.keyDisplay}</kbd>`;

      // Allow touch/click testing directly on the player pad in Setup
      badge.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        badge.setPointerCapture(e.pointerId);
        this.input.setTouchPlayerHold(i, e.pointerId, true);
      });
      const release = (e: PointerEvent) => {
        this.input.setTouchPlayerHold(i, e.pointerId, false);
      };
      badge.addEventListener('pointerup', release);
      badge.addEventListener('pointercancel', release);

      this.localKeyTest.appendChild(badge);
    }
  }

  private renderLocalTouchPads(humans: GameSnapshot['humans']): void {
    if (this.renderedTouchPadCount !== humans.length) {
      this.renderedTouchPadCount = humans.length;
      this.localTouchPads.innerHTML = '';

      humans.forEach((h, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'touch-pad-btn';
        btn.dataset.playerIndex = String(idx);
        btn.style.background = h.cssColor;
        btn.textContent = h.name;

        btn.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          btn.setPointerCapture(e.pointerId);
          this.input.setTouchPlayerHold(idx, e.pointerId, true);
          btn.classList.add('is-pressed');
        });

        const release = (e: PointerEvent) => {
          this.input.setTouchPlayerHold(idx, e.pointerId, false);
          if (!this.input.isTouchPlayerHeld(idx)) {
            btn.classList.remove('is-pressed');
          }
        };

        btn.addEventListener('pointerup', release);
        btn.addEventListener('pointercancel', release);

        this.localTouchPads.appendChild(btn);
      });
    }

    this.localTouchPads.querySelectorAll<HTMLElement>('.touch-pad-btn').forEach((btn) => {
      const idx = Number(btn.dataset.playerIndex);
      const human = humans[idx];
      if (!human) return;
      btn.classList.toggle('is-out', !human.alive);
      if (!human.alive) {
        btn.classList.remove('is-pressed');
      }
    });
  }

  private renderEmoteBar(): void {
    this.emoteBar.innerHTML = '';
    EMOTES.forEach((em, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'emote-key-btn';
      btn.dataset.magnetic = '4';
      btn.dataset.emoteIdx = String(idx);
      btn.title = `${em.label}`;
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

  public showTopNotice(text: string, durationMs = 3200): void {
    this.topNotice.textContent = text;
    this.topNotice.classList.remove('hidden');
    if (this.topNoticeTimeout !== null) {
      window.clearTimeout(this.topNoticeTimeout);
    }
    this.topNoticeTimeout = window.setTimeout(() => {
      this.topNotice.classList.add('hidden');
    }, durationMs);
  }

  public update(snap: GameSnapshot): void {
    this.recWins.textContent = String(snap.highScores.tournamentWins);
    this.recBestRound.textContent = `Ronda ${snap.highScores.bestRound}`;

    if (snap.phase === 'menu' && this.modeLocalShell.classList.contains('is-open')) {
      this.localKeyTest.querySelectorAll<HTMLElement>('.key-badge').forEach((el) => {
        const idx = Number(el.dataset.playerIndex);
        el.classList.toggle('is-active', this.input.isPlayerActive(idx));
      });
    }

    const isMenu = snap.phase === 'menu';
    const isGameOver = snap.phase === 'game_over';

    this.menuScreen.classList.toggle('hidden', !isMenu);
    this.hudTop.classList.toggle('hidden', isMenu);
    this.emoteFeed.classList.toggle('hidden', isMenu);
    this.hudBottom.classList.toggle('hidden', isMenu || isGameOver);

    if (!isGameOver) {
      if (this.endScreenTimeout !== null) {
        window.clearTimeout(this.endScreenTimeout);
        this.endScreenTimeout = null;
      }
      this.endScreen.classList.add('hidden');
    }

    if (isMenu && this.emoteFeed.children.length > 0) {
      this.emoteFeed.innerHTML = '';
    }
    if (isMenu) {
      const unlockCount = loadSecretColorUnlockCount();
      if (unlockCount !== this.lastUnlockedColorCount) {
        this.lastUnlockedColorCount = unlockCount;
        this.renderCustomizePanel();
      }
    }

    if (snap.phase !== this.lastPhase) {
      if (snap.phase === 'drop_in') {
        if (snap.round0Stage > 0) {
          this.showCallout(`VUELTA ${snap.round0Stage}/3`, 1400);
          this.showTopNotice('¡DESEMPATE A 3 RONDAS!', 3400);
        } else {
          this.showCallout(snap.round === 1 ? '¡AGÁRRATE AL MURO!' : `RONDA ${snap.mapNumber}`, 1400);
        }
      } else if (snap.phase === 'round_clear') {
        const label =
          snap.round0Stage > 0
            ? `¡VUELTA ${snap.round0Stage}/3 SUPERADA!`
            : `¡RONDA ${snap.mapNumber} SUPERADA!`;
        this.showCallout(label, 1350);
      } else if (snap.phase === 'game_over') {
        if (snap.unlockedSecretColorLabel) {
          this.showTopNotice(`¡DESBLOQUEO SECRETO: ${snap.unlockedSecretColorLabel.toUpperCase()}!`, 4200);
        }
        if (this.endScreenTimeout !== null) {
          window.clearTimeout(this.endScreenTimeout);
        }
        this.endScreenTimeout = window.setTimeout(() => {
          this.endScreen.classList.remove('hidden');
          this.endScreenTimeout = null;
        }, 360);
      }
      this.lastPhase = snap.phase;
    }

    if (isMenu) return;

    this.hudRoundLabel.textContent = snap.round0Stage > 0 ? 'VUELTA' : 'RONDA';
    this.hudRoundVal.textContent =
      snap.round0Stage > 0 ? `${snap.round0Stage}/3` : String(snap.mapNumber);
    this.hudDistVal.textContent = `${Math.floor(snap.totalDistance)}m`;
    this.hudLapBar.style.width = `${(snap.lapRatio * 100).toFixed(1)}%`;

    this.hudAliveVal.textContent = `${snap.aliveCount} / ${snap.totalCount}`;
    const alivePct = Math.max(0, Math.min(100, (snap.aliveCount / Math.max(1, snap.totalCount)) * 100));
    this.hudAliveBar.style.width = `${alivePct.toFixed(1)}%`;

    if (snap.mode === 'local') {
      if (this.touchMode) {
        this.localRoster.classList.add('hidden');
        this.localTouchPads.classList.remove('hidden');
        this.renderLocalTouchPads(snap.humans);
      } else {
        this.localTouchPads.classList.add('hidden');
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
      }
    } else {
      this.localRoster.classList.add('hidden');
      this.localTouchPads.classList.add('hidden');
    }

    if (isGameOver) {
      const won =
        (snap.winnerName !== null || (snap.isTie && snap.humans.some((h) => h.alive))) &&
        (snap.mode === 'tournament' || snap.mode === 'local');
      this.endIcon.classList.toggle('hidden', !won);
      if (won) {
        this.endIcon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 17h16l-1.5-9-4.5 4L12 6l-2 6-4.5-4L4 17z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      }

      this.endTitle.classList.remove('is-drp');

      if (snap.isTie) {
        this.endTitle.textContent = '¡EMPATE!';
        this.endSubtitle.textContent = `Empate tras la Ronda 0: ${snap.tieNames.join(', ')}.`;
        this.endSubtitle.classList.remove('hidden');
      } else if (snap.mode === 'local') {
        if (snap.winnerName) {
          this.endTitle.textContent = `¡GANA ${snap.winnerName}!`;
          this.endSubtitle.classList.add('hidden');
        } else {
          this.endTitle.classList.add('is-drp');
          this.endTitle.innerHTML = `DR<span class="drp-num">${snap.mapNumber}</span>P`;
          this.endSubtitle.classList.add('hidden');
        }
      } else if (won) {
        this.endTitle.textContent = '¡CAMPEÓN DE DR8P!';
        this.endSubtitle.textContent = `Superaste a los 19 bots en la Ronda ${snap.mapNumber}.`;
        this.endSubtitle.classList.remove('hidden');
      } else {
        this.endTitle.classList.add('is-drp');
        this.endTitle.innerHTML = `DR<span class="drp-num">${snap.mapNumber}</span>P`;
        this.endSubtitle.classList.add('hidden');
      }

      this.endDistance.textContent = `${Math.floor(snap.totalDistance)}m`;
      this.endAlive.textContent = `${snap.aliveCount} / ${snap.totalCount}`;

      const showFireCard = won && !snap.isTie;
      this.endAliveBox.classList.toggle('hidden', showFireCard);
      this.btnVictoryFire.classList.toggle('hidden', !showFireCard);

      const showEndless =
        snap.mode === 'tournament' &&
        won &&
        !snap.isTie &&
        !snap.endlessAfterWin &&
        snap.mapNumber > 0;
      this.btnContinueEndless.classList.toggle('hidden', !showEndless);
    }
  }
}
