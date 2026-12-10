import { useState, useRef } from 'react';
import {
  ArrowDownTrayIcon,
  KeyIcon,
  ClipboardDocumentIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
  LockClosedIcon,
  EyeIcon,
  EyeSlashIcon,
} from '@heroicons/react/24/outline';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { API_URL } from '../config';
import {
  CODE_LENGTH,
  isWebCryptoSupported,
  normalizeTransferCode,
  deriveLookupId,
  inspectEncryptedPackage,
  decryptFilePackage,
} from '../utils/crypto';

const SLOT_GROUPS = [
  [0, 1, 2, 3],
  [4, 5, 6, 7],
  [8, 9, 10, 11],
];

function DownloadPage() {
  const [slots, setSlots] = useState(Array(CODE_LENGTH).fill(''));
  const [pendingVault, setPendingVault] = useState(null); // { buffer, code } when passphrase is required
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [message, setMessage] = useState('');
  const [statusType, setStatusType] = useState(null); // 'success' | 'error' | null
  const [stage, setStage] = useState('idle'); // 'idle' | 'downloading' | 'decrypting'
  const inputRefs = useRef([]);
  const { t } = useTranslation();

  const loading = stage !== 'idle';
  const downloadCode = slots.join('').trim();

  const focusSlot = (index) => {
    const clamped = Math.max(0, Math.min(CODE_LENGTH - 1, index));
    inputRefs.current[clamped]?.focus();
  };

  const applyPastedString = (text, startIndex = 0) => {
    const cleaned = normalizeTransferCode(text).slice(0, CODE_LENGTH);
    if (!cleaned) return;
    const next = [...slots];
    if (cleaned.length >= CODE_LENGTH || startIndex === 0) {
      for (let i = 0; i < CODE_LENGTH; i++) {
        next[i] = cleaned[i] || '';
      }
      setSlots(next);
      focusSlot(Math.min(cleaned.length, CODE_LENGTH - 1));
    } else {
      for (let i = 0; i < cleaned.length && startIndex + i < CODE_LENGTH; i++) {
        next[startIndex + i] = cleaned[i];
      }
      setSlots(next);
      focusSlot(Math.min(startIndex + cleaned.length, CODE_LENGTH - 1));
    }
    setMessage('');
    setStatusType(null);
  };

  const handleSlotChange = (index, value) => {
    if (value.length > 1) {
      applyPastedString(value, index);
      return;
    }
    const char = normalizeTransferCode(value);
    const next = [...slots];
    next[index] = char;
    setSlots(next);
    setMessage('');
    setStatusType(null);
    if (char && index < CODE_LENGTH - 1) {
      focusSlot(index + 1);
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace') {
      if (slots[index]) {
        const next = [...slots];
        next[index] = '';
        setSlots(next);
      } else if (index > 0) {
        const next = [...slots];
        next[index - 1] = '';
        setSlots(next);
        focusSlot(index - 1);
      }
      e.preventDefault();
    } else if (e.key === 'ArrowLeft' && index > 0) {
      focusSlot(index - 1);
    } else if (e.key === 'ArrowRight' && index < CODE_LENGTH - 1) {
      focusSlot(index + 1);
    }
  };

  const handlePaste = (index, e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    applyPastedString(pasted, index);
  };

  const handlePasteButton = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        applyPastedString(text, 0);
      }
    } catch {
      focusSlot(0);
    }
  };

  const handleClear = () => {
    setSlots(Array(CODE_LENGTH).fill(''));
    setPendingVault(null);
    setPassphrase('');
    setMessage('');
    setStatusType(null);
    focusSlot(0);
  };

  const triggerBrowserDownload = (blob, filename) => {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    window.URL.revokeObjectURL(url);
    link.remove();
  };

  const decryptAndSave = async (arrayBuffer, code, activePassphrase = '') => {
    setStage('decrypting');
    const decrypted = await decryptFilePackage(arrayBuffer, code, activePassphrase);
    triggerBrowserDownload(decrypted.blob, decrypted.filename);
    setPendingVault(null);
    setPassphrase('');
    setShowPassphrase(false);
    setSlots(Array(CODE_LENGTH).fill(''));
    setMessage(t('download.success'));
    setStatusType('success');
  };

  const handleUnlockPassphrase = async (e) => {
    e.preventDefault();
    if (!pendingVault) return;
    if (!passphrase.trim()) {
      setMessage(t('download.error.noPassphrase'));
      setStatusType('error');
      return;
    }

    setMessage('');
    setStatusType(null);
    try {
      await decryptAndSave(pendingVault.buffer, pendingVault.code, passphrase);
    } catch {
      setStatusType('error');
      setMessage(t('download.error.wrongPassphrase'));
    }
    setStage('idle');
  };

  const handleDownload = async (e) => {
    e.preventDefault();
    if (downloadCode.length < CODE_LENGTH) {
      setMessage(t('download.error.noCode'));
      setStatusType('error');
      focusSlot(Math.min(downloadCode.length, CODE_LENGTH - 1));
      return;
    }

    if (!isWebCryptoSupported()) {
      setMessage(t('upload.error.cryptoUnavailable'));
      setStatusType('error');
      return;
    }

    setStage('downloading');
    setMessage('');
    setStatusType(null);

    try {
      // 1. Compute one-way SHA-256 lookupId locally — raw code never leaves the browser
      const lookupId = await deriveLookupId(downloadCode);

      // 2. Atomically fetch & burn the encrypted SFT1 vault from the server
      const response = await axios.get(`${API_URL}/download/${lookupId}`, {
        responseType: 'arraybuffer',
        headers: {
          Accept: 'application/octet-stream',
        },
      });

      const encryptedBuffer = response.data;
      const { requiresPassphrase } = inspectEncryptedPackage(encryptedBuffer);

      if (requiresPassphrase) {
        // Hold encrypted blob in memory so the user can enter the passphrase safely
        setPendingVault({ buffer: encryptedBuffer, code: downloadCode });
        setStage('idle');
        return;
      }

      // 3. Decrypt & verify AES-256-GCM integrity locally in browser
      await decryptAndSave(encryptedBuffer, downloadCode, '');
    } catch (error) {
      console.error('Download error:', error);
      setStatusType('error');
      if (error.response?.status === 404) {
        setMessage(t('download.error.invalid'));
      } else if (error.response?.status === 429) {
        setMessage(t('download.error.rateLimited'));
      } else if (error.message === 'DECRYPTION_FAILED' || error.message === 'INVALID_PACKAGE') {
        setMessage(t('download.error.integrityFailed'));
      } else {
        setMessage(t('download.error.generic'));
      }
    }
    setStage('idle');
  };

  return (
    <div className="flex-grow w-full py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-ivory/90 border border-glacier-200 text-xs font-semibold text-ink-700 shadow-sm mb-4">
            <KeyIcon className="w-4 h-4 text-glacier-600" />
            <span>{t('download.badge')}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-ink-900 tracking-tight">
            {t('download.title')}
          </h1>
          <p className="mt-2.5 text-base sm:text-lg text-ink-600">
            {t('download.subtitle')}
          </p>
        </div>

        {/* Vault Card */}
        <div className="bg-ivory/95 backdrop-blur-md rounded-3xl border border-glacier-200/90 shadow-card overflow-hidden">
          {pendingVault ? (
            /* Step 2: Local Passphrase Unlock (file already fetched & burned on server) */
            <form onSubmit={handleUnlockPassphrase} className="p-6 sm:p-9 space-y-6">
              <div className="text-center space-y-2">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-ink-900 text-glacier-300 flex items-center justify-center shadow-badge">
                  <LockClosedIcon className="w-7 h-7" />
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-ink-900">
                  {t('download.passphraseRequiredTitle')}
                </h2>
                <p className="text-sm text-ink-600 max-w-md mx-auto">
                  {t('download.passphraseRequiredHint')}
                </p>
              </div>

              <div className="relative">
                <input
                  type={showPassphrase ? 'text' : 'password'}
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder={t('upload.passphrasePlaceholder')}
                  autoFocus
                  className="w-full pr-11 py-3.5 rounded-xl border-glacier-300 bg-white text-ink-900 placeholder-ink-400 text-base focus:border-ink-900 focus:ring-glacier-300"
                />
                <button
                  type="button"
                  onClick={() => setShowPassphrase((prev) => !prev)}
                  aria-label="Toggle passphrase visibility"
                  className="absolute inset-y-0 right-0 px-3.5 flex items-center text-ink-500 hover:text-ink-900"
                >
                  {showPassphrase ? (
                    <EyeSlashIcon className="w-5 h-5" />
                  ) : (
                    <EyeIcon className="w-5 h-5" />
                  )}
                </button>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  disabled={loading || !passphrase.trim()}
                  className={`flex-1 flex items-center justify-center gap-2 py-3.5 px-5 rounded-xl font-bold text-sm sm:text-base transition-all ${
                    loading || !passphrase.trim()
                      ? 'bg-glacier-200 text-ink-500 cursor-not-allowed'
                      : 'bg-ink-900 hover:bg-ink-800 text-ivory shadow-badge'
                  }`}
                >
                  <ArrowDownTrayIcon className="w-5 h-5" />
                  <span>
                    {stage === 'decrypting'
                      ? t('download.decrypting')
                      : t('download.unlockPassphraseButton')}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="py-3.5 px-4 rounded-xl border border-glacier-300 bg-white hover:bg-glacier-50 text-ink-700 font-semibold text-sm transition-colors"
                >
                  {t('download.cancel')}
                </button>
              </div>

              {message && (
                <div className="flex items-start gap-3 p-4 rounded-xl border bg-red-50/90 border-red-200 text-red-800 text-sm animate-tile-pop">
                  <ExclamationTriangleIcon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <p className="font-medium">{message}</p>
                </div>
              )}
            </form>
          ) : (
            /* Step 1: 12-Character Vault Key Input */
            <form onSubmit={handleDownload} className="p-6 sm:p-9 space-y-6">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="code-slot-0"
                  className="text-xs sm:text-sm font-bold uppercase tracking-wider text-ink-700"
                >
                  {t('download.form.label')}
                </label>
                <div className="flex items-center gap-2">
                  {downloadCode && (
                    <button
                      type="button"
                      onClick={handleClear}
                      className="text-xs font-semibold text-ink-500 hover:text-ink-900 px-2 py-1 rounded-lg transition-colors"
                    >
                      {t('download.clear')}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handlePasteButton}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-glacier-100 hover:bg-glacier-200 text-ink-800 text-xs font-semibold transition-colors"
                  >
                    <ClipboardDocumentIcon className="w-3.5 h-3.5" />
                    <span>{t('download.paste')}</span>
                  </button>
                </div>
              </div>

              {/* 3 Groups of 4 Vault Key Input */}
              <div className="rounded-2xl bg-ink-900 p-4 sm:p-6 shadow-badge">
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-1.5">
                  {SLOT_GROUPS.map((group, groupIdx) => (
                    <div key={groupIdx} className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1.5">
                        {group.map((slotIdx) => (
                          <input
                            key={slotIdx}
                            id={`code-slot-${slotIdx}`}
                            ref={(el) => {
                              inputRefs.current[slotIdx] = el;
                            }}
                            type="text"
                            inputMode="text"
                            autoComplete="off"
                            autoCorrect="off"
                            spellCheck="false"
                            maxLength={CODE_LENGTH + 2}
                            value={slots[slotIdx]}
                            onChange={(e) => handleSlotChange(slotIdx, e.target.value)}
                            onKeyDown={(e) => handleKeyDown(slotIdx, e)}
                            onPaste={(e) => handlePaste(slotIdx, e)}
                            aria-label={`${t('download.form.label')} ${slotIdx + 1}`}
                            placeholder="•"
                            className="w-10 h-12 sm:w-10 sm:h-13 p-0 text-center font-mono text-lg sm:text-xl font-bold rounded-xl bg-ink-800/90 text-ivory placeholder-ink-500 border border-glacier-400/35 focus:border-glacier-300 focus:ring-2 focus:ring-glacier-300/40 focus:bg-ink-800 transition-all duration-150"
                          />
                        ))}
                      </div>
                      {groupIdx < 2 && (
                        <span className="hidden sm:inline-block text-glacier-400/60 font-mono font-bold px-0.5 select-none">
                          -
                        </span>
                      )}
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-center text-xs text-glacier-200/90 flex items-center justify-center gap-1.5">
                  <ShieldCheckIcon className="w-4 h-4 text-glacier-300 shrink-0" />
                  <span>{t('download.caseSensitiveHint')}</span>
                </p>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || downloadCode.length < CODE_LENGTH}
                className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl font-bold text-sm sm:text-base transition-all duration-200 ${
                  loading || downloadCode.length < CODE_LENGTH
                    ? 'bg-glacier-200 text-ink-500 cursor-not-allowed'
                    : 'bg-ink-900 hover:bg-ink-800 active:scale-[0.99] text-ivory shadow-badge'
                }`}
              >
                {loading ? (
                  <>
                    <svg
                      className="animate-spin h-5 w-5 text-ivory"
                      xmlns="http://www.w3.org/2000/svg"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                      />
                    </svg>
                    <span>
                      {stage === 'decrypting'
                        ? t('download.decrypting')
                        : t('download.downloading')}
                    </span>
                  </>
                ) : (
                  <>
                    <ArrowDownTrayIcon className="w-5 h-5" />
                    <span>{t('download.button')}</span>
                  </>
                )}
              </button>

              {/* Feedback Banner */}
              {message && (
                <div
                  className={`flex items-start gap-3 p-4 rounded-xl border text-sm animate-tile-pop ${
                    statusType === 'success'
                      ? 'bg-glacier-50 border-glacier-300 text-ink-900'
                      : 'bg-red-50/90 border-red-200 text-red-800'
                  }`}
                >
                  {statusType === 'success' ? (
                    <CheckCircleIcon className="w-5 h-5 text-glacier-600 shrink-0 mt-0.5" />
                  ) : (
                    <ExclamationTriangleIcon className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  )}
                  <p className="font-medium">{message}</p>
                </div>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

export default DownloadPage;
