import sodium from 'libsodium-wrappers';
import { requireThat } from './policy.mjs';

// Owner-fetched public key for the exact protected environment. Never accept a dispatch-supplied key.
const keyId = '3380204578043523366';
const key = 'Q0GZbIZJU5Zc5qaIiY66uRpaxlBsfsVVXdRq4RvfqU4=';
await sodium.ready;
const token = process.env.CLOUDFLARE_API_TOKEN;
requireThat(typeof token === 'string' && token.length > 20, 'HOLD_MISSING_LEGACY_CREDENTIAL');
const encrypted = sodium.crypto_box_seal(sodium.from_string(token), sodium.from_base64(key, sodium.base64_variants.ORIGINAL));
// Ciphertext can be installed only at the GitHub environment that owns the pinned key.
console.log(JSON.stringify({environment: 'cfb-apex-production', key_id: keyId, encrypted_value: sodium.to_base64(encrypted, sodium.base64_variants.ORIGINAL)}));
