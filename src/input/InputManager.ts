import { EMOTES, LOCAL_PLAYER_PRESETS } from '../core/constants';
import type { GameMode, ParticipantInput } from '../core/types';

export function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0)
  );
}

export class InputManager {
  private pressedCodes = new Set<string>();
  private pressedMouseButtons = new Set<number>();
  private touchPlayerPointers = new Map<number, Set<number>>();
  private pointerDown = false;
  private mouseClickDown = false;
  private gameplayActive = false;
  private emoteHandler: ((emoteIndex: number) => void) | null = null;

  constructor(private readonly canvasTarget: HTMLElement) {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);

    this.canvasTarget.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerdown', this.onWindowPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('contextmenu', this.onContextMenu);
  }

  public setOnEmote(handler: (emoteIndex: number) => void): void {
    this.emoteHandler = handler;
  }

  public setGameplayActive(active: boolean): void {
    this.gameplayActive = active;
    if (!active) {
      this.pointerDown = false;
      this.pressedMouseButtons.clear();
      this.mouseClickDown = false;
      this.touchPlayerPointers.clear();
    }
  }

  public isCodePressed(code: string): boolean {
    return this.pressedCodes.has(code);
  }

  public setTouchPlayerHold(playerIndex: number, pointerId: number, active: boolean): void {
    let set = this.touchPlayerPointers.get(playerIndex);
    if (active) {
      if (!set) {
        set = new Set<number>();
        this.touchPlayerPointers.set(playerIndex, set);
      }
      set.add(pointerId);
    } else if (set) {
      set.delete(pointerId);
      if (set.size === 0) {
        this.touchPlayerPointers.delete(playerIndex);
      }
    }
  }

  public isTouchPlayerHeld(playerIndex: number): boolean {
    const set = this.touchPlayerPointers.get(playerIndex);
    return set !== undefined && set.size > 0;
  }

  public isPlayerActive(playerIndex: number): boolean {
    const preset = LOCAL_PLAYER_PRESETS[playerIndex];
    if (!preset) return false;
    if (preset.code === 'MouseAny') {
      return this.mouseClickDown || this.isTouchPlayerHeld(playerIndex);
    }
    if (preset.code === 'Digit6') {
      return (
        this.pressedCodes.has('Digit6') ||
        this.pressedCodes.has('Numpad6') ||
        this.isTouchPlayerHeld(playerIndex)
      );
    }
    return this.pressedCodes.has(preset.code) || this.isTouchPlayerHeld(playerIndex);
  }

  public getInputs(mode: GameMode, localPlayerCount: number): ParticipantInput[] {
    if (mode === 'local') {
      const inputs: ParticipantInput[] = [];
      for (let i = 0; i < localPlayerCount; i++) {
        inputs.push({
          id: `p${i + 1}`,
          hold: this.isPlayerActive(i),
        });
      }
      return inputs;
    }

    const soloHold =
      this.pointerDown ||
      this.pressedCodes.has('Space') ||
      this.pressedCodes.has('ArrowUp') ||
      this.pressedCodes.has('KeyW');

    return [{ id: 'p1', hold: soloHold }];
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (
      this.gameplayActive &&
      (e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowRight' ||
        e.code === 'Enter')
    ) {
      e.preventDefault();
    }

    if (!e.repeat && this.emoteHandler) {
      const idx = EMOTES.findIndex((em) => em.code === e.code || em.numpadCode === e.code);
      if (idx !== -1) {
        this.emoteHandler(idx);
      }
    }

    this.pressedCodes.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.pressedCodes.delete(e.code);
  };

  private onPointerDown = (e: PointerEvent): void => {
    if (!this.gameplayActive) return;
    if (e.button === 0 || e.pointerType !== 'mouse') {
      this.pointerDown = true;
    }
  };

  private onWindowPointerDown = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && (e.button === 0 || e.button === 2)) {
      this.pressedMouseButtons.add(e.button);
      this.mouseClickDown = this.pressedMouseButtons.size > 0;
    }
  };

  private onPointerUp = (e: PointerEvent): void => {
    this.pointerDown = false;
    if (e.pointerType === 'mouse') {
      this.pressedMouseButtons.delete(e.button);
      if (e.buttons === 0) {
        this.pressedMouseButtons.clear();
      }
      this.mouseClickDown = this.pressedMouseButtons.size > 0;
    }
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.gameplayActive) {
      e.preventDefault();
    }
  };

  private onBlur = (): void => {
    this.pressedCodes.clear();
    this.pressedMouseButtons.clear();
    this.touchPlayerPointers.clear();
    this.pointerDown = false;
    this.mouseClickDown = false;
  };

  public dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.canvasTarget.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerdown', this.onWindowPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('contextmenu', this.onContextMenu);
  }
}
