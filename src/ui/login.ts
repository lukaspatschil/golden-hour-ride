import { el } from './dom';
import { signIn } from '../net/auth';

/** The sign-in panel: e-mail and password. Riding never waits for it: "Ride without signing in" always goes on. */
export function loginPanel(onIn: () => void, onSkip: () => void): HTMLElement {
  const form = el('form', undefined, 'login');
  const email = el('input'), pw = el('input'), msg = el('div', '', 'msg'), go = el('button', 'Sign in', 'primary'), skip = el('button', 'Ride without signing in');
  Object.assign(email, { id: 'login-email', type: 'email', placeholder: 'E-mail', autocomplete: 'username', required: true });
  Object.assign(pw, { id: 'login-pw', type: 'password', placeholder: 'Password', autocomplete: 'current-password', required: true });
  msg.id = 'login-msg'; msg.setAttribute('aria-live', 'polite');
  go.type = 'submit'; go.id = 'login-go'; skip.type = 'button'; skip.id = 'login-skip';
  skip.addEventListener('click', onSkip);
  form.addEventListener('submit', e => {
    e.preventDefault();
    go.disabled = true; msg.textContent = '';
    void signIn(email.value.trim(), pw.value).then(r => {
      go.disabled = false;
      if (r === 'ok') onIn();
      else msg.textContent = r === 'wrong' ? 'Wrong email or password' : 'Server not reachable';
    });
  });
  const acts = el('div', undefined, 'acts'); acts.append(go, skip);
  form.append(el('h3', 'Sign in'), email, pw, msg, acts);
  return form;
}
