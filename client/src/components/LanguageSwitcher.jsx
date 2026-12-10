import { useState, useRef, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon, CheckIcon } from '@heroicons/react/20/solid';

function FlagTR({ className = 'w-5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shadow-sm shrink-0`} aria-hidden="true">
      <rect width="24" height="16" fill="#E30A17" />
      <circle cx="9.6" cy="8" r="4.1" fill="#FFFFFF" />
      <circle cx="10.7" cy="8" r="3.25" fill="#E30A17" />
      <path
        fill="#FFFFFF"
        d="M15.4 6.1l.45 1.35h1.42l-1.15.83.44 1.35-1.16-.84-1.15.84.44-1.35-1.15-.83h1.42z"
      />
    </svg>
  );
}

function FlagEN({ className = 'w-5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shadow-sm shrink-0`} aria-hidden="true">
      <clipPath id="gb-clip">
        <rect width="24" height="16" rx="2" />
      </clipPath>
      <g clipPath="url(#gb-clip)">
        <rect width="24" height="16" fill="#012169" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
        <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.6" />
        <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="4.8" />
        <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="2.8" />
      </g>
    </svg>
  );
}

function FlagDE({ className = 'w-5 h-3.5' }) {
  return (
    <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shadow-sm shrink-0`} aria-hidden="true">
      <rect width="24" height="5.34" y="0" fill="#18181B" />
      <rect width="24" height="5.34" y="5.33" fill="#DD0000" />
      <rect width="24" height="5.34" y="10.66" fill="#FFCE00" />
    </svg>
  );
}

const languages = [
  { code: 'tr', name: 'Türkçe', short: 'TR', Flag: FlagTR },
  { code: 'en', name: 'English', short: 'EN', Flag: FlagEN },
  { code: 'de', name: 'Deutsch', short: 'DE', Flag: FlagDE },
];

function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const normalizedLang = (i18n.resolvedLanguage || i18n.language || 'en').slice(0, 2);
  const currentLang = languages.find((l) => l.code === normalizedLang) || languages[1];
  const CurrentFlag = currentLang.Flag;

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleEscape = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, []);

  const handleSelect = (code) => {
    i18n.changeLanguage(code);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block text-left">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select language"
        className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-ivory/95 hover:bg-white text-ink-900 border border-glacier-200 hover:border-glacier-400 shadow-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-glacier-400"
      >
        <CurrentFlag className="w-5 h-3.5" />
        <span className="text-sm font-semibold tracking-tight">{currentLang.name}</span>
        <ChevronDownIcon
          className={`w-4 h-4 text-ink-500 transition-transform duration-200 ${
            open ? 'rotate-180 text-ink-900' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label="Language options"
          className="absolute right-0 mt-2 w-44 rounded-xl bg-white/95 backdrop-blur-md border border-glacier-200 shadow-card py-1.5 z-50 origin-top-right"
        >
          {languages.map((lang) => {
            const FlagIcon = lang.Flag;
            const isSelected = lang.code === currentLang.code;
            return (
              <li key={lang.code} role="option" aria-selected={isSelected}>
                <button
                  type="button"
                  onClick={() => handleSelect(lang.code)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 text-sm transition-colors duration-150 ${
                    isSelected
                      ? 'bg-glacier-100/80 text-ink-900 font-semibold'
                      : 'text-ink-700 hover:bg-glacier-50 hover:text-ink-900 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <FlagIcon className="w-5 h-3.5" />
                    <span>{lang.name}</span>
                  </span>
                  {isSelected && <CheckIcon className="w-4 h-4 text-glacier-600" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default LanguageSwitcher;
