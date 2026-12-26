# Phone gear shifter

Lets a rider use their phone as a gear shifter while the ride runs on a laptop.

- `public/remote.html` is the phone page, opened from the QR code.
- On the downhill challenge the phone shows **Steer by tilting the phone**: hold it like handlebars and tilt it, a thumb on the
  screen brakes. It sends `steer:<-100..100>:<0|1>` about eight times a second; the relay keeps only the newest of these per
  code, and the ride lets go of the steering and the brake if it hears nothing for a second and a half.
- `public/remote-laptop.js` is loaded by the ride's `index.html`. It shows the pairing code and acts on taps.
- Pair once: both sides remember the pairing code (laptop and phone `localStorage`), so next time the rider opens the
  remote on the phone (bookmark or home screen) and it connects by itself. A duplicated tab or second window makes its
  own code for that tab only. Anyone holding the code can send taps while the ride listens: "Pair a different phone"
  makes a fresh code and forgets the old one.
- `server/index.ts` is a small relay in plain Node (24+, no dependencies). The phone posts taps under a pairing
  code; the laptop asks for new ones. Taps are kept for a minute, in memory only. Endpoints: `POST /api/remote/tap`,
  `GET /api/remote/poll?code=&after=`, `POST|GET /api/remote/state`.

In development run `npm run remote` (port 8790) next to `npm run dev`; Vite passes `/api/remote` on to it.
In production it runs as the `relay` container behind Caddy (`deploy/`).
