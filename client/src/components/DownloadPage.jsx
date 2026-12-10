import { useState, useRef } from 'react';
import {
  ArrowDownTrayIcon,
  KeyIcon,
  ClipboardDocumentIcon,
  CheckCircleIcon,
  ExclamationTriangleIcon,
  ShieldCheckIcon,
} from '@heroicons/react/24/outline';
import { useTranslation } from 'react-i18next';
import axios from 'axios';
import { API_URL } from '../config';

const CODE_LENGTH = 8;

function DownloadPage() {
  const [slots, setSlots] = useState(Array(CODE_LENGTH).fill(''));
  const [message, setMessage] = useState('');
  const [statusType, setStatusType] = useState(null); // 'success' | 'error' | null
  const [loading, setLoading] = useState(false);
  const inputRefs = useRef([]);
  const { t } = useTranslation();

  const downloadCode = slots.join('').trim();

  const focusSlot = (index) => {
    const clamped = Math.max(0, Math.min(CODE_LENGTH - 1, index));
    inputRefs.current[clamped]?.focus();
  };

  const applyPastedString = (text, startIndex = 0) => {
    const cleaned = text.replace(/\s+/g, '').slice(0, CODE_LENGTH);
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
    const char = value.replace(/\s/g, '');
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
    setMessage('');
    setStatusType(null);
    focusSlot(0);
  };

  const handleDownload = async (e) => {
    e.preventDefault();
    if (!downloadCode) {
      setMessage(t('download.error.noCode'));
      setStatusType('error');
      focusSlot(0);
      return;
    }

    setLoading(true);
    setMessage('');
    setStatusType(null);

    try {
      const response = await axios.get(`${API_URL}/download/${downloadCode}`, {
        responseType: 'blob',
        headers: {
          Accept: '*/*',
        },
      });

      const contentDisposition = response.headers['content-disposition'];
      const contentType = response.headers['content-type'];

      let filename = 'downloaded-file';
      if (contentDisposition) {
        const utf8Match = contentDisposition.match(/filename\*=UTF-8''([^;]+)/i);
        const asciiMatch = contentDisposition.match(/filename="(.+?)"/);
        if (utf8Match) {
          filename = decodeURIComponent(utf8Match[1]);
        } else if (asciiMatch) {
          filename = asciiMatch[1];
        }
      }

      const blob = new Blob([response.data], { type: contentType });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();

      window.URL.revokeObjectURL(url);
      link.remove();

      setMessage(t('download.success'));
      setStatusType('success');
      setSlots(Array(CODE_LENGTH).fill(''));
    } catch (error) {
      console.error('Download error:', error);
      setStatusType('error');
      if (error.response?.status === 404) {
        setMessage(t('download.error.invalid'));
      } else {
        setMessage(t('download.error.generic'));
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
          <form onSubmit={handleDownload} className="p-6 sm:p-9 space-y-6">
            {/* Code Input Header */}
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

            {/* 8-Slot Vault Key Input */}
            <div className="rounded-2xl bg-ink-900 p-4 sm:p-6 shadow-badge">
              <div className="grid grid-cols-4 sm:grid-cols-8 gap-2 sm:gap-2.5">
                {slots.map((char, idx) => (
                  <input
                    key={idx}
                    id={`code-slot-${idx}`}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck="false"
                    maxLength={CODE_LENGTH}
                    value={char}
                    onChange={(e) => handleSlotChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    onPaste={(e) => handlePaste(idx, e)}
                    aria-label={`${t('download.form.label')} ${idx + 1}`}
                    placeholder="•"
                    className="h-12 sm:h-14 w-full text-center font-mono text-xl sm:text-2xl font-bold rounded-xl bg-ink-800/90 text-ivory placeholder-ink-500 border border-glacier-400/35 focus:border-glacier-300 focus:ring-2 focus:ring-glacier-300/40 focus:bg-ink-800 transition-all duration-150"
                  />
                ))}
              </div>
              <p className="mt-3.5 text-center text-xs text-glacier-200/90 flex items-center justify-center gap-1.5">
                <ShieldCheckIcon className="w-4 h-4 text-glacier-300 shrink-0" />
                <span>{t('download.caseSensitiveHint')}</span>
              </p>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={loading || !downloadCode}
              className={`w-full flex items-center justify-center gap-2.5 py-3.5 px-5 rounded-xl font-bold text-sm sm:text-base transition-all duration-200 ${
                loading || !downloadCode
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
                  <span>{t('download.downloading')}</span>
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
        </div>
      </div>
    </div>
  );
}

export default DownloadPage;
