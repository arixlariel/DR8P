# DR8P

Videojuego web arcade 3D frenético en el que los participantes caen desde el cielo sobre la pared exterior de un circuito horizontal en forma de **8**, avanzan automáticamente en pelotón y compiten ronda tras ronda mientras la pared se hace cada vez más baja y rápida.

## Modos de juego

- **Torneo vs Bots (1P):** Compite contra 19 bots IA adaptativos que surfean la inercia de la pared, usan parábolas y reaccionan con emojis en vivo. Al ganar puedes continuar en modo infinito.
- **Multijugador Local (2–6 Jugadores):** De 2 a 6 jugadores en el mismo teclado compartiendo una única cámara cinemática (con opción de bots). El indicador global **Mejor Ronda** registra la mejor ronda alcanzada por **J1** entre todos los modos.

## Controles

- **1 Jugador:** Mantén `Espacio`, `W`, `↑`, Click izquierdo o toque táctil para subir por la pared; suelta para caer por gravedad.
- **Multijugador Local (2–6P):** `Q` (J1) · `C` (J2) · `B` (J3) · `M` (J4) · `P` (J5) · `Enter` (J6)
- **Reacciones rápidas:** Pulsa las teclas numéricas `1`–`6` (o haz clic en la barra inferior) para lanzar emojis en pantalla (`🔥 😂 😱 👑 💀 🚀`).
- **Audio:** Botón de silencio + slider de volumen persistente en `localStorage`.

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
