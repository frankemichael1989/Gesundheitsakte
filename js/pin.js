import { store } from './store.js';
import { derive } from './core/crypto.js';

const b64 = bytes => btoa(String.fromCharCode(...bytes));
const hash = async (pin, salt) => b64(await derive(pin, Uint8Array.from(atob(salt), c => c.charCodeAt(0)), 200000));
export const hasPin = () => !!store.get('pin');
export async function setPin(pin) {
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  store.set('pin', JSON.stringify({ salt, hash: await hash(pin, salt) }));
}
export async function checkPin(pin) { const p = JSON.parse(store.get('pin')); return (await hash(pin, p.salt)) === p.hash; }
export const removePin = () => store.set('pin', null);
