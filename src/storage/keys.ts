/** Every key this app keeps in localStorage. They never change: browsers hold data under them. */
export const KEYS = {
  log: 'golden-hour-ride-log',            // ride log, until M7
  hills: 'golden-hour-ride-hills',        // how much of the gradient the trainer feels, 0–100
  trainer: 'golden-hour-ride-trainer',    // the last trainer: { id, name }
  welcomed: 'golden-hour-ride-welcomed',  // the first visit has opened Devices
  hr: 'golden-hour-ride-hr',              // the last heart-rate strap: { id, name } (from M6a)
  auth: 'golden-hour-ride-auth',          // the Supabase session (from M7)
  quote: 'golden-hour-ride-quote',        // the loading screen's last quote, 1–10, so the next visit shows another
  lapTarget: 'golden-hour-ride-laptarget', // off, easy, steady, strong or best
  stream: 'golden-hour-ride-stream',      // the streaming view: { on, name }
  sound: 'golden-hour-ride-sound',
  downhill: 'golden-hour-ride-downhill',  // the downhill challenge's best times: { down, climb, total, clean, rides } (upstream's key)        // world sounds and music: { world, music, wv, mv } (upstream's key)
} as const;

/** Kept in sessionStorage, so for the life of the tab: a device to rejoin after the page changes (trainer, strap: the
 *  time it was connected as the page went), and the phone's pairing (read by public/remote-laptop.js, same string). */
export const SESSION_KEYS = { rejoin: 'golden-hour-ride-rejoin', rejoinHr: 'golden-hour-ride-rejoin-hr', remote: 'golden-hour-ride-remote' } as const;

/** The fastest ride per course, until M7. */
export const ghostKey = (course: string): string => 'golden-hour-ride-ghost-' + course;
/** The best lap per course, with its time at every 25 m. Stays in this browser (not on the server), like the ghost did. */
export const lapKey = (course: string): string => 'golden-hour-ride-lap-' + course;
/** How far along a journey you are (plan 27): { s, rides, done, began, ends }. Stays in this browser, like the best lap. */
export const journeyKey = (id: string): string => 'golden-hour-ride-journey-' + id;
