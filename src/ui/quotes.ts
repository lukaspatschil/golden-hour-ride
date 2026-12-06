// Something to read while the course is built: ten lines about riding (upstream 401c35b), a different one each visit.

export const QUOTES: readonly (readonly [text: string, by: string])[] = [
  ["Don't buy upgrades, ride up grades.", 'Eddy Merckx'],
  ['Ride as much or as little, or as long or as short as you feel. But ride.', 'Eddy Merckx'],
  ['It never gets easier, you just go faster.', 'Greg LeMond'],
  ['Ride your bike, ride your bike, ride your bike.', 'Fausto Coppi'],
  ['Shut up, legs!', 'Jens Voigt'],
  ["To me, it doesn't matter whether it's raining or the sun is shining or whatever: as long as I'm riding a bike I know I'm the luckiest guy in the world.", 'Mark Cavendish'],
  ['Life is like riding a bicycle. To keep your balance you must keep moving.', 'Albert Einstein, in a letter to his son, 1930'],
  ['Get a bicycle. You will not regret it, if you live.', 'Mark Twain, Taming the Bicycle'],
  ['It is by riding a bicycle that you learn the contours of a country best, since you have to sweat up the hills and coast down them.', 'Ernest Hemingway'],
  ['Let me tell you what I think of bicycling. I think it has done more to emancipate women than anything else in the world.', 'Susan B. Anthony, 1896'],
];

/** ?quote=N (1..10) picks one; otherwise a random one that is not last visit's. Returns 1..10. */
export function pickQuote(param: string | null, last: number, rnd: () => number = Math.random): number {
  const i = Number(param);
  if (Number.isInteger(i) && i >= 1 && i <= QUOTES.length) return i;
  let n: number;
  do n = 1 + Math.floor(rnd() * QUOTES.length); while (n === last);
  return n;
}

/** How long to hold a line so it can be read: about four seconds for a short one, eight for the longest. */
export const holdMs = (text: string): number => 2600 + text.split(' ').length * 190;
