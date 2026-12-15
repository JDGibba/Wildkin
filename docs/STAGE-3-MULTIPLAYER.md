# Wildkin Stage 3 — isolated multiplayer foundations

## Run locally (no hosting)

Install/use Node.js 24 (the server depends on its built-in SQLite module). From the Wildkin repository's **social-sandbox-design** branch:

```sh
node server/local-server.js
```

Open `http://127.0.0.1:8080/multiplayer/` in two separate browser profiles or a normal and private window. Create two **test-only** local accounts with different usernames and new passwords (12–128 characters). Open the root URL for the original solo game; its profile also links to the lab. The server binds **only to loopback**, so another physical device cannot connect. A public GitHub Pages site cannot run this server. No cloud services, paid packages, deployment workflow, real-money credits or external database are included.

The default database is `data/wildkin-local.sqlite` (ignored in Git). To isolate tests:

```sh
WILDKIN_DB=/path/to/new-test.sqlite WILDKIN_PORT=8090 node server/local-server.js
```

Stop the server before copying the database for a manual backup, or use SQLite's supported consistent backup mechanism. Never copy only a live database file while WAL writes are active. Do not point the lab at an existing unrelated database. Unsupported database versions are refused.

## What is implemented

- Separate identity realm: case-insensitive unique usernames, salted scrypt password hashes, random opaque session tokens stored as hashes, HttpOnly SameSite=Strict session cookie, server expiry, login replacement and logout. Passwords/tokens never returned in JSON or stored in browser localStorage. Local HTTP means Secure/TLS cookies and public-grade account recovery/verification are intentionally deferred.
- SQLite persistent player records, positions, profile settings, session state, inventory, limited issuance, provenance, currency ledger, purchase receipts, daily gifts, trades, chat, blocks and reports. No runtime database or credentials committed. New players receive 120 server-earned credits and an account-bound Resident Permit.
- Existing solo save is a separate browser record. The multiplayer interface does not read/write the `wildkin` localStorage key. Do not migrate client-editable credits, rarity serials, eggs or property into the shared world: a real migration requires a verified server-side issuance policy. Original solo creature, furniture, economy and saved data remain playable.
- Shared plaza reuses original artwork; server validates one cardinal adjacent walkable tile per step and rate limits movement. Real signed-in accounts appear via short-interval HTTP polling; presence expires after 15 seconds without authenticated activity. This is not WebSocket realtime or a public multiplayer deployment.
- Chat messages attributed by the session, plain text only, length/rate limits, private inventory by default with explicit trade visibility, optional public showcase, block/unblock and a persistent local report queue. Blocking hides both residents from each other's world/chat and prevents trade. Reports are recorded, not reviewed by an operator yet. No direct messages, friend list, group rooms, or remote moderation backend.
- Shared database catalogue based on Stage 2 shop collectibles: open-edition copper lantern and verdigris vase, rare sable figurine (25), epic astral orrery (5), unique nocturne relic (1). Caps are **global only to one running database**, not to any public service. All serials and prices issued server-side. Purchases have idempotency keys; a repeated identical key returns the original receipt. Daily gift uses server UTC time.
- Direct exchange: proposer selects give/take item IDs and whole earned credits, the invited recipient reviews the exact immutable offer, then the proposer independently confirms its digest. Both sides must provide something; currency can move only one direction. The server validates authenticated participants, current ownership, versions, balance versions, available funds, bound items, block relationships, 15-minute expiry, and exact digest. Any relevant balance or item version change invalidates the offer. Cancellation requires a participant and does not move anything. Showcase clears when its item moves away.
- Final settlement and ledger updates occur in a single SQLite `BEGIN IMMEDIATE` transaction; unique serial constraints and conditional updates prevent duplicate minting/double settlement. The HTTP API refuses unknown body fields, invalid JSON and cross-origin requests. Only explicit static file paths are served; database/source/secrets are not web-accessible through this server. Rate limits, body limits and loopback Host validation are safeguards for this local lab, not an internet-service security review.

## Testing

```sh
node --test tests/economy.cjs tests/multiplayer.cjs
# With Playwright and Chromium already available:
node tests/multiplayer-browser.cjs
```

The browser regression workflow uses free public-repository runners. Its multiplayer tests boot an ephemeral loopback server and disposable SQLite database; they open two independent browser contexts and test actual UI interactions. The existing solo regression remains separate. No deploy or externally reachable server is created. The test suite exercises concurrent purchase caps, retries, concurrent trade confirms, stale balances/item versions, rejection/rollback, private inventories, session invalidation, report/block behavior and persistence across a server restart.

## Before any real release

Stage 3 is a testable foundation, **not production-ready security**. Deployment requires explicit approval and a security review, TLS, secure production cookie settings, credential recovery/verification, anti-abuse/account creation controls, robust rate limiting, durable backups and restore testing, migration policies, privacy/legal review, moderation and age-appropriate controls. Chat reporting needs staffed handling. Polling and the single-host synchronous SQLite model are deliberately simple and not scale-tested. Browser identity is not a validated real-world identity. No real payment, purchasable credit, wagering, or cash-out is implemented. Evaluate hosting and costs before any public alpha. Preserve main, artwork-0.6, EDGE and Junction.
