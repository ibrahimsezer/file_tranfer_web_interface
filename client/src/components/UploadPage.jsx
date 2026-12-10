import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import {
  ClipboardDocumentIcon,
  ClipboardDocumentCheckIcon,
  ShieldCheckIcon,
  ClockIcon,
  ArrowPathIcon,
  ArrowUpTrayIcon,
  ExclamationTriangleIcon,
  LockClosedIcon,
  EyeIcon,
  EyeSlashIcon,
} from '@heroicons/react/24/outline';
import { API_URL } from '../config';
import BasketballDropzone from './BasketballDropzone';
import {
  isWebCryptoSupported,
  generateTransferCode,
  formatTransferCode,
  deriveLookupId,
  encryptFilePackage,
} from '../utils/crypto';

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100MB

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.pdf',
  '.doc',
  '.docx',
  '.txt',
  '.mp3',
  '.wav',
  '.mp4',
  '.mov',
  '.avi',
]);

function isAllowedFile(file) {
  const name = (file?.name || '').toLowerCase();
  const dotIdx = name.lastIndexOf('.');
  const ext = dotIdx !== -1 ? name.slice(dotIdx) : '';
  return ALLOWED_EXTENSIONS.has(ext);
}

function UploadPage() {
  const [file, setFile] = useState(null);
  const [code, setCode] = useState('');
  const [usePassphrase, setUsePassphrase] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [usedPassphraseForCode, setUsedPassphraseForCode] = useState(false);
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [stage, setStage] = useState('idle'); // 'idle' | 'encrypting' | 'uploading'
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const { t } = useTranslation();

  const loading = stage !== 'idle';

  const handleFileSelect = (selectedFile) => {
    if (!isAllowedFile(selectedFile)) {
      setMessage(t('upload.error.invalidType'));
      setIsError(true);
      setFile(null);
      return;
    }
    if (selectedFile.size > MAX_FILE_SIZE) {
      setMessage(t('upload.error.tooLarge'));
      setIsError(true);
      setFile(null);
      return;
    }
    setFile(selectedFile);
    setMessage('');
    setIsError(false);
  };

  const handleClearFile = () => {
    setFile(null);
    setMessage('');
    setIsError(false);
  };

  const handleReset = () => {
    setFile(null);
    setCode('');
    setUsePassphrase(false);
    setPassphrase('');
    setShowPassphrase(false);
    setUsedPassphraseForCode(false);
    setMessage('');
    setIsError(false);
    setStage('idle');
    setProgress(0);
    setCopied(false);
  };

  const formattedCode = formatTransferCode(code);
  const codeGroups = code ? [code.slice(0, 4), code.slice(4, 8), code.slice(8, 12)] : [];

  const handleCopyCode = async () => {
    if (!formattedCode) return;
    try {
      await navigator.clipboard.writeText(formattedCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = formattedCode;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      textarea.remove();
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!file) {
      setMessage(t('upload.error.noFile'));
      setIsError(true);
      return;
    }

    if (!isWebCryptoSupported()) {
      setMessage(t('upload.error.cryptoUnavailable'));
      setIsError(true);
      return;
    }

    if (usePassphrase && passphrase.trim().length < 4) {
      setMessage(t('upload.error.shortPassphrase'));
      setIsError(true);
      return;
    }

    setStage('encrypting');
    setProgress(0);
    setMessage('');
    setIsError(false);

    try {
      // 1. Generate high-entropy 12-char transfer code locally (never sent to server)
      const transferCode = generateTransferCode();
      const activePassphrase = usePassphrase ? passphrase.trim() : '';

      // 2. Derive one-way SHA-256 lookupId for server indexing
      const lookupId = await deriveLookupId(transferCode);

      // 3. Encrypt file metadata + binary locally with AES-256-GCM (PBKDF2-SHA256)
      const encryptedBlob = await encryptFilePackage(file, transferCode, activePassphrase);

      // 4. Upload ONLY the opaque encrypted blob and one-way lookupId
      setStage('uploading');
      const formData = new FormData();
      formData.append('lookupId', lookupId);
      formData.append('file', encryptedBlob, 'encrypted.sft1');

      await axios.post(`${API_URL}/upload`, formData, {
        headers: {
          Accept: 'application/json',
        },
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round(
              (progressEvent.loaded * 100) / progressEvent.total
            );
            setProgress(percentCompleted);
          }
        },
      });

      setCode(transferCode);
      setUsedPassphraseForCode(activePassphrase.length > 0);
      setPassphrase('');
      setMessage(t('upload.success'));
      setIsError(false);
    } catch (error) {
      console.error('Upload error:', error);
      setIsError(true);
      if (error.message === 'CRYPTO_UNAVAILABLE') {
        setMessage(t('upload.error.cryptoUnavailable'));
      } else if (error.response?.status === 429) {
        setMessage(t('upload.error.rateLimited'));
      } else if (error.code === 'ERR_NETWORK') {
        setMessage(t('upload.error.serverError'));
      } else {
        setMessage(
          error.response?.data?.error || `Error uploading file: ${error.message}`
        );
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
            <LockClosedIcon className="w-4 h-4 text-glacier-600" />
            <span>{t('upload.badge')}</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-ink-900 tracking-tight">
            {t('upload.title')}
          </h1>
          <p className="mt-2.5 text-base sm:text-lg text-ink-600">
            {t('upload.subtitle')}
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-ivory/95 backdrop-blur-md rounded-3xl border border-glacier-200/90 shadow-card overflow-hidden">
          {code ? (
            /* Vault Pass / Zero-Knowledge 12-Char Ticket */
            <div className="p-6 sm:p-9 space-y-6">
              <div className="text-center space-y-2">
                <div className="mx-auto w-14 h-14 rounded-2xl bg-glacier-100 border border-glacier-300 flex items-center justify-center text-glacier-700 shadow-sm">
                  <ShieldCheckIcon className="w-8 h-8" />
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-ink-900">
                  {t('upload.codeReadyTitle')}
                </h2>
                <p className="text-sm text-ink-600 max-w-md mx-auto">
                  {message}
                </p>
              </div>

              {/* Ticket Container */}
              <div className="relative rounded-2xl bg-ink-900 text-ivory p-5 sm:p-7 shadow-badge overflow-hidden">
                <div
                  className="pointer-events-none absolute -right-12 -top-12 w-44 h-44 rounded-full bg-glacier-400/15 blur-2xl"
                  aria-hidden="true"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs uppercase tracking-widest text-glacier-300 font-semibold mb-4">
                  <span className="inline-flex items-center gap-1.5">
                    <LockClosedIcon className="w-3.5 h-3.5" />
                    {t('upload.code')}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-rim-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-rim-400 animate-pulse" />
                    {t('upload.singleUseTag')}
                  </span>
                </div>

                {/* 3 Groups of 4 Monospace Character Tiles */}
                <div
                  className="flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-2 my-3"
                  aria-label={`${t('upload.code')}: ${formattedCode}`}
                >
                  {codeGroups.map((group, groupIdx) => (
                    <div key={groupIdx} className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1.5">
                        {group.split('').map((char, charIdx) => {
                          const globalIdx = groupIdx * 4 + charIdx;
                          return (
                            <div
                              key={`${char}-${globalIdx}`}
                              style={{ animationDelay: `${globalIdx * 35}ms` }}
                              className="animate-tile-pop flex items-center justify-center w-10 h-12 sm:w-10 sm:h-13 rounded-xl bg-ink-800/95 border border-glacier-400/35 font-mono text-lg sm:text-xl font-bold text-ivory shadow-inner select-all"
                            >
                              {char}
                            </div>
                          );
                        })}
                      </div>
                      {groupIdx < 2 && (
                        <span className="hidden sm:inline-block text-glacier-400/60 font-mono font-bold px-0.5 select-none">
                          -
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Security Pills */}
                <div className="mt-4 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[11px] font-medium">
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-ink-800 border border-glacier-400/25 text-glacier-200">
                    <ShieldCheckIcon className="w-3.5 h-3.5 text-glacier-300" />
                    AES-256-GCM E2EE
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-ink-800 border border-glacier-400/25 text-glacier-200">
                    <ClockIcon className="w-3.5 h-3.5 text-glacier-300" />
                    {t('upload.expiresHint')}
                  </span>
                  {usedPassphraseForCode && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rim-500/20 border border-rim-400/40 text-rim-400">
                      <LockClosedIcon className="w-3.5 h-3.5" />
                      {t('upload.passphraseProtectedTag')}
                    </span>
                  )}
                </div>

                {/* Copy Action */}
                <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-ink-700/80">
                  <p className="text-xs text-glacier-200/80 text-center sm:text-left">
                    {t('upload.zeroKnowledgeNote')}
                  </p>

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className={`w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 ${
                      copied
                        ? 'bg-glacier-400 text-ink-950 shadow-sm'
                        : 'bg-ivory text-ink-900 hover:bg-glacier-100'
                    }`}
                  >
                    {copied ? (
                      <>
                        <ClipboardDocumentCheckIcon className="w-5 h-5" />
                        <span>{t('upload.copied')}</span>
                      </>
                    ) : (
                      <>
                        <ClipboardDocumentIcon className="w-5 h-5" />
                        <span>{t('upload.copyCode')}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Upload Another */}
              <button
                type="button"
                onClick={handleReset}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-glacier-300 bg-white hover:bg-glacier-50 text-ink-800 font-semibold text-sm transition-colors duration-200"
              >
                <ArrowPathIcon className="w-4 h-4" />
                <span>{t('upload.uploadAnother')}</span>
              </button>
            </div>
          ) : (
            /* Upload Form with Animated Basketball Hoop */
            <form onSubmit={handleUpload} className="p-5 sm:p-8 space-y-5">
              <BasketballDropzone
                file={file}
                onFileSelect={handleFileSelect}
                onClearFile={handleClearFile}
                disabled={loading}
              />

              {/* Optional Extra Passphrase (2-Factor E2EE) */}
              <div className="rounded-2xl border border-glacier-200 bg-glacier-50/60 p-4 transition-colors">
                <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
                  <span className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-lg bg-white border border-glacier-200 flex items-center justify-center text-glacier-700 shrink-0">
                      <LockClosedIcon className="w-4 h-4" />
                    </span>
                    <span>
                      <span className="block text-sm font-bold text-ink-900">
                        {t('upload.passphraseToggle')}
                      </span>
                      <span className="block text-xs text-ink-500">
                        {t('upload.passphraseHint')}
                      </span>
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    checked={usePassphrase}
                    disabled={loading}
                    onChange={(e) => {
                      setUsePassphrase(e.target.checked);
                      if (!e.target.checked) setPassphrase('');
                    }}
                    className="h-5 w-5 rounded border-glacier-300 text-ink-900 focus:ring-glacier-400 cursor-pointer"
                  />
                </label>

                {usePassphrase && (
                  <div className="mt-3.5 relative animate-tile-pop">
                    <input
                      type={showPassphrase ? 'text' : 'password'}
                      value={passphrase}
                      disabled={loading}
                      onChange={(e) => setPassphrase(e.target.value)}
                      placeholder={t('upload.passphrasePlaceholder')}
                      autoComplete="new-password"
                      className="w-full pr-11 rounded-xl border-glacier-300 bg-white text-ink-900 placeholder-ink-400 text-sm focus:border-ink-900 focus:ring-glacier-300"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassphrase((prev) => !prev)}
                      aria-label="Toggle passphrase visibility"
                      className="absolute inset-y-0 right-0 px-3.5 flex items-center text-ink-500 hover:text-ink-900"
                    >
                      {showPassphrase ? (
                        <EyeSlashIcon className="w-4 h-4" />
                      ) : (
                        <EyeIcon className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Live Encrypting / Uploading Progress Bar */}
              {loading && (
                <div className="space-y-2 animate-tile-pop">
                  <div className="flex items-center justify-between text-xs font-semibold text-ink-700">
                    <span className="inline-flex items-center gap-1.5">
                      <LockClosedIcon className="w-3.5 h-3.5 text-glacier-600 animate-pulse" />
                      {stage === 'encrypting'
                        ? t('upload.encrypting')
                        : t('upload.uploading')}
                    </span>
                    <span className="font-mono text-glacier-700">
                      {stage === 'encrypting' ? 'AES-256-GCM' : `${progress}%`}
                    </span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-glacier-100 overflow-hidden border border-glacier-200">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r from-ink-900 via-glacier-600 to-rim-500 transition-all duration-200 ${
                        stage === 'encrypting' ? 'animate-pulse' : ''
                      }`}
                      style={{
                        width:
                          stage === 'encrypting' ? '38%' : `${Math.max(progress, 8)}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading || !file}
                className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl font-bold text-sm sm:text-base transition-all duration-200 shadow-sm ${
                  loading || !file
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
                      {stage === 'encrypting'
                        ? t('upload.encrypting')
                        : t('upload.uploading')}
                    </span>
                  </>
                ) : (
                  <>
                    <ArrowUpTrayIcon className="w-5 h-5" />
                    <span>{t('upload.button')}</span>
                  </>
                )}
              </button>

              {/* Zero-Knowledge Assurance Footer Line */}
              <p className="text-center text-xs text-ink-500 flex items-center justify-center gap-1.5">
                <ShieldCheckIcon className="w-4 h-4 text-glacier-600 shrink-0" />
                <span>{t('upload.clientSideEncryptionNote')}</span>
              </p>

              {/* Error / Status Message */}
              {message && (
                <div
                  className={`flex items-start gap-3 p-4 rounded-xl border text-sm ${
                    isError
                      ? 'bg-red-50/90 border-red-200 text-red-800'
                      : 'bg-glacier-50 border-glacier-200 text-ink-800'
                  }`}
                >
                  {isError && (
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

export default UploadPage;
