// Sign in and out, and the rider's profile. A server that refuses to renew the token signs the rider out; the ride goes
// on, and its upload waits in the pending buffer until the next sign-in.
import { client } from './client';
import { report } from '../diag/ring';
import { readJson } from '../storage/local';
import { KEYS } from '../storage/keys';

export interface Profile { id: string; display_name: string; jersey: number }

/** A server is configured (otherwise there is nothing to sign in to). */
export const online = (): boolean => !!client;

/** The signed-in rider's id as this browser last saw it, read without the network so start-up never waits. */
export function storedUserId(): string | null {
  if (!client) return null;
  const s = readJson(KEYS.auth) as { user?: { id?: unknown } } | null;
  return typeof s?.user?.id === 'string' ? s.user.id : null;
}

/** 'wrong': the server said no; 'offline': it could not be asked. */
export async function signIn(email: string, password: string): Promise<'ok' | 'wrong' | 'offline'> {
  if (!client) return 'offline';
  try {
    const { error } = await client.auth.signInWithPassword({ email, password });
    if (!error) return 'ok';
    report('auth', error);
    return error.status === 400 ? 'wrong' : 'offline';
  } catch (err) { report('auth', err); return 'offline'; }
}

export async function signOut(): Promise<void> {
  if (!client) return;
  // 'local': forget the session here even when the server cannot be reached
  const { error } = await client.auth.signOut({ scope: 'local' });
  if (error) report('auth', error);
}

/** Called when the session ends: signed out here, or the server refused to renew it. */
export function onSignedOut(fn: () => void): void {
  client?.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT') fn(); });
}

export async function loadProfile(): Promise<Profile | null> {
  const id = storedUserId();
  if (!client || !id) return null;
  const { data, error } = await client.from('profiles').select('id, display_name, jersey').eq('id', id).maybeSingle();
  if (error) { report('auth', error); return null; }
  return data as Profile | null;
}

export async function saveProfile(p: Pick<Profile, 'display_name' | 'jersey'>): Promise<boolean> {
  const id = storedUserId();
  if (!client || !id) return false;
  const { error } = await client.from('profiles').update(p).eq('id', id);
  if (error) report('auth', error);
  return !error;
}

export const signedIn = (): boolean => storedUserId() !== null;

let seen = false;
/** Rides go to the upload buffer once this page has seen a session, even after it ends (signed out, or the server
 *  refused to renew it): they wait there for the next sign-in instead of falling back to the local log. */
export const buffering = (): boolean => (seen ||= signedIn());
