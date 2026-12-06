/* Voice: change the weather, gears and hills, skip, stop or hide by speaking. Voice is a row in Devices: a line of
   status and a switch. Whatever it acts on also flashes up as a toast. */
import { $ } from '../ui/dom';
import { st } from '../state';
import { toast } from '../ui/toast';
import { report } from '../diag/ring';
import { skip, setClean, setTarget } from '../ui/menu';
import { stopRide, resumeRide, restartRide } from '../ui/done';
import { setGhost, hasGhost } from '../ui/ghost';
import { GEARS, gear, setGear, hills, setHills, bike } from '../devices/trainer';
import { MUSIC_OFF, MUSIC_ON, GEAR_SAID, UP, DOWN, gearNumber, waitForMore } from './words';
import { setSound } from '../audio/world';

interface Recognition {
  continuous: boolean; interimResults: boolean; lang: string;
  start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}
type RecognitionClass = new () => Recognition;
declare global { interface Window { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass } }

/** [what to listen for, what to say back, what to do]: the first match in what was heard wins. */
type Word = [RegExp, string | (() => string), (m: RegExpMatchArray | null) => void];

export function initVoice(setWeather: (name: string) => void, xmas: boolean): void {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, btn = $('voice');
  const gearSaid = (m: RegExpMatchArray | null) => { const n = gearNumber(m, GEARS); if (bike.point && n) setGear(n); };
  // with no trainer taking the gradient there are no gears or hills to change, so up and down, harder and easier move your power instead
  const shift = (d: number) => { if (bike.point) setGear(gear() + d); else setTarget(st.target + d * 20); };
  const power = () => 'Power ' + Math.round(st.target) + ' W';
  const shifted = () => bike.point ? 'Gear ' + gear() : power();
  const effort = (d: number) => { if (bike.point) setHills(hills() * 100 + d * 20); else setTarget(st.target + d * 20); };
  const NOW = () => document.querySelector('#wx .on')?.textContent || '';   // the weather actually showing, in case this season has no such weather
  const hval = () => hills() ? 'Hills ' + Math.round(hills() * 100) + ' %' : 'Hills off';
  const WORDS: Word[] = [
    [MUSIC_OFF, () => setSound('music', false), () => {}],   // first: "less music" and "music down" are not power or gears
    [MUSIC_ON, () => setSound('music', true), () => {}],
    [GEAR_SAID, () => bike.point ? 'Gear ' + gear() : 'Gears need a smart trainer', gearSaid],
    [DOWN, shifted, () => shift(-1)],
    [UP, shifted, () => shift(1)],
    [/\b(easier|easy|lighter|less|ease)\b/, () => bike.point ? hval() : power(), () => effort(-1)],
    [/\b(harder|hard|heavier|more|tougher)\b/, () => bike.point ? hval() : power(), () => effort(1)],
    [/\b(flat|no hills|hills off)\b/, hval, () => setHills(0)],
    [/\b(full|real hills|all of it)\b/, hval, () => setHills(100)],
    ...(xmas ? [[/\b(snow|snowing|snowy|christmas)\b/, NOW, () => setWeather('snow')] as Word] : []),
    [/\b(rain|raining|rainy|storm|wet)\b/, NOW, () => setWeather('rain')],
    [/\b(mist|misty|fog|foggy)\b/, NOW, () => setWeather('mist')],
    [/\b(overcast|cloud|clouds|cloudy|grey|gray)\b/, NOW, () => setWeather('overcast')],
    [/\b(golden|sun|sunny|sunshine|sunset|clear|evening)\b/, NOW, () => setWeather('golden')],
    [/\bghost off\b/, () => setGhost(false), () => {}],
    [/\bghost\b/, () => hasGhost() ? setGhost(true) : 'No ghost yet', () => {}],
    [/\b(restart|start again|start over|new ride|from the start)\b/, 'Back to the start', () => restartRide()],
    [/\b(stop|pause|finish)\b/, 'Stopped', () => stopRide()],
    [/\b(keep riding|carry on|resume|continue|start)\b/, 'Riding', () => resumeRide()],
    [/\b(skip|forward|ahead)\b/, 'Skip ahead', () => skip(250)],
    [/\bback\b/, 'Skip back', () => skip(-250)],
    [/\b(hide|hidden)\b/, 'Info hidden', () => setClean(true)],
    [/\b(show|info|display)\b/, 'Info shown', () => setClean(false)]];
  const reply = (hit: Word) => typeof hit[1] === 'function' ? hit[1]() : hit[1];
  st.say = heard => { const hit = WORDS.find(w => w[0].test(heard)); if (hit) hit[2](heard.match(hit[0])); return hit ? reply(hit) : null; };   // for testing without a microphone

  let rec: Recognition | null = null, on = false, done = new Set<number>();   // results already acted on; the browser only refines them
  const label = (t: string) => {
    const said = t.replace('Voice: ', ''), plain = ({ off: 'Off', listening: 'Listening', blocked: 'Blocked: allow the microphone', 'needs Chrome': 'Needs Chrome or Edge' } as Record<string, string>)[said];
    btn.textContent = on ? 'Turn off' : 'Turn on'; $('dd-voice').className = 'dd' + (on ? ' ok' : '');
    $('ds-voice').textContent = plain || 'Heard: ' + said; if (!plain) toast(said);
    $('voicesw').setAttribute('aria-checked', String(on)); $('voicev').textContent = on ? 'Listening' : plain && plain !== 'Off' ? plain.replace(': allow the microphone', '') : '';
  };
  $('voicesw').addEventListener('click', () => btn.click());
  if (!SR) { btn.title = 'Voice control needs Chrome or Edge'; btn.addEventListener('click', () => label('Voice: needs Chrome')); return; }
  btn.addEventListener('click', () => {
    if (on && rec) { on = false; rec.stop(); label('Voice: off'); return; }
    const r = rec = new SR(); r.continuous = true; r.interimResults = true; r.lang = 'en-GB';
    r.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (done.has(i)) continue;
        const res = e.results[i]!, heard = res[0]!.transcript.toLowerCase(), hit = WORDS.find(w => w[0].test(heard));
        if (hit && waitForMore(heard, res.isFinal)) continue;
        if (hit) { done.add(i); hit[2](heard.match(hit[0])); label('Voice: ' + reply(hit)); }
      }
    };
    r.onend = () => { if (on) { try { r.start(); } catch (err) { report('voice', err); } } };          // the browser stops listening after a silence, so start again
    r.onerror = e => { report('voice', e.error); if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { on = false; label('Voice: blocked'); } };
    r.onstart = () => { done = new Set(); };                  // each time listening begins again the browser counts from nothing
    on = true; r.start(); label('Voice: listening');
  });
}
