# Phone gear shifter

Lets a rider use their phone as a gear shifter while the ride runs on a laptop.

- `public/remote.html` is the phone page, opened from the QR code.
- `public/remote-laptop.js` is loaded by the ride's `index.html`. It shows the pairing code and acts on taps.
- `server/index.ts` is a small relay on Spacefast's Zero runtime. The phone posts taps under a one-off pairing code; the laptop asks for new ones. Taps are kept for a minute.

It needs that relay, so it only works on a host that runs it. `deploy.sh` adds `server/`, `sf.jsonc` and `package.json` to the Vite build. Without the relay, as with `npm run dev`, the shifter shows but does nothing.
