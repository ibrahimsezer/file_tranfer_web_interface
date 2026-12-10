const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const https = require('https');

const app = express();
const port = process.env.PORT || 5000;

// Hide Express fingerprint and trust reverse proxy (Render) for accurate client IP rate limiting
app.disable('x-powered-by');
app.set('trust proxy', 1);

// --- SECURITY CONSTANTS ---
const MAX_ORIGINAL_FILE_SIZE = 100 * 1024 * 1024; // 100 MB
const ENCRYPTION_OVERHEAD = 64 * 1024; // 64 KB for SFT1 envelope + encrypted metadata + GCM tags
const MAX_UPLOAD_SIZE = MAX_ORIGINAL_FILE_SIZE + ENCRYPTION_OVERHEAD;
const MIN_ENCRYPTED_SIZE = 81; // 37 header + 16 min meta tag + 12 file IV + 16 min file tag
const MAX_ACTIVE_FILES = 50;
const MAX_TOTAL_STORAGE_BYTES = 500 * 1024 * 1024; // 500 MB total active disk quota
const FILE_LIFETIME = 60 * 60 * 1000; // 1 hour
const LOOKUP_ID_REGEX = /^[a-f0-9]{64}$/;
const SFT1_MAGIC = Buffer.from('SFT1', 'ascii');

const allowedOrigins = [
  'http://localhost:5173',
  'http://localhost:5000',
  'https://file-tranfer-web-interface.onrender.com',
];

// --- SECURITY HEADERS MIDDLEWARE ---
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob:",
      "connect-src 'self' http://localhost:5000 https://file-tranfer-web-interface.onrender.com",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join('; ')
  );

  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  next();
});

// --- CORS CONFIGURATION ---
app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Accept', 'Origin'],
    credentials: false,
  })
);

app.use(express.json({ limit: '16kb' }));

// --- NO-CACHE HELPER FOR SENSITIVE ENDPOINTS ---
function setNoStoreHeaders(res) {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
}

// --- SLIDING-WINDOW RATE LIMITER (BRUTE-FORCE & DOS PROTECTION) ---
function createRateLimiter({ windowMs, maxRequests, message }) {
  const hits = new Map();

  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    hits.forEach((timestamps, ip) => {
      const recent = timestamps.filter((ts) => ts > cutoff);
      if (recent.length === 0) {
        hits.delete(ip);
      } else {
        hits.set(ip, recent);
      }
    });
  }, Math.min(windowMs, 5 * 60 * 1000));
  cleanupTimer.unref();

  return (req, res, next) => {
    const now = Date.now();
    const cutoff = now - windowMs;
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const existing = (hits.get(ip) || []).filter((ts) => ts > cutoff);

    if (existing.length >= maxRequests) {
      const oldest = existing[0];
      const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return res.status(429).json({ error: message });
    }

    existing.push(now);
    hits.set(ip, existing);
    next();
  };
}

const uploadRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 15,
  message: 'Too many uploads from this IP. Please try again later.',
});

const downloadRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000, // 15 minutes
  maxRequests: 20,
  message: 'Too many download attempts from this IP. Please wait before trying again.',
});

// --- SECURE STORAGE DIRECTORY ---
const uploadsDir = path.resolve(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { mode: 0o700, recursive: true });
}

function isInsideUploadsDir(targetPath) {
  const resolved = path.resolve(targetPath);
  return resolved.startsWith(uploadsDir + path.sep);
}

/**
 * Overwrites file contents with zero bytes in 64KB chunks before unlinking,
 * preventing trivial recovery of even the encrypted blob on disk.
 */
async function secureDeleteFile(filePath) {
  if (!filePath || !isInsideUploadsDir(filePath)) return;

  try {
    const stat = await fs.promises.stat(filePath);
    if (stat.isFile() && stat.size > 0) {
      const handle = await fs.promises.open(filePath, 'r+');
      try {
        const chunkSize = 64 * 1024;
        const zeroBuffer = Buffer.alloc(Math.min(chunkSize, stat.size));
        let offset = 0;
        while (offset < stat.size) {
          const toWrite = Math.min(zeroBuffer.length, stat.size - offset);
          await handle.write(zeroBuffer, 0, toWrite, offset);
          offset += toWrite;
        }
        await handle.sync();
      } finally {
        await handle.close();
      }
    }
    await fs.promises.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      // Fallback unlink if overwrite failed
      try {
        await fs.promises.unlink(filePath);
      } catch (unlinkErr) {
        if (unlinkErr.code !== 'ENOENT') {
          console.error('Secure delete failed:', unlinkErr.code || unlinkErr.message);
        }
      }
    }
  }
}

/**
 * Purges any orphaned files left in uploads/ from an unexpected server restart.
 */
