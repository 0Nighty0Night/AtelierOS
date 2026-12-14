// Generuje parę kluczy VAPID dla powiadomień push (#39).
// Użycie: node scripts/gen-vapid.mjs  →  wklej wartości do zmiennych środowiskowych serwera.
import { generateKeyPairSync } from 'node:crypto';

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
const jwk = privateKey.export({ format: 'jwk' });
const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x, 'base64url'), Buffer.from(jwk.y, 'base64url')]);
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${pub.toString('base64url')}`);
console.log(`VAPID_PRIVATE_KEY=${jwk.d}`);
console.log('VAPID_SUBJECT=mailto:twoj-adres@twoja-domena.pl');
