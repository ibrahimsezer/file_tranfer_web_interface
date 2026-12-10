// Client-side Zero-Knowledge End-to-End Encryption (Web Crypto API)
// Protocol: SFT1
//   [0..3]         4 bytes  Magic ASCII "SFT1"
//   [4]            1 byte   Flags (0x00 = code only, 0x01 = code + extra passphrase)
//   [5..20]       16 bytes  Random PBKDF2 Salt
//   [21..32]      12 bytes  Random AES-GCM IV for Metadata
//   [33..36]       4 bytes  Uint32 Big-Endian: Encrypted Metadata byte length (metaLen)
//   [37..37+M-1]   M bytes  AES-256-GCM Encrypted Metadata JSON + 16-byte Auth Tag
//   [37+M..48+M]  12 bytes  Random AES-GCM IV for File Payload
//   [49+M..end]    N bytes  AES-256-GCM Encrypted File Payload + 16-byte Auth Tag

const MAGIC_BYTES = new Uint8Array([0x53, 0x46, 0x54, 0x31]); // "SFT1"
const HEADER_PREFIX_LENGTH = 37; // 4 + 1 + 16 + 12 + 4
const SALT_LENGTH = 16;
const IV_LENGTH = 12;
const MIN_PACKAGE_SIZE = HEADER_PREFIX_LENGTH + 16 + IV_LENGTH + 16; // 81 bytes
const PBKDF2_ITERATIONS = 250000;

// 56 unambiguous characters (excludes 0, O, 1, I, l)
// 12 chars => 56^12 ≈ 9.5e20 combinations (~69.7 bits of entropy)
export const CODE_LENGTH = 12;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function isWebCryptoSupported() {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.crypto) &&
    Boolean(window.crypto.subtle) &&
    typeof window.crypto.getRandomValues === 'function'
  );
}

/**
 * Generates a cryptographically strong, unbiased 12-character transfer code
 * using rejection sampling on window.crypto.getRandomValues.
 */
export function generateTransferCode(length = CODE_LENGTH) {
  if (!window.crypto?.getRandomValues) {
    throw new Error('CRYPTO_UNAVAILABLE');
  }
  const alphabetLen = CODE_ALPHABET.length; // 56
  const maxValidByte = Math.floor(256 / alphabetLen) * alphabetLen; // 224
  let result = '';
  const buffer = new Uint8Array(32);

  while (result.length < length) {
    window.crypto.getRandomValues(buffer);
    for (let i = 0; i < buffer.length && result.length < length; i++) {
      if (buffer[i] < maxValidByte) {
        result += CODE_ALPHABET[buffer[i] % alphabetLen];
      }
    }
  }
  return result;
}

export function normalizeTransferCode(code) {
  return (code || '').replace(/[\s-]+/g, '').trim();
}

export function formatTransferCode(code) {
  const clean = normalizeTransferCode(code);
  return clean.match(/.{1,4}/g)?.join('-') || clean;
}

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/**
 * Computes a one-way SHA-256 lookup identifier from the transfer code.
 * Only this hash is sent to the server; the raw transfer code never leaves the browser.
 */
export async function deriveLookupId(transferCode) {
  if (!isWebCryptoSupported()) {
    throw new Error('CRYPTO_UNAVAILABLE');
  }
  const clean = normalizeTransferCode(transferCode);
  const data = textEncoder.encode(`sft-v1-lookup:${clean}`);
  const digest = await window.crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(digest));
}

/**
 * Derives a non-extractable 256-bit AES-GCM key via PBKDF2-HMAC-SHA256.
 */
async function deriveAesKey(transferCode, passphrase, salt) {
  const clean = normalizeTransferCode(transferCode);
  const secretInput = passphrase
    ? `sft-v1-key:${clean}:${passphrase}`
    : `sft-v1-key:${clean}`;

  const keyMaterial = await window.crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secretInput),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  return window.crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

/**
 * Encrypts file metadata and file binary payload locally with AES-256-GCM.
 * Returns an opaque SFT1 binary Blob ready for zero-knowledge upload.
 */