function purgeOrphanUploadsOnStartup() {
  try {
    const files = fs.readdirSync(uploadsDir);
    files.forEach((name) => {
      const fullPath = path.join(uploadsDir, name);
      if (isInsideUploadsDir(fullPath)) {
        secureDeleteFile(fullPath);
      }
    });
    if (files.length > 0) {
      console.log(`Startup cleanup: purged ${files.length} orphaned encrypted blob(s).`);
    }
  } catch (err) {
    console.error('Startup cleanup error:', err.message);
  }
}

purgeOrphanUploadsOnStartup();

/**
 * Verifies the uploaded file begins with the valid SFT1 zero-knowledge envelope header.
 */
async function verifySft1Envelope(filePath) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const header = Buffer.alloc(5);
    const { bytesRead } = await handle.read(header, 0, 5, 0);
    if (bytesRead < 5) return false;
    const magicMatches = crypto.timingSafeEqual(header.subarray(0, 4), SFT1_MAGIC);
    const flagByte = header[4];
    return magicMatches && (flagByte === 0x00 || flagByte === 0x01);
  } finally {
    await handle.close();
  }
}

// --- IN-MEMORY ZERO-KNOWLEDGE VAULT INDEX ---
// Maps SHA-256(lookupId) -> { path, size, uploadTimestamp }
// The server never stores transfer codes, encryption keys, or original filenames.
const fileStore = new Map();

function getTotalStoredBytes() {
  let total = 0;
  fileStore.forEach((entry) => {
    total += entry.size;
  });
  return total;
}

// --- MULTER CONFIGURATION (OPAQUE ENCRYPTED BLOBS ONLY) ---
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    // Cryptographically random internal filename — never derives from user input
    const internalName = `${crypto.randomUUID()}.enc`;
    cb(null, internalName);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_UPLOAD_SIZE,
    files: 1,
    fields: 2,
    fieldSize: 256,
  },
});

// --- AUTOMATIC EXPIRATION SWEEPER (EVERY 60 SECONDS) ---
const expiryInterval = setInterval(() => {
  const now = Date.now();
  fileStore.forEach((entry, lookupId) => {
    if (now - entry.uploadTimestamp > FILE_LIFETIME) {
      fileStore.delete(lookupId);
      secureDeleteFile(entry.path);
      console.log(`Expired vault purged [id: ${lookupId.slice(0, 8)}...]`);
    }
  });
}, 60 * 1000);
expiryInterval.unref();

// --- UPLOAD ENDPOINT (ZERO-KNOWLEDGE ENCRYPTED ENVELOPE) ---
app.post('/upload', uploadRateLimiter, (req, res) => {
  setNoStoreHeaders(res);

  // Quota check before accepting new payload
  if (
    fileStore.size >= MAX_ACTIVE_FILES ||
    getTotalStoredBytes() >= MAX_TOTAL_STORAGE_BYTES
  ) {
    return res
      .status(503)
      .json({ error: 'Vault capacity temporarily full. Please try again shortly.' });
  }

  upload.single('file')(req, res, async function (err) {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res
          .status(400)
          .json({ error: 'File size too large. Maximum size is 100MB.' });
      }
      return res.status(400).json({ error: `Upload error: ${err.message}` });
    } else if (err) {
      return res.status(400).json({ error: err.message });
    }

    if (!req.file) {
      return res.status(400).json({ error: 'No encrypted payload uploaded' });
    }

    const filePath = path.resolve(uploadsDir, path.basename(req.file.filename));

    try {
      const lookupId = typeof req.body?.lookupId === 'string' ? req.body.lookupId.trim() : '';

      // 1. Validate SHA-256 lookup identifier format
      if (!LOOKUP_ID_REGEX.test(lookupId)) {
        await secureDeleteFile(filePath);
        return res.status(400).json({ error: 'Invalid transfer lookup identifier' });
      }

      // 2. Prevent overwriting an existing vault entry
      if (fileStore.has(lookupId)) {
        await secureDeleteFile(filePath);
        return res.status(409).json({ error: 'Transfer identifier collision. Please retry.' });
      }

      // 3. Validate minimum encrypted envelope size & SFT1 protocol magic
      if (req.file.size < MIN_ENCRYPTED_SIZE) {
        await secureDeleteFile(filePath);
        return res.status(400).json({ error: 'Invalid encrypted file envelope' });
      }

      const isValidEnvelope = await verifySft1Envelope(filePath);
      if (!isValidEnvelope) {
        await secureDeleteFile(filePath);
        return res.status(400).json({ error: 'Unencrypted or malformed payload rejected' });
      }

      // 4. Re-check total storage quota after receiving file
      if (getTotalStoredBytes() + req.file.size > MAX_TOTAL_STORAGE_BYTES) {
        await secureDeleteFile(filePath);
        return res
          .status(503)
          .json({ error: 'Vault storage quota reached. Please try again shortly.' });
      }

      fileStore.set(lookupId, {
        path: filePath,
        size: req.file.size,
        uploadTimestamp: Date.now(),
      });

      // Anonymized operational log (no transfer code, no filename, no MIME type)
      console.log(
        `Encrypted vault stored [id: ${lookupId.slice(0, 8)}..., size: ${(
          req.file.size /
          (1024 * 1024)
        ).toFixed(2)}MB]`
      );

      return res.status(201).json({
        status: 'stored',
        expiresInSeconds: Math.floor(FILE_LIFETIME / 1000),
      });
    } catch (error) {
      await secureDeleteFile(filePath);
      console.error('Upload processing error:', error.message);
      return res.status(500).json({ error: 'Error storing encrypted file' });
    }
  });
});

