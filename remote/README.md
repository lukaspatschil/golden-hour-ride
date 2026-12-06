# Phone gear shifter

Lets a rider use their phone as a gear shifter while the ride runs on a laptop.

- `public/remote.html` is the phone page, opened from the QR code.
- `public/remote-laptop.js` is loaded by the ride's `index.html`. It shows the pairing code and acts on taps.
- `server/index.ts` is a small relay in plain Node (24+, no dependencies). The phone posts taps under a one-off pairing
  code; the laptop asks for new ones. Taps are kept for a minute, in memory only. Endpoints: `POST /api/remote/tap`,
  `GET /api/remote/poll?code=&after=`, `POST|GET /api/remote/state`.

In development run `npm run remote` (port 8790) next to `npm run dev`; Vite passes `/api/remote` on to it.
In production it runs as the `relay` container behind Caddy (`deploy/`).
