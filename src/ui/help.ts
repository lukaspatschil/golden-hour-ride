import { $ } from './dom';
import { setMenu } from './menu';
import { toast } from './toast';
import { copyText, report } from '../diag/ring';
import { buildId } from '../diag/build-id';

/** Help: how to ride, voice commands and keys, and "Copy diagnostics" for reporting a problem. */
export function initHelp(): void {
  $('helpbtn').addEventListener('click', () => { setMenu(false); $('help').hidden = false; });
  $('helpclose').addEventListener('click', () => { $('help').hidden = true; });
  $('diagcopy').addEventListener('click', () => navigator.clipboard.writeText(copyText(buildId()))
    .then(() => toast('Diagnostics copied'), err => { report('clipboard', err); toast("Couldn't copy diagnostics"); }));
}
