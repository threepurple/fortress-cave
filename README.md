# Fortress Cave (branch work-in-progress)

The static game and campaign remain on `index.html`; GitHub Pages still cannot run a game server. This branch adds a separate Node.js WebSocket match server under `server/` and a client adapter for the existing arena prototype. It does **not** claim the arena is the intended first-person raycasting/FPS: its current canvas is a 2D overhead prototype, and the FPS conversion, raycast rendering and final map collision are still unfinished. The campaign/menu code is retained.

## Run the dedicated server locally

Requirements: Node.js 20+ (the service is a persistent Node process), then:

```sh
npm install
npm test
npm start
```

The process listens on `0.0.0.0:$PORT` (default 3000), offers `GET /healthz` and WebSocket `/ws`. It serves four isolated logical rooms, 10 human connections each; no browser hosts a match. The JSON configs in `servers/server-01.json`…`server-04.json` define room names and capacities. All four use one process/endpoint.

For a local game client, run any static HTTP server from this repository and open the game with `?ws=ws://localhost:3000/ws`, for example `http://localhost:8080/?ws=ws://localhost:3000/ws`. For a public static site, configure the same `wss://.../ws` endpoint in each room JSON `wsEndpoint`, or pass it in `?ws=`. Do not point the public game at `ws://`; browsers require `wss://` from an HTTPS page.

## Deploy

`Dockerfile` builds a container suitable for a provider that runs persistent Node/Docker web services and permits WebSocket upgrades. Deploying is not done by this repository. Create/authorize an account and select a hosting plan yourself; some providers/tiers sleep, restart or charge for continuous service. After deployment, verify `/healthz`, copy the assigned secure WebSocket URL into the four `wsEndpoint` fields (or set a static-site `?ws=` URL), and test from a second device/browser. GitHub Pages alone cannot host this backend. Don't publish until the host exists and real remote-network tests pass.

## Protocol and state

`server/game.js` owns admission, balanced human/alien teams, movement bounds, firing/projectile hits, eliminations, respawn, score, two vulnerable cores per team, optional briefcase, and a 180-second match timer. The winner is decided by more eliminations at timer expiry, or immediately when both enemy cores fall. The browser sends bounded button/angle/weapon intent only; it cannot submit player positions or scores. The server broadcasts snapshots. There is no AI or local fake opponent.

This is an early prototype, not production-ready anti-cheat or a competitive server: it has no accounts, player authentication, persistence, moderation, rate limiting beyond basic input cadence/payload limits, reconnection, secure abuse controls, or engineered protection against denial-of-service. Map obstacle collision, lag compensation and tests from external networks remain to be completed. The existing arena render is still overhead/2D and is not the requested FPS experience.
