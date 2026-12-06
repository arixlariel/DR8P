# EIGHT DROP

Videojuego web arcade 3D frenético en el que los participantes caen desde el cielo sobre la pared exterior de un circuito horizontal en forma de **8**, avanzan automáticamente en pelotón y compiten ronda tras ronda mientras la pared se hace cada vez más baja y rápida.

## Modos de juego

- **Torneo vs Bots (1P):** Compite contra 19 bots IA (20 participantes) con eliminación progresiva. Si ganas, puedes continuar en modo infinito.
- **Multijugador Local (2–6 Jugadores):** De 2 a 6 jugadores en el mismo teclado compartiendo una única cámara cinemática (con opción de rellenar con bots).
- **Supervivencia Solo (1P):** Aguanta tantas rondas como puedas y bate tu récord guardado en `localStorage`.

## Controles

- **1 Jugador:** Mantén `Espacio`, `W`, `↑`, Click izquierdo o toque táctil para subir por la pared; suelta para caer por gravedad.
- **Multijugador Local (2–6P):**
  - J1: `Q`
  - J2: `C`
  - J3: `B`
  - J4: `M`
  - J5: `P`
  - J6: `Enter`
- **Borde superior (Parábola):** Si superas la altura de la pared, sales lanzado en un arco parabólico aéreo sin agarre hasta volver a caer sobre el muro.
- **Borde inferior:** Caer por debajo del borde inferior elimina al participante en el vacío.

## Arquitectura

- `src/core/` — Simulación determinista y desacoplada del DOM/Three.js (`track.ts`, `physics.ts`, `obstacles.ts`, `bots.ts`, `simulation.ts`). Lista para conectar entradas remotas vía `ParticipantInput` si se añade multijugador online en el futuro.
- `src/render/` — Escena 3D Toy-Arcade con Three.js (`SceneManager`, `TrackMesh`, `RunnerVisuals`, `ObstacleVisuals`, `ParticleSystem`, `CameraRig`).
- `src/audio/` — Motor de audio procedural con Web Audio API.
- `src/input/` & `src/ui/` — Gestión de teclado/puntero y HUD/menús accesibles.

## Desarrollo

```bash
npm install
npm run dev
```

## Tests y build

```bash
npm test
npm run build
```
