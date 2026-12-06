import { LOCAL_PLAYER_PRESETS } from '../core/constants';
import type { GameMode, GameSnapshot } from '../core/types';
import type { InputManager } from '../input/InputManager';

export interface UICallbacks {
  onStartGame: (mode: GameMode, localCount: number, localFillBots: boolean) => void;
  onContinueEndless: () => void;
  onBackToMenu: () => void;
  onToggleMute: () => boolean;
}

export class UIManager {
  private readonly hudTop = document.getElementById('hud-top')!;
  private readonly hudRoundVal = document.getElementById('hud-round-val')!;
  private readonly hudWallVal = document.getElementById('hud-wall-val')!;
  private readonly hudWallBar = document.getElementById('hud-wall-bar')!;
  private readonly hudAliveVal = document.getElementById('hud-alive-val')!;
  private readonly hudLapBar = document.getElementById('hud-lap-bar')!;
  private readonly btnMute = document.getElementById('btn-mute')!;
  private readonly btnBackMenu = document.getElementById('btn-back-menu')!;

  private readonly centerCallout = document.getElementById('center-callout')!;
  private readonly hudBottom = document.getElementById('hud-bottom')!;
  private readonly soloHint = document.getElementById('solo-hint')!;
  private readonly localRoster = document.getElementById('local-roster')!;

  private readonly menuScreen = document.getElementById('menu-screen')!;
  private readonly recWins = document.getElementById('rec-wins')!;
  private readonly recSurvival = document.getElementById('rec-survival')!;
  private readonly localSetup = document.getElementById('local-setup')!;
  private readonly localKeyTest = document.getElementById('local-key-test')!;
  private readonly toggleLocalBots = document.getElementById('toggle-local-bots') as HTMLInputElement;
  private readonly btnMenuMute = document.getElementById('btn-menu-mute')!;
  private readonly btnOpenControls = document.getElementById('btn-open-controls')!;

  private readonly endScreen = document.getElementById('end-screen')!;
  private readonly endBadge = document.getElementById('end-badge')!;
  private readonly endTitle = document.getElementById('end-title')!;
  private readonly endSubtitle = document.getElementById('end-subtitle')!;
  private readonly endRound = document.getElementById('end-round')!;
  private readonly endWall = document.getElementById('end-wall')!;
  private readonly btnContinueEndless = document.getElementById('btn-continue-endless')!;
  private readonly btnPlayAgain = document.getElementById('btn-play-again')!;
  private readonly btnEndMenu = document.getElementById('btn-end-menu')!;

  private readonly controlsDialog = document.getElementById('controls-dialog') as HTMLDialogElement;

  private selectedLocalCount = 2;
  private lastMode: GameMode = 'tournament';
  private calloutTimeout: number | null = null;
  private lastPhase = '';

  constructor(
    private readonly callbacks: UICallbacks,
    private readonly input: InputManager
  ) {
    this.bindEvents();
    this.renderLocalKeyTest();
  }

  private bindEvents(): void {
    document.getElementById('btn-mode-tournament')!.addEventListener('click', () => {
      this.lastMode = 'tournament';
      this.callbacks.onStartGame('tournament', this.selectedLocalCount, this.toggleLocalBots.checked);
    });

    document.getElementById('btn-mode-survival')!.addEventListener('click', () => {
      this.lastMode = 'survival';
      this.callbacks.onStartGame('survival', this.selectedLocalCount, this.toggleLocalBots.checked);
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

    const handleMute = () => {
      const muted = this.callbacks.onToggleMute();
      this.btnMute.textContent = muted ? '🔇' : '🔊';
      this.btnMenuMute.textContent = muted ? 'Audio: Silenciado' : 'Audio: Activado';
    };

    this.btnMute.addEventListener('click', handleMute);
    this.btnMenuMute.addEventListener('click', handleMute);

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

    // Native modal dialog with light-dismiss fallback for browsers without closedby
    this.btnOpenControls.addEventListener('click', () => {
      this.controlsDialog.showModal();
    });

    this.controlsDialog.addEventListener('close', () => {
      this.controlsDialog.returnValue = '';
    });

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = this.controlsDialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      this.controlsDialog.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e);
      });
      this.controlsDialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e)) {
          this.controlsDialog.close();
        }
      });
    }

    // Quick Spacebar restart from game over screen
    window.addEventListener('keydown', (e) => {
      if (
        e.code === 'Space' &&
        !this.endScreen.classList.contains('hidden') &&
        !this.controlsDialog.open
      ) {
        e.preventDefault();
        this.callbacks.onStartGame(
          this.lastMode,
          this.selectedLocalCount,
          this.toggleLocalBots.checked
        );
      }
    });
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
    this.recSurvival.textContent = `Ronda ${snap.highScores.bestSurvivalRound}`;

    // Update live key test highlights in Local lobby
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
    this.hudBottom.classList.toggle('hidden', isMenu || isGameOver);
    this.endScreen.classList.toggle('hidden', !isGameOver);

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

    // Top HUD values
    this.hudRoundVal.textContent = String(snap.round);
    this.hudWallVal.textContent = `${snap.wallHeight.toFixed(1)}m`;
    const wallPct = Math.max(8, Math.min(100, (snap.wallHeight / 12.0) * 100));
    this.hudWallBar.style.width = `${wallPct}%`;

    this.hudAliveVal.textContent = `${snap.aliveCount} / ${snap.totalCount}`;
    this.hudLapBar.style.width = `${(snap.lapRatio * 100).toFixed(1)}%`;

    // Bottom HUD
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

    // End Screen
    if (isGameOver) {
      const won = snap.winnerName !== null && (snap.mode === 'tournament' || snap.mode === 'local');
      this.endBadge.textContent = won ? '¡VICTORIA!' : 'FIN DE PARTIDA';
      if (snap.mode === 'local') {
        this.endTitle.textContent = snap.winnerName ? `¡GANA ${snap.winnerName}!` : 'EMPATE TOTAL';
        this.endSubtitle.textContent = `Último superviviente del circuito en la Ronda ${snap.round}.`;
      } else if (won) {
        this.endTitle.textContent = '¡CAMPEÓN DEL 8!';
        this.endSubtitle.textContent = `Has derrotado a los 19 bots en la Ronda ${snap.round}.`;
      } else {
        this.endTitle.textContent = '¡AL VACÍO!';
        this.endSubtitle.textContent = `Llegaste hasta la Ronda ${snap.round} con una pared de ${snap.wallHeight.toFixed(1)}m.`;
      }

      this.endRound.textContent = String(snap.round);
      this.endWall.textContent = `${snap.wallHeight.toFixed(1)}m`;

      const showEndless = snap.mode === 'tournament' && won && !snap.endlessAfterWin;
      this.btnContinueEndless.classList.toggle('hidden', !showEndless);
    }
  }
}
