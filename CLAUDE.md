# App Gym (PWA para iPhone)

App de entrenamiento del usuario. Solo HTML, CSS y JavaScript (módulos ES), sin frameworks ni backend.
Se publica en GitHub Pages: https://jgomezrocaj-alt.github.io/gym/ (repo `jgomezrocaj-alt/gym`, rama `main`).
La dirección no debe cambiar nunca: los datos del usuario (IndexedDB) van ligados a ella.

## Archivos
- `js/routine.js`: rutina fija (ejercicios, técnica, días, series, descansos). La rutina la decidió el usuario; no cambiar ejercicios sin que lo pida.
- `js/app.js`: pantallas y lógica. `js/db.js`: IndexedDB.
- `sw.js`: service worker (caché offline + actualización). Lista `ASSETS`: añadir cualquier archivo nuevo.
- `icons/`, `splash/`: imágenes PWA.

## Animaciones 3D (`js/viewer3d.js`)
Cada animación sigue los puntos de técnica de `routine.js`. Tras tocarlas:
- `node tools/check-anims.mjs` comprueba ángulos de codo, codos fijos, recorridos, escápulas, etc. Debe dar todo OK.
- `tools/anim-sheet.html?n=nombre1,nombre2` muestra las posiciones de estiramiento y contracción (servidor: `python tools/devserver.py`).

## Publicar un cambio (siempre)
1. `node tools/bump-version.mjs` (sube la versión en `sw.js` y `js/app.js` a la vez; sin esto el iPhone no se actualiza).
2. Si hay archivos nuevos, añadirlos a `ASSETS` en `sw.js`.
3. `git add -A && git commit -m "..." && git push`. GitHub Pages publica en 1–2 min.
4. Al abrir la app en el iPhone, se actualiza sola.

## Avisos de descanso (push)
- Servidor: `worker/` (Cloudflare Worker `gym-push` + Durable Object con alarma), en https://gym-push.gymavisos.workers.dev
- Desplegar: `cd worker; npx wrangler deploy`. La clave privada VAPID está en `worker/.secrets/` (fuera de git) y como secreto `VAPID_PRIVATE_JWK` en Cloudflare.
- La app (`js/push.js`, `js/config.js`) pide «avísame a esta hora»; el servidor manda un push vacío y `sw.js` muestra la notificación con el siguiente ejercicio guardado en la caché `state-rest`.

## Preguntas a Claude
El botón «Preguntar» copia un mensaje con todo el contexto del ejercicio y abre el chat guardado en Ajustes
(o `https://claude.ai/new?q=...` si no hay chat guardado).
