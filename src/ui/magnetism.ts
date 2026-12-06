/**
 * Tactile magnetic micro-interactions & cursor spotlight glare
 * adapted from the Portfolio interaction system:
 * - Single delegated pointermove listener coalesced via requestAnimationFrame
 * - Batched DOM reads before batched GPU writes (zero layout thrashing)
 * - Cached bounding rects with scroll/wheel/resize invalidation guard
 * - Graceful opt-out on touch/coarse pointers, prefers-reduced-motion,
 *   active pointer drags (e.buttons !== 0), disabled controls, and expanded drawers.
 */
export function initMagnetism(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointerQuery = window.matchMedia('(pointer: fine)');

  let activeMagnet: HTMLElement | null = null;
  let activeMagnetRect: DOMRect | null = null;
  let pendingMagnet: HTMLElement | null = null;

  let activeGlare: HTMLElement | null = null;
  let activeGlareRect: DOMRect | null = null;
  let pendingGlare: HTMLElement | null = null;

  let pointerRaf: number | null = null;
  let lastX = 0;
  let lastY = 0;
  let scrollGuardUntil = 0;

  const isDisabledTarget = (el: HTMLElement): boolean => {
    if (el.getAttribute('aria-expanded') === 'true') return true;
    if ('disabled' in el && Boolean((el as HTMLButtonElement).disabled)) return true;
    return false;
  };

  const resetMagnet = (el: HTMLElement | null): void => {
    if (!el) return;
    el.classList.remove('is-magnet-active');
    el.style.setProperty('--mag-x', '0px');
    el.style.setProperty('--mag-y', '0px');
  };

  const resetGlare = (el: HTMLElement | null): void => {
    if (!el) return;
    el.classList.remove('is-glare-active');
  };

  const clearActive = (): void => {
    if (pointerRaf !== null) {
      window.cancelAnimationFrame(pointerRaf);
      pointerRaf = null;
    }
    if (activeMagnet) {
      resetMagnet(activeMagnet);
      activeMagnet = null;
      activeMagnetRect = null;
    }
    if (activeGlare) {
      resetGlare(activeGlare);
      activeGlare = null;
      activeGlareRect = null;
    }
    pendingMagnet = null;
    pendingGlare = null;
  };

  const onScrollActivity = (): void => {
    scrollGuardUntil = performance.now() + 140;
    activeMagnetRect = null;
    activeGlareRect = null;
    if (activeMagnet) {
      resetMagnet(activeMagnet);
      activeMagnet = null;
    }
    if (activeGlare) {
      resetGlare(activeGlare);
      activeGlare = null;
    }
  };

  const flushPointerFrame = (): void => {
    pointerRaf = null;
    if (reducedMotionQuery.matches || !finePointerQuery.matches) {
      clearActive();
      return;
    }

    const guardActive = performance.now() < scrollGuardUntil;

    // 1. Batch READS first (only when target changed or rect invalidated)
    const nextMagnet = !guardActive ? pendingMagnet : null;
    if (nextMagnet !== activeMagnet) {
      resetMagnet(activeMagnet);
      activeMagnet = nextMagnet;
      activeMagnetRect =
        activeMagnet && activeMagnet.isConnected ? activeMagnet.getBoundingClientRect() : null;
    } else if (activeMagnet && !activeMagnetRect && !guardActive) {
      activeMagnetRect = activeMagnet.isConnected ? activeMagnet.getBoundingClientRect() : null;
    }

    const nextGlare = !guardActive ? pendingGlare : null;
    if (nextGlare !== activeGlare) {
      resetGlare(activeGlare);
      activeGlare = nextGlare;
      activeGlareRect =
        activeGlare && activeGlare.isConnected ? activeGlare.getBoundingClientRect() : null;
    } else if (activeGlare && !activeGlareRect && !guardActive) {
      activeGlareRect = activeGlare.isConnected ? activeGlare.getBoundingClientRect() : null;
    }

    // 2. Batch WRITES second (pure GPU CSS custom properties, zero layout reads)
    if (activeMagnet && activeMagnetRect && activeMagnetRect.width && activeMagnetRect.height) {
      if (isDisabledTarget(activeMagnet)) {
        resetMagnet(activeMagnet);
      } else {
        const rawStrength = Number(activeMagnet.getAttribute('data-magnetic') || '4.5');
        const strength = Math.min(Number.isFinite(rawStrength) ? rawStrength : 4.5, 7);
        const relX = Math.max(
          -1,
          Math.min(1, (lastX - (activeMagnetRect.left + activeMagnetRect.width / 2)) / (activeMagnetRect.width / 2))
        );
        const relY = Math.max(
          -1,
          Math.min(1, (lastY - (activeMagnetRect.top + activeMagnetRect.height / 2)) / (activeMagnetRect.height / 2))
        );
        activeMagnet.classList.add('is-magnet-active');
        activeMagnet.style.setProperty('--mag-x', `${(relX * strength).toFixed(2)}px`);
        activeMagnet.style.setProperty('--mag-y', `${(relY * strength * 0.72).toFixed(2)}px`);
      }
    }

    if (activeGlare && activeGlareRect && activeGlareRect.width && activeGlareRect.height) {
      const localX = Math.max(0, Math.min(activeGlareRect.width, lastX - activeGlareRect.left));
      const localY = Math.max(0, Math.min(activeGlareRect.height, lastY - activeGlareRect.top));
      activeGlare.classList.add('is-glare-active');
      activeGlare.style.setProperty('--glare-x', `${localX.toFixed(1)}px`);
      activeGlare.style.setProperty('--glare-y', `${localY.toFixed(1)}px`);
    }
  };

  const onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' || reducedMotionQuery.matches || !finePointerQuery.matches) {
      return;
    }
    // Never pull elements while user is actively dragging (e.g. 3D character rotation or volume slider)
    if (e.buttons !== 0) {
      if (activeMagnet) {
        resetMagnet(activeMagnet);
        activeMagnet = null;
        activeMagnetRect = null;
      }
      pendingMagnet = null;
      return;
    }

    lastX = e.clientX;
    lastY = e.clientY;

    const target = e.target instanceof Element ? e.target : null;
    if (target) {
      const mag = target.closest<HTMLElement>('[data-magnetic]');
      pendingMagnet = mag && !isDisabledTarget(mag) ? mag : null;
      pendingGlare = target.closest<HTMLElement>('[data-glare-card]');
    } else {
      pendingMagnet = null;
      pendingGlare = null;
    }

    if (pointerRaf === null) {
      pointerRaf = window.requestAnimationFrame(flushPointerFrame);
    }
  };

  const onResize = (): void => {
    activeMagnetRect = null;
    activeGlareRect = null;
  };

  document.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('pointerleave', clearActive);
  window.addEventListener('blur', clearActive);
  window.addEventListener('wheel', onScrollActivity, { passive: true });
  document.addEventListener('scroll', onScrollActivity, { passive: true, capture: true });
  window.addEventListener('resize', onResize, { passive: true });

  return () => {
    clearActive();
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerleave', clearActive);
    window.removeEventListener('blur', clearActive);
    window.removeEventListener('wheel', onScrollActivity);
    document.removeEventListener('scroll', onScrollActivity, true);
    window.removeEventListener('resize', onResize);
  };
}
