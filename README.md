# Secure File Transfer Web Interface

A **Zero-Knowledge, End-to-End Encrypted (E2EE)** file transfer web application built with **React**, **Vite**, **Tailwind CSS**, **Web Crypto API**, **Node.js**, and **Express**. Files and their metadata are encrypted directly inside the sender's browser using **AES-256-GCM** before leaving the device, and are delivered via an **atomic single-use 12-character vault key** that permanently wipes the file from the server on first access.

![License](https://img.shields.io/badge/license-MIT-1E2C36.svg)
![Encryption](https://img.shields.io/badge/Encryption-AES--256--GCM%20E2EE-498EA2.svg)
![Architecture](https://img.shields.io/badge/Architecture-Zero--Knowledge-357082.svg)

---

## 🌟 Live Demo

Try the application live at: [https://file-tranfer-web-interface.onrender.com](https://file-tranfer-web-interface.onrender.com)

> **Note:** The live demo is hosted on Render.com's free tier, so the initial cold start may take a few seconds if the instance has been idle.

---

## 🔒 Why Is This Transfer Truly Secure? (Security Architecture)

Unlike basic upload tools that store plaintext files on a server, **Secure File Transfer** is engineered around a **Zero-Knowledge** security model so that even a compromised server cannot read user files:

| Security Layer | Implementation | Protection Provided |
| :--- | :--- | :--- |
| **Client-Side E2EE (`AES-256-GCM`)** | Native browser Web Crypto API encrypts both **file contents** and **file metadata** (original filename, MIME type, size) *before* upload. | Server never receives plaintext data, original filenames, or file types. |
| **Zero-Knowledge Key Exchange** | A 12-character unambiguous key (`XXXX-XXXX-XXXX`, 56-char alphabet excluding `0/O/1/I/l`, ~70 bits of entropy) is generated locally via unbiased rejection sampling (`crypto.getRandomValues`). Only its one-way `SHA-256("sft-v1-lookup:" + code)` hash is sent to the server. | The raw transfer key **never leaves the browser** and never appears in network URLs or server logs. |
| **Strong Key Derivation (`PBKDF2-SHA256`)** | 250,000 iterations of `PBKDF2-HMAC-SHA256` with a fresh random 128-bit salt per file derives a non-extractable 256-bit AES-GCM key. | High resistance against offline brute-force and rainbow-table attacks. |
| **Optional 2-Factor Passphrase** | Senders can optionally add a custom extra passphrase mixed into PBKDF2 key derivation. | Even if the 12-character code is intercepted, the file remains mathematically unreadable without the shared passphrase. |
| **Tamper-Proof Integrity (`GMAC + AAD`)** | AES-GCM 128-bit authentication tags + Additional Authenticated Data (AAD) bind protocol headers, flags, metadata IV, and ciphertext together. | Even a **1-bit modification** in transit or on disk immediately triggers decryption failure. |
| **Atomic Single-Use Burn-After-Reading** | On `GET /download/:lookupId`, the vault index entry is atomically removed **before** streaming starts, eliminating concurrent race conditions. | Guarantees strictly **1-time access**; simultaneous download attempts receive `404`. |
| **Secure Disk Wiping & Auto-Expiration** | Files are stored under random UUID `.enc` names, overwritten with zero bytes in 64 KB chunks + `fsync` before `unlink` after download, after **1 hour TTL**, on startup orphan purge, and on `SIGTERM`/`SIGINT` shutdown. | Prevents trivial recovery of deleted blobs and guarantees no stale files persist. |
| **Brute-Force & DoS Protection** | Sliding-window IP rate limiters (`15 uploads / 15 min`, `20 downloads / 15 min`, `trust proxy` aware), active file cap (50 files), and total disk quota (500 MB). | Mitigates enumeration, brute-force guessing, and disk exhaustion attacks. |
| **Strict HTTP Security & No-Cache** | `CSP`, `HSTS`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `COOP/CORP`, `x-powered-by` disabled, and `Cache-Control: no-store` on API routes. | Protects against XSS, clickjacking, MIME sniffing, referrer leakage, and proxy caching. |
| **Privacy-First Logging** | Server logs never print transfer codes, original filenames, or full hashes (only anonymized 8-char hash prefixes and sizes). | Prevents sensitive user metadata from leaking into cloud platform logs. |

### 🔐 How the `SFT1` Zero-Knowledge Protocol Works

```text
[Sender Browser]
  1. Generate 12-char key locally (e.g. K9mP-4xQz-7vRn) + optional passphrase
  2. lookupId = SHA-256("sft-v1-lookup:" + key)
  3. AES-256-GCM key = PBKDF2-SHA256(key [+ passphrase], random 16B salt, 250,000 iters)
  4. Encrypt {filename, mimetype, size} & file binary into opaque SFT1 envelope
  5. POST /upload  ──(lookupId + encrypted.sft1)──▶  [Zero-Knowledge Server]
                                                      • Validates SFT1 header & quota
                                                      • Stores <random-uuid>.enc on disk
                                                      • Never sees key, filename, or plaintext

[Recipient Browser]
  6. Recipient enters 12-char key (and optional passphrase if protected)
  7. Browser locally derives lookupId = SHA-256("sft-v1-lookup:" + key)
  8. GET /download/:lookupId  ◀──(encrypted.sft1)──  [Zero-Knowledge Server]
                                                      • Atomically deletes index entry
                                                      • Overwrites & unlinks .enc file on disk
  9. Browser verifies GCM auth tag, decrypts filename & content locally, and saves file
```

---

## ✨ Key Features

- **Zero-Knowledge End-to-End Encryption**: Client-side `AES-256-GCM` encryption via Web Crypto API with optional 2-factor passphrase support.
- **Interactive Basketball Hoop Dropzone**: Animated drag-and-drop hoop with hover-ball physics, swish net animation, and real-time encryption + upload progress bar.
- **Segmented 12-Character Vault Key UX**: Crisp monospace key ticket (`XXXX-XXXX-XXXX`) with one-click copy on upload, and 12-slot segmented input with paste-anywhere support on download.
- **Multi-Language Support with SVG Flag Dropdown**: Clean select list with sharp inline SVG mini flags for **Türkçe (TR)**, **English (EN)**, and **Deutsch (DE)**.
- **Supported File Types (up to 100 MB)**:
  - **Images:** JPG, JPEG, PNG, GIF
  - **Documents:** PDF, DOC, DOCX, TXT
  - **Audio:** MP3, WAV
  - **Video:** MP4, MOV, AVI
- **Modern Brand-Aligned UI**: Built around the logo's glacier-teal (`#93C6D4`), deep slate-ink (`#1E2C36`), and ivory (`#F7FAF9`) palette.

---

## 🚀 Getting Started

### Prerequisites

- Node.js (v18 or higher recommended)
- npm (v8 or higher)

> **Important:** Browser Web Crypto API (`crypto.subtle`) requires a **Secure Context** (`https://` in production or `http://localhost` during local development).

### Local Installation & Run

1. **Clone the repository:**
   ```bash
   git clone https://github.com/ibrahimsezer/file_tranfer_web_interface.git
   cd file_tranfer_web_interface
   ```

2. **Install all dependencies and build client:**
   ```bash
   npm run build
   ```

3. **Run in production mode (serves built client + API on port 5000):**
   ```bash
   npm start
   ```
   Open `http://localhost:5000` in your browser.

4. **Or run in development mode (hot-reload frontend + backend separately):**
   ```bash
   # Terminal 1 - Backend (port 5000)
   cd server
   npm run dev

   # Terminal 2 - Frontend (port 5173)
   cd client
   npm run dev
   ```

### Deployment on Render (Web Service)

- **Service Type:** Web Service
- **Root Directory:** *(leave blank)*
- **Build Command:** `npm run build`
- **Start Command:** `npm start`

---

## 🔧 Usage

### Uploading a File
1. Click **Upload a File** from the home page or top navigation bar.
2. Click the dropzone or **drag and drop** a file into the animated basketball hoop.
3. *(Optional)* Enable **Add Extra Passphrase** for an additional second-factor secret.
4. Click **Encrypt, Upload & Generate Key** — your file is encrypted locally in your browser and uploaded as an opaque `.sft1` vault.
5. Copy the generated **12-character single-use code** (`XXXX-XXXX-XXXX`) and share it with the recipient.

### Downloading a File
1. Click **Download a File**.
2. Type or paste the **12-character code** into the segmented vault key slots.
3. Click **Unlock & Download File** (if protected with an extra passphrase, you will be prompted to decrypt it locally in memory).
4. Your browser verifies integrity, decrypts the original file locally, and saves it — while the server permanently wipes the encrypted vault.

---

## 🛠️ Tech Stack

### Frontend
- **React 18** + **Vite 5**
- **Tailwind CSS** + `@tailwindcss/forms`
- **Web Crypto API** (`AES-256-GCM`, `PBKDF2-SHA256`, `SHA-256`, `getRandomValues`)
- **i18next** & **react-i18next**
- **Axios** & **Heroicons**

### Backend
- **Node.js** + **Express**
- **Node `crypto`** (UUID storage naming & timing-safe protocol validation)
- **Multer** (streaming opaque `.enc` upload handling)
- **CORS** + custom security headers & sliding-window rate limiters

---

## 📁 Project Structure

```text
file_tranfer_web_interface/
├── client/
│   ├── public/
│   │   └── images/logo.png
│   ├── src/
│   │   ├── components/
│   │   │   ├── BasketballDropzone.jsx   # Animated drag-and-drop basketball hoop
│   │   │   ├── DownloadPage.jsx         # 12-slot vault key + local decryption UI
│   │   │   ├── LanguageSwitcher.jsx     # Custom SVG flag dropdown selector
│   │   │   └── UploadPage.jsx           # Client-side encryption + vault pass ticket
│   │   ├── translations/
│   │   │   ├── de.json
│   │   │   ├── en.json
│   │   │   └── tr.json
│   │   ├── utils/
│   │   │   └── crypto.js                # Zero-knowledge SFT1 AES-256-GCM module
│   │   ├── App.jsx
│   │   ├── config.js
│   │   ├── i18n.js
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── tailwind.config.js
├── server/
│   ├── index.js                         # Hardened zero-knowledge Express server
│   └── package.json
├── Dockerfile
├── build.sh
├── package.json
└── README.md
```

---

## 💻 API Endpoints

### `POST /upload`
- Accepts `multipart/form-data` with:
  - `lookupId`: 64-character lowercase hex (`SHA-256` of the transfer code)
  - `file`: `SFT1` AES-256-GCM encrypted binary blob (up to 100 MB + 64 KB envelope overhead)
- Validates protocol header, size limits, rate limits, and storage quotas.
- Returns `201 Created`: `{ "status": "stored", "expiresInSeconds": 3600 }`

### `GET /download/:lookupId`
- Accepts a 64-character hex `lookupId`.
- Atomically claims and removes the vault record before streaming the `application/octet-stream` encrypted blob.
- Securely overwrites and deletes the file from disk immediately upon stream completion or abort.
- Returns `404` if not found, expired, or already claimed; `429` if rate-limited.

---

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📝 License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

## 👤 Author

**Ibrahim Sezer**
- GitHub: [@ibrahimsezer](https://github.com/ibrahimsezer)
- LinkedIn: [ibrahim-sezer](https://www.linkedin.com/in/ibrahim-sezer/)
- Website: [ibrahimsezer.github.io](https://ibrahimsezer.github.io)