export async function encryptFilePackage(file, transferCode, passphrase = '') {
  if (!isWebCryptoSupported()) {
    throw new Error('CRYPTO_UNAVAILABLE');
  }

  const trimmedPass = passphrase.trim();
  const flags = trimmedPass.length > 0 ? 0x01 : 0x00;

  const salt = window.crypto.getRandomValues(new Uint8Array(SALT_LENGTH));
  const metaIv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const fileIv = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH));

  const aesKey = await deriveAesKey(transferCode, trimmedPass, salt);

  // Bind protocol magic + flags as Additional Authenticated Data (AAD)
  const metaAad = new Uint8Array(5);
  metaAad.set(MAGIC_BYTES, 0);
  metaAad[4] = flags;

  const metadataBytes = textEncoder.encode(
    JSON.stringify({
      filename: file.name,
      mimetype: file.type || 'application/octet-stream',
      size: file.size,
    })
  );

  const encryptedMetaBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: metaIv, additionalData: metaAad },
    aesKey,
    metadataBytes
  );
  const encryptedMeta = new Uint8Array(encryptedMetaBuffer);

  // Bind magic + flags + metaIv to the file payload AAD
  const fileAad = new Uint8Array(5 + IV_LENGTH);
  fileAad.set(metaAad, 0);
  fileAad.set(metaIv, 5);

  const rawFileBuffer = await file.arrayBuffer();
  const encryptedFileBuffer = await window.crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: fileIv, additionalData: fileAad },
    aesKey,
    rawFileBuffer
  );
  const encryptedFile = new Uint8Array(encryptedFileBuffer);

  // Assemble binary envelope
  const totalSize =
    HEADER_PREFIX_LENGTH + encryptedMeta.byteLength + IV_LENGTH + encryptedFile.byteLength;
  const envelope = new Uint8Array(totalSize);
  const view = new DataView(envelope.buffer);

  envelope.set(MAGIC_BYTES, 0);
  envelope[4] = flags;
  envelope.set(salt, 5);
  envelope.set(metaIv, 21);
  view.setUint32(33, encryptedMeta.byteLength, false); // Big-Endian
  envelope.set(encryptedMeta, 37);
  envelope.set(fileIv, 37 + encryptedMeta.byteLength);
  envelope.set(encryptedFile, 37 + encryptedMeta.byteLength + IV_LENGTH);

  return new Blob([envelope], { type: 'application/octet-stream' });
}

/**
 * Inspects an SFT1 encrypted ArrayBuffer header without decrypting it.
 */
export function inspectEncryptedPackage(arrayBuffer) {
  if (!arrayBuffer || arrayBuffer.byteLength < MIN_PACKAGE_SIZE) {
    throw new Error('INVALID_PACKAGE');
  }
  const bytes = new Uint8Array(arrayBuffer);
  for (let i = 0; i < 4; i++) {
    if (bytes[i] !== MAGIC_BYTES[i]) {
      throw new Error('INVALID_PACKAGE');
    }
  }
  const flags = bytes[4];
  if (flags !== 0x00 && flags !== 0x01) {
    throw new Error('INVALID_PACKAGE');
  }
  return {
    requiresPassphrase: flags === 0x01,
  };
}

/**
 * Decrypts and authenticates an SFT1 binary ArrayBuffer locally in the browser.
 * Throws DECRYPTION_FAILED if the code/passphrase is wrong or data was tampered with.
 */
export async function decryptFilePackage(arrayBuffer, transferCode, passphrase = '') {
  if (!isWebCryptoSupported()) {
    throw new Error('CRYPTO_UNAVAILABLE');
  }
  inspectEncryptedPackage(arrayBuffer);

  const bytes = new Uint8Array(arrayBuffer);
  const view = new DataView(arrayBuffer);

  const flags = bytes[4];
  const salt = bytes.slice(5, 21);
  const metaIv = bytes.slice(21, 33);
  const metaLen = view.getUint32(33, false);

  const fileIvStart = 37 + metaLen;
  const fileDataStart = fileIvStart + IV_LENGTH;

  if (metaLen < 16 || fileDataStart + 16 > bytes.byteLength) {
    throw new Error('INVALID_PACKAGE');
  }

  const encryptedMeta = bytes.slice(37, fileIvStart);
  const fileIv = bytes.slice(fileIvStart, fileDataStart);
  const encryptedFile = bytes.slice(fileDataStart);

  const trimmedPass = passphrase.trim();
  const aesKey = await deriveAesKey(transferCode, trimmedPass, salt);

  const metaAad = new Uint8Array(5);
  metaAad.set(MAGIC_BYTES, 0);
  metaAad[4] = flags;

  const fileAad = new Uint8Array(5 + IV_LENGTH);
  fileAad.set(metaAad, 0);
  fileAad.set(metaIv, 5);

  try {
    const decryptedMetaBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: metaIv, additionalData: metaAad },
      aesKey,
      encryptedMeta
    );
    const metadata = JSON.parse(textDecoder.decode(decryptedMetaBuffer));

    const decryptedFileBuffer = await window.crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: fileIv, additionalData: fileAad },
      aesKey,
      encryptedFile
    );

    const safeFilename =
      typeof metadata.filename === 'string' && metadata.filename.trim()
        ? metadata.filename.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
        : 'downloaded-file';
    const safeMime =
      typeof metadata.mimetype === 'string' && metadata.mimetype.trim()
        ? metadata.mimetype
        : 'application/octet-stream';

    return {
      blob: new Blob([decryptedFileBuffer], { type: safeMime }),
      filename: safeFilename,
      mimetype: safeMime,
      size: decryptedFileBuffer.byteLength,
    };
  } catch {
    throw new Error('DECRYPTION_FAILED');
  }
}
