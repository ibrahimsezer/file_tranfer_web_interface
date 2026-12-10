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
} from '@heroicons/react/24/outline';
import { API_URL } from '../config';
import BasketballDropzone from './BasketballDropzone';

function UploadPage() {
  const [file, setFile] = useState(null);
  const [code, setCode] = useState('');
  const [message, setMessage] = useState('');
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [copied, setCopied] = useState(false);
  const { t } = useTranslation();

  const handleFileSelect = (selectedFile) => {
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
    setMessage('');
    setIsError(false);
    setProgress(0);
    setCopied(false);
  };

  const handleCopyCode = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback for older browsers
      const textarea = document.createElement('textarea');
      textarea.value = code;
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

    setLoading(true);
    setProgress(0);
    setMessage('');
    setIsError(false);

    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post(`${API_URL}/upload`, formData, {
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
      setCode(response.data.code);
      setMessage(t('upload.success'));
      setIsError(false);
    } catch (error) {
      console.error('Upload error:', error);
      setIsError(true);
      if (error.code === 'ERR_NETWORK') {
        setMessage(t('upload.error.serverError'));
      } else {
        setMessage(
          error.response?.data?.error || `Error uploading file: ${error.message}`
        );
      }
    }
    setLoading(false);
  };

  return (
    <div className="flex-grow w-full py-8 sm:py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-ivory/90 border border-glacier-200 text-xs font-semibold text-ink-700 shadow-sm mb-4">
            <ShieldCheckIcon className="w-4 h-4 text-glacier-600" />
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
            /* Vault Pass / Single-Use Code Ticket */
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
                {/* Subtle Diagonal Accent */}
                <div
                  className="pointer-events-none absolute -right-12 -top-12 w-40 h-40 rounded-full bg-glacier-400/15 blur-2xl"
                  aria-hidden="true"
                />

                <div className="flex items-center justify-between text-xs uppercase tracking-widest text-glacier-300 font-semibold mb-4">
                  <span>{t('upload.code')}</span>
                  <span className="inline-flex items-center gap-1.5 text-rim-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-rim-400 animate-pulse" />
                    {t('upload.singleUseTag')}
                  </span>
                </div>

                {/* Segmented Character Tiles */}
                <div
                  className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-2.5 my-2"
                  aria-label={`${t('upload.code')}: ${code}`}
                >
                  {code.split('').map((char, idx) => (
                    <div
                      key={`${char}-${idx}`}
                      style={{ animationDelay: `${idx * 45}ms` }}
                      className="animate-tile-pop flex items-center justify-center h-12 sm:h-14 rounded-xl bg-ink-800/90 border border-glacier-400/35 font-mono text-xl sm:text-2xl font-bold text-ivory shadow-inner select-all"
                    >
                      {char}
                    </div>
                  ))}
                </div>

                {/* Copy Action */}
                <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-ink-700/80">
                  <div className="flex items-center gap-4 text-xs text-glacier-200">
                    <span className="inline-flex items-center gap-1.5">
                      <ClockIcon className="w-4 h-4 text-glacier-300" />
                      {t('upload.expiresHint')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 ${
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

              {/* Live Upload Progress Bar */}
              {loading && (
                <div className="space-y-2 animate-tile-pop">
                  <div className="flex items-center justify-between text-xs font-semibold text-ink-700">
                    <span>{t('upload.uploading')}</span>
                    <span className="font-mono text-glacier-700">{progress}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-glacier-100 overflow-hidden border border-glacier-200">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-ink-900 via-glacier-600 to-rim-500 transition-all duration-200"
                      style={{ width: `${Math.max(progress, 6)}%` }}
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
                    <span>{t('upload.uploading')}</span>
                  </>
                ) : (
                  <>
                    <ArrowUpTrayIcon className="w-5 h-5" />
                    <span>{t('upload.button')}</span>
                  </>
                )}
              </button>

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
