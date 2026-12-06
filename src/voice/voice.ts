/* Voice: change the weather, gears and hills, skip, stop or hide by speaking. Voice is a row in Devices: a line of
   status and a switch. Whatever it acts on also flashes up as a toast. */
import { $ } from '../ui/dom';
import { st } from '../state';
import { toast } from '../ui/toast';
import { report } from '../diag/ring';
import { skip, setClean } from '../ui/menu';
import { stopRide, resumeRide, restartRide } from '../ui/done';
import { setGhost, hasGhost } from '../ui/ghost';
import { GEARS, gear, setGear, hills, setHills } from '../devices/trainer';

interface Recognition {
  continuous: boolean; interimResults: boolean; lang: string;
  start(): void; stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
}
type RecognitionClass = new () => Recognition;
declare global { interface Window { SpeechRecognition?: RecognitionClass; webkitSpeechRecognition?: RecognitionClass } }

// a gear by number: "gear four", "gear 4", "fourth gear", or just "four" or "4" said alone
const NUM: Record<string, number> = { one: 1, two: 2, to: 2, too: 2, three: 3, four: 4, for: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12,
  first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, seventh: 7, eighth: 8, ninth: 9, tenth: 10, eleventh: 11, twelfth: 12 };
const GEAR_SAID = new RegExp('\\bgear (?:number )?(\\d{1,2}|one|two|to|too|three|four|for|five|six|seven|eight|nine|ten|eleven|twelve)\\b'
  + '|\\b(\\d{1,2}(?:st|nd|rd|th)|first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) gear\\b'
  + '|^\\s*(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)[.!]?\\s*$');

/** [what to listen for, what to say back, what to do]: the first match in what was heard wins. */
type Word = [RegExp, string | (() => string), (m: RegExpMatchArray | null) => void];

export function initVoice(setWeather: (name: string) => void, xmas: boolean): void {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition, btn = $('voice');
  const gearSaid = (m: RegExpMatchArray | null) => { const w = m && (m[1] || m[2] || m[3]); if (!w) return; const n = NUM[w] || parseInt(w, 10); if (n >= 1 && n <= GEARS) setGear(n); };
  const NOW = () => document.querySelector('#wx .on')?.textContent || '';   // the weather actually showing, in case this season has no such weather
  const hval = () => $('hval').textContent ?? '';
  const WORDS: Word[] = [
    [GEAR_SAID, () => 'Gear ' + gear(), gearSaid],
    [/\b(gear down|shift down|change down|lower gear|down a gear)\b/, () => 'Gear ' + gear(), () => setGear(gear() - 1)],
    [/\b(gear up|shift up|change up|higher gear|up a gear)\b/, () => 'Gear ' + gear(), () => setGear(gear() + 1)],
    [/\b(easier|easy|lighter|less|ease)\b/, hval, () => setHills(hills() * 100 - 20)],
    [/\b(harder|hard|heavier|more|tougher)\b/, hval, () => setHills(hills() * 100 + 20)],
    [/\b(flat|no hills|hills off)\b/, hval, () => setHills(0)],
    [/\b(full|real hills|all of it)\b/, hval, () => setHills(100)],
    ...(xmas ? [[/\b(snow|snowing|snowy|christmas)\b/, NOW, () => setWeather('snow')] as Word] : []),
    [/\b(rain|raining|rainy|storm|wet)\b/, NOW, () => setWeather('rain')],
    [/\b(mist|misty|fog|foggy)\b/, NOW, () => setWeather('mist')],
    [/\b(overcast|cloud|clouds|cloudy|grey|gray)\b/, NOW, () => setWeather('overcast')],
    [/\b(golden|sun|sunny|sunshine|sunset|clear|evening)\b/, NOW, () => setWeather('golden')],
    [/\bghost off\b/, () => setGhost(false), () => {}],
    [/\bghost\b/, () => hasGhost() ? setGhost(true) : 'No ghost yet', () => {}],
    [/\b(restart|start again|start over|new ride|from the start)\b/, 'Back to the start', () => void restartRide()],
    [/\b(stop|pause|finish)\b/, 'Stopped', () => stopRide()],
    [/\b(keep riding|carry on|resume|continue|start)\b/, 'Riding', () => resumeRide()],
    [/\b(skip|forward|ahead)\b/, 'Skip ahead', () => skip(250)],
    [/\bback\b/, 'Skip back', () => skip(-250)],
    [/\b(hide|hidden)\b/, 'Info hidden', () => setClean(true)],
    [/\b(show|info|display)\b/, 'Info shown', () => setClean(false)]];
  const reply = (hit: Word) => typeof hit[1] === 'function' ? hit[1]() : hit[1];
  st.say = heard => { const hit = WORDS.find(w => w[0].test(heard)); if (hit) hit[2](heard.match(hit[0])); return hit ? reply(hit) : null; };   // for testing without a microphone

  let rec: Recognition | null = null, on = false, last = 0;
  const label = (t: string) => {
    const said = t.replace('Voice: ', ''), plain = ({ off: 'Off', listening: 'Listening', blocked: 'Blocked: allow the microphone', 'needs Chrome': 'Needs Chrome or Edge' } as Record<string, string>)[said];
    btn.textContent = on ? 'Turn off' : 'Turn on'; $('dd-voice').className = 'dd' + (on ? ' ok' : '');
    $('ds-voice').textContent = plain || 'Heard: ' + said; if (!plain) toast(said);
  };
  if (!SR) { btn.title = 'Voice control needs Chrome or Edge'; btn.addEventListener('click', () => label('Voice: needs Chrome')); return; }
  btn.addEventListener('click', () => {
    if (on && rec) { on = false; rec.stop(); label('Voice: off'); return; }
    const r = rec = new SR(); r.continuous = true; r.interimResults = true; r.lang = 'en-GB';
    r.onresult = e => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const heard = e.results[i]![0]!.transcript.toLowerCase(), hit = WORDS.find(w => w[0].test(heard));
        if (hit && performance.now() - last > 2500) { last = performance.now(); hit[2](heard.match(hit[0])); label('Voice: ' + reply(hit)); }
      }
    };
    r.onend = () => { if (on) { try { r.start(); } catch (err) { report('voice', err); } } };          // the browser stops listening after a silence, so start again
    r.onerror = e => { report('voice', e.error); if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { on = false; label('Voice: blocked'); } };
    on = true; r.start(); label('Voice: listening');
  });
}
