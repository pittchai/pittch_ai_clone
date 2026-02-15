// Token encryption utilities using AES-256-GCM
// Tokens are encrypted before storing in database and decrypted when retrieved

const ALGORITHM = 'AES-GCM';
const IV_LENGTH = 12; // 96 bits for GCM
const TAG_LENGTH = 128; // bits

/**
 * Get the encryption key from environment variable
 */
async function getEncryptionKey(): Promise<CryptoKey> {
  const keyBase64 = Deno.env.get('TOKEN_ENCRYPTION_KEY');
  if (!keyBase64) {
    throw new Error('TOKEN_ENCRYPTION_KEY environment variable not set');
  }

  // Decode base64 key
  const keyBytes = Uint8Array.from(atob(keyBase64), c => c.charCodeAt(0));
  
  // Import as AES-GCM key
  return await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: ALGORITHM },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypt a token string
 * Returns base64 encoded string: iv:ciphertext
 */
export async function encryptToken(plaintext: string): Promise<string> {
  const key = await getEncryptionKey();
  
  // Generate random IV
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  
  // Encode plaintext
  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);
  
  // Encrypt
  const ciphertext = await crypto.subtle.encrypt(
    {
      name: ALGORITHM,
      iv: iv,
      tagLength: TAG_LENGTH,
    },
    key,
    data
  );
  
  // Combine IV and ciphertext, encode as base64
  const combined = new Uint8Array(iv.length + ciphertext.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(ciphertext), iv.length);
  
  return btoa(String.fromCharCode(...combined));
}

/**
 * Decrypt an encrypted token string
 * Expects base64 encoded string with iv prepended to ciphertext
 */
export async function decryptToken(encrypted: string): Promise<string> {
  const key = await getEncryptionKey();
  
  // Decode base64
  const combined = Uint8Array.from(atob(encrypted), c => c.charCodeAt(0));
  
  // Extract IV and ciphertext
  const iv = combined.slice(0, IV_LENGTH);
  const ciphertext = combined.slice(IV_LENGTH);
  
  // Decrypt
  const decrypted = await crypto.subtle.decrypt(
    {
      name: ALGORITHM,
      iv: iv,
      tagLength: TAG_LENGTH,
    },
    key,
    ciphertext
  );
  
  // Decode plaintext
  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}

/**
 * Check if a token appears to be encrypted (base64 with expected length)
 * This helps with backward compatibility during migration
 */
export function isEncrypted(token: string): boolean {
  // Encrypted tokens will be significantly longer due to IV + base64 encoding
  // and won't look like a typical OAuth token (which starts with ya29. for Google)
  if (!token) return false;
  
  // Google OAuth tokens typically start with 'ya29.' 
  // Encrypted tokens are pure base64
  if (token.startsWith('ya29.') || token.startsWith('1//')) {
    return false;
  }
  
  // Try to verify it's valid base64 with proper length
  try {
    const decoded = atob(token);
    // Minimum length: IV (12 bytes) + some ciphertext + tag (16 bytes)
    return decoded.length >= 28;
  } catch {
    return false;
  }
}