// --- DOWNLOAD ENDPOINT (ATOMIC SINGLE-USE BURN-AFTER-READING) ---
app.get('/download/:lookupId', downloadRateLimiter, (req, res) => {
  setNoStoreHeaders(res);

  try {
    const { lookupId } = req.params;

    if (!LOOKUP_ID_REGEX.test(lookupId)) {
      return res.status(400).json({ error: 'Invalid transfer lookup format' });
    }

    const fileInfo = fileStore.get(lookupId);
    if (!fileInfo) {
      return res.status(404).json({ error: 'File not found or already downloaded' });
    }

    // ATOMIC CLAIM: Delete from index immediately BEFORE streaming starts.
    // Eliminates concurrent download race conditions — strictly single-use.
    fileStore.delete(lookupId);

    // Enforce exact TTL even if periodic sweeper hasn't run yet
    if (Date.now() - fileInfo.uploadTimestamp > FILE_LIFETIME) {
      secureDeleteFile(fileInfo.path);
      return res.status(404).json({ error: 'File has expired' });
    }

    if (!isInsideUploadsDir(fileInfo.path) || !fs.existsSync(fileInfo.path)) {
      return res.status(404).json({ error: 'File not found on server' });
    }

    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Length', String(fileInfo.size));
    res.setHeader('Content-Disposition', 'attachment; filename="encrypted.sft1"');

    let cleanedUp = false;
    const cleanupOnce = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      secureDeleteFile(fileInfo.path);
      console.log(`Encrypted vault burned after access [id: ${lookupId.slice(0, 8)}...]`);
    };

    const fileStream = fs.createReadStream(fileInfo.path);

    fileStream.on('end', cleanupOnce);
    fileStream.on('close', cleanupOnce);
    res.on('close', () => {
      if (!fileStream.destroyed) {
        fileStream.destroy();
      }
      cleanupOnce();
    });

    fileStream.on('error', (err) => {
      console.error('Error streaming encrypted vault:', err.message);
      cleanupOnce();
      if (!res.headersSent) {
        res.status(500).json({ error: 'Error downloading encrypted file' });
      } else {
        res.end();
      }
    });

    fileStream.pipe(res);
  } catch (error) {
    console.error('Download handler error:', error.message);
    if (!res.headersSent) {
      return res.status(500).json({ error: 'Error downloading file' });
    }
  }
});

// --- SERVE CLIENT STATIC ASSETS ---
app.use(express.static(path.join(__dirname, '../client/dist')));

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/dist/index.html'));
});

// --- GLOBAL ERROR HANDLER (NO STACK TRACE LEAKAGE) ---
app.use((err, req, res, next) => {
  if (err && err.message === 'Not allowed by CORS') {
    return res.status(403).json({ error: 'Origin not allowed by CORS policy' });
  }
  console.error('Unhandled server error:', err?.message || err);
  if (!res.headersSent) {
    return res.status(500).json({ error: 'Internal server error' });
  }
  next(err);
});

const server = app.listen(port, () => {
  console.log(`Secure File Transfer server running on port ${port}`);
});

// --- GRACEFUL SHUTDOWN (WIPE ACTIVE VAULT FILES ON STOP) ---
async function gracefulShutdown(signal) {
  console.log(`Received ${signal}. Wiping active encrypted vaults before shutdown...`);
  const cleanupTasks = [];
  fileStore.forEach((entry, key) => {
    fileStore.delete(key);
    cleanupTasks.push(secureDeleteFile(entry.path));
  });
  await Promise.allSettled(cleanupTasks);
  server.close(() => process.exit(0));
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// --- SERVER KEEPER (UYANIK TUTUCU) ---
const RENDER_URL = 'https://file-tranfer-web-interface.onrender.com/';

function keepAlive() {
  if (process.env.NODE_ENV !== 'production') return;
  if (RENDER_URL.includes('localhost')) return;

  https
    .get(RENDER_URL, (res) => {
      res.resume(); // Drain response body to avoid leaking sockets
      console.log(`Keep-Alive Ping status: ${res.statusCode}`);
    })
    .on('error', (e) => {
      console.error(`Keep-Alive Error: ${e.message}`);
    });
}

// 14 dakikada bir ping at
const keepAliveInterval = setInterval(keepAlive, 840000);
keepAliveInterval.unref();
