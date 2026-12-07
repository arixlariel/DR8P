import './style.css';
import { SoundEngine } from './audio/SoundEngine';
import { getMapNumber } from './core/constants';
import { GameSimulation } from './core/simulation';
import { InputManager } from './input/InputManager';
import { CameraRig } from './render/CameraRig';
import { ObstacleVisuals } from './render/ObstacleVisuals';
import { ParticleSystem } from './render/ParticleSystem';
import { RunnerVisuals } from './render/RunnerVisuals';
import { SceneManager } from './render/SceneManager';
import { TrackMesh } from './render/TrackMesh';
import { UIManager } from './ui/UIManager';

const FIXED_DT = 1 / 120;

const host = document.getElementById('game-canvas-host')!;
const sim = new GameSimulation(true);

const sceneManager = new SceneManager(host);
const trackMesh = new TrackMesh();
const runnerVisuals = new RunnerVisuals();
const obstacleVisuals = new ObstacleVisuals();
const particles = new ParticleSystem();
const cameraRig = new CameraRig();

sceneManager.scene.add(trackMesh.group);
sceneManager.scene.add(runnerVisuals.group);
sceneManager.scene.add(obstacleVisuals.group);
sceneManager.scene.add(particles.group);

const sound = new SoundEngine();
const input = new InputManager(host);

let lastPaletteIndex = -1;
let lastObstacleRoundKey = '';

const ui = new UIManager(
  {
    onStartGame: (mode, localCount, localFillBots, startMapNumber) => {
      sound.unlock();
      sim.startGame(mode, { localPlayerCount: localCount, localFillBots, startMapNumber });
      input.setGameplayActive(true);
    },
    onContinueEndless: () => {
      sound.unlock();
      sim.continueEndless();
      input.setGameplayActive(true);
    },
    onBackToMenu: () => {
      sim.startMenuDemo();
      input.setGameplayActive(false);
    },
    onToggleMute: () => {
      sound.unlock();
      const muted = sound.toggleMute();
      return { muted, volume: sound.getVolume() };
    },
    onChangeVolume: (vol01) => {
      sound.unlock();
      sound.setVolume(vol01);
    },
    onChangeCustomization: (custom) => {
      sim.setP1Customization(custom);
    },
    onSendEmote: (emoteIndex) => {
      if (sim.phase === 'menu') return;
      sound.unlock();
      if (sim.sendEmote('p1', emoteIndex)) {
        sound.playEmotePop(true);
        const p1 = sim.runners.find((r) => r.id === 'p1');
        if (p1) {
          ui.handleEvents([
            {
              type: 'emote',
              runnerId: p1.id,
              senderName: p1.name,
              emoji: p1.activeEmote ?? '🔥',
              color: p1.color,
              isHuman: true,
            },
          ]);
        }
      }
    },
    onSpamVictoryFire: () => {
      sound.unlock();
      sound.playEmotePop(true);
      const runner =
        sim.runners.find((r) => !r.isBot && r.name === sim.winnerName) ??
        sim.runners.find((r) => !r.isBot && r.status !== 'eliminated') ??
        sim.runners.find((r) => !r.isBot);
      if (runner) {
        runner.activeEmote = '🔥';
        runner.activeEmoteTimer = 1.55;
      }
      ui.handleEvents([
        {
          type: 'emote',
          runnerId: runner?.id ?? 'p1',
          senderName: sim.winnerName ?? runner?.name ?? 'P1',
          emoji: '🔥',
          color: sim.winnerColor ?? runner?.color ?? 0xff4d6d,
          isHuman: true,
        },
      ]);
    },
  },
  input,
  sound.getVolume(),
  sound.isMuted(),
  sim.p1Customization
);

input.setOnEmote((emoteIndex) => {
  if (sim.phase === 'menu') return;
  sound.unlock();
  ui.pulseEmoteButton(emoteIndex);
  if (sim.sendEmote('p1', emoteIndex)) {
    sound.playEmotePop(true);
    const p1 = sim.runners.find((r) => r.id === 'p1');
    if (p1) {
      ui.handleEvents([
        {
          type: 'emote',
          runnerId: p1.id,
          senderName: p1.name,
          emoji: p1.activeEmote ?? '🔥',
          color: p1.color,
          isHuman: true,
        },
      ]);
    }
  }
});

window.addEventListener('resize', () => {
  sceneManager.resize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
let accumulator = 0;
let totalElapsed = 0;

function animate(now: number): void {
  requestAnimationFrame(animate);

  const frameDt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  totalElapsed += frameDt;
  accumulator += frameDt;

  while (accumulator >= FIXED_DT) {
    const activeInputs =
      sim.phase === 'drop_in' || sim.phase === 'racing'
        ? input.getInputs(sim.mode, sim.localPlayerCount)
        : [];
    const mapNumber = getMapNumber(sim.round);
    const events = sim.step(FIXED_DT, activeInputs);

    if (events.length > 0) {
      particles.emitFromEvents(events, mapNumber);
      sound.handleEvents(events);
      ui.handleEvents(events);
      for (const ev of events) {
        if (ev.type === 'grab' && ev.isHuman) {
          cameraRig.triggerShake(0.22);
        } else if (ev.type === 'eliminated' && ev.isHuman) {
          cameraRig.triggerShake(0.65);
        } else if (ev.type === 'launch' && ev.isHuman && sim.mode !== 'local') {
          ui.showCallout('¡PARÁBOLA!', 750);
        }
      }
    }

    accumulator -= FIXED_DT;
  }

  if (sim.paletteIndex !== lastPaletteIndex) {
    lastPaletteIndex = sim.paletteIndex;
    sceneManager.setPalette(sim.paletteIndex);
    trackMesh.setPalette(sim.paletteIndex);
  }

  const mapNumber = getMapNumber(sim.round);
  trackMesh.setMapNumber(mapNumber);

  const obsKey = `${sim.phase === 'menu' ? 'menu' : 'game'}_${sim.round}_${sim.obstacles.length}`;
  if (obsKey !== lastObstacleRoundKey) {
    lastObstacleRoundKey = obsKey;
    obstacleVisuals.rebuild(sim.obstacles, sim.targetWallHeight, obsKey, mapNumber, sim.paletteIndex);
  }

  input.setGameplayActive(sim.phase === 'drop_in' || sim.phase === 'racing');
  sceneManager.update(frameDt, totalElapsed);
  trackMesh.update(frameDt, sim.wallHeight, totalElapsed);
  obstacleVisuals.update(sim.simTime);
  runnerVisuals.sync(sim.runners, totalElapsed, mapNumber, sim.p1Customization);
  particles.update(frameDt);

  const pelotonS = sim.getPelotonCenterS();
  cameraRig.update(
    sceneManager.camera,
    sim.phase,
    pelotonS,
    sim.wallHeight,
    sim.speed,
    frameDt,
    totalElapsed,
    sim.phaseTimer,
    mapNumber,
    trackMesh.getBodyMesh()
  );

  sound.updateArcadePulse(frameDt, sim.phase === 'racing', sim.round);
  ui.update(sim.getSnapshot());
  ui.updatePreview(totalElapsed, frameDt);
  sceneManager.render();
}

requestAnimationFrame(animate);
