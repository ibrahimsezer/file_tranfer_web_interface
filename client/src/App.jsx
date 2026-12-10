import { useState } from 'react';
import {
  CloudArrowUpIcon,
  ArrowDownTrayIcon,
  ShieldCheckIcon,
  ClockIcon,
  BoltIcon,
  ArrowRightIcon,
} from '@heroicons/react/24/outline';
import { useTranslation } from 'react-i18next';
import UploadPage from './components/UploadPage';
import DownloadPage from './components/DownloadPage';
import LanguageSwitcher from './components/LanguageSwitcher';

function Navbar({ currentPage, setCurrentPage }) {
  const { t } = useTranslation();

  return (
    <header className="sticky top-0 z-40 w-full bg-ivory/80 backdrop-blur-md border-b border-glacier-200/80">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
        {/* Brand */}
        <button
          type="button"
          onClick={() => setCurrentPage('home')}
          className="flex items-center gap-3 group focus:outline-none"
        >
          <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden ring-2 ring-ink-900/90 shadow-sm bg-glacier-300 shrink-0 transition-transform duration-200 group-hover:scale-105">
            <img
              src="/images/logo.png"
              alt="Secure File Transfer"
              className="w-full h-full object-cover scale-[1.35]"
            />
          </div>
          <div className="text-left hidden xs:block sm:block">
            <span className="block text-sm sm:text-base font-extrabold tracking-tight text-ink-900 leading-tight">
              {t('common.title')}
            </span>
            <span className="block text-[11px] font-semibold uppercase tracking-widest text-glacier-600">
              {t('common.tagline')}
            </span>
          </div>
        </button>

        {/* Center Mode Switcher */}
        <nav
          aria-label="Primary"
          className="hidden md:flex items-center p-1 rounded-xl bg-glacier-100/80 border border-glacier-200"
        >
          <button
            type="button"
            onClick={() => setCurrentPage('home')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
              currentPage === 'home'
                ? 'bg-ink-900 text-ivory shadow-sm'
                : 'text-ink-700 hover:text-ink-900'
            }`}
          >
            {t('common.nav.home')}
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('upload')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
              currentPage === 'upload'
                ? 'bg-ink-900 text-ivory shadow-sm'
                : 'text-ink-700 hover:text-ink-900'
            }`}
          >
            {t('home.upload.title')}
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage('download')}
            className={`px-4 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
              currentPage === 'download'
                ? 'bg-ink-900 text-ivory shadow-sm'
                : 'text-ink-700 hover:text-ink-900'
            }`}
          >
            {t('home.download.title')}
          </button>
        </nav>

        {/* Language Dropdown */}
        <LanguageSwitcher />
      </div>

      {/* Mobile Mode Bar */}
      {currentPage !== 'home' && (
        <div className="md:hidden border-t border-glacier-200/70 bg-ivory/90 px-4 py-2 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage('home')}
            className="text-xs font-semibold text-ink-700 hover:text-ink-900"
          >
            {t('common.backToHome')}
          </button>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setCurrentPage('upload')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                currentPage === 'upload'
                  ? 'bg-ink-900 text-ivory'
                  : 'bg-glacier-100 text-ink-700'
              }`}
            >
              {t('home.upload.title')}
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage('download')}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                currentPage === 'download'
                  ? 'bg-ink-900 text-ivory'
                  : 'bg-glacier-100 text-ink-700'
              }`}
            >
              {t('home.download.title')}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}

function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="w-full bg-ivory/75 backdrop-blur-md border-t border-glacier-200/80 mt-auto">
      <div className="max-w-6xl mx-auto py-6 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-ink-600 text-sm font-medium">
            © {new Date().getFullYear()} Ibrahim Sezer. {t('common.footer.rights')}
          </p>
          <div className="flex items-center space-x-5">
            <a
              href="https://github.com/ibrahimsezer"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink-600 hover:text-ink-900 transition-colors duration-200"
            >
              <span className="sr-only">GitHub</span>
              <svg className="h-5 w-5 sm:h-6 sm:w-6" fill="currentColor" viewBox="0 0 24 24">
                <path
                  fillRule="evenodd"
                  d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.531 1.032 1.531 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
                  clipRule="evenodd"
                />
              </svg>
            </a>
            <a
              href="https://www.linkedin.com/in/ibrahim-sezer/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink-600 hover:text-ink-900 transition-colors duration-200"
            >
              <span className="sr-only">LinkedIn</span>
              <svg className="h-5 w-5 sm:h-6 sm:w-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
              </svg>
            </a>
            <a
              href="https://ibrahimsezer.github.io"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink-600 hover:text-ink-900 transition-colors duration-200"
            >
              <span className="sr-only">Website</span>
              <svg className="h-5 w-5 sm:h-6 sm:w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"
                />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function App() {
  const [currentPage, setCurrentPage] = useState('home');
  const { t } = useTranslation();

  const renderHome = () => (
    <main className="flex-grow w-full py-10 sm:py-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        {/* Hero */}
        <div className="text-center mb-12 sm:mb-14">
          <div className="mx-auto mb-6 w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden ring-4 ring-ink-900 shadow-badge bg-glacier-300 animate-subtle-float">
            <img
              src="/images/logo.png"
              alt="Secure File Transfer Logo"
              className="w-full h-full object-cover scale-[1.35]"
            />
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold text-ink-900 tracking-tight mb-4">
            {t('common.title')}
          </h1>
          <p className="text-base sm:text-xl text-ink-600 max-w-xl mx-auto">
            {t('common.subtitle')}
          </p>

          {/* Trust Pills */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-ink-900 text-ivory text-xs font-semibold shadow-sm">
              <ShieldCheckIcon className="w-4 h-4 text-glacier-300" />
              {t('home.features.e2ee')}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-ivory/90 border border-glacier-200 text-xs font-semibold text-ink-700 shadow-sm">
              <ShieldCheckIcon className="w-4 h-4 text-glacier-600" />
              {t('home.features.singleUse')}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-ivory/90 border border-glacier-200 text-xs font-semibold text-ink-700 shadow-sm">
              <ClockIcon className="w-4 h-4 text-glacier-600" />
              {t('home.features.autoDelete')}
            </span>
            <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-ivory/90 border border-glacier-200 text-xs font-semibold text-ink-700 shadow-sm">
              <BoltIcon className="w-4 h-4 text-rim-500" />
              {t('home.features.maxSize')}
            </span>
          </div>
        </div>

        {/* Action Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-3xl mx-auto">
          {/* Upload Card */}
          <button
            type="button"
            onClick={() => setCurrentPage('upload')}
            className="group relative text-left flex flex-col justify-between p-7 sm:p-8 bg-ivory/95 backdrop-blur-md rounded-3xl shadow-card border-2 border-glacier-200/90 hover:border-ink-900 hover:-translate-y-1 transition-all duration-300 overflow-hidden"
          >
            <div
              className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-glacier-300/25 group-hover:bg-glacier-300/40 transition-colors duration-300"
              aria-hidden="true"
            />
            <div>
              <div className="w-14 h-14 rounded-2xl bg-ink-900 text-ivory flex items-center justify-center shadow-badge mb-6 group-hover:scale-105 transition-transform duration-300">
                <CloudArrowUpIcon className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-extrabold text-ink-900 mb-2">
                {t('home.upload.title')}
              </h2>
              <p className="text-sm sm:text-base text-ink-600 leading-relaxed">
                {t('home.upload.description')}
              </p>
            </div>
            <div className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-glacier-700 group-hover:text-ink-900 transition-colors">
              <span>{t('home.upload.cta')}</span>
              <ArrowRightIcon className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>

          {/* Download Card */}
          <button
            type="button"
            onClick={() => setCurrentPage('download')}
            className="group relative text-left flex flex-col justify-between p-7 sm:p-8 bg-ink-900 text-ivory rounded-3xl shadow-card border-2 border-ink-800 hover:border-glacier-300 hover:-translate-y-1 transition-all duration-300 overflow-hidden"
          >
            <div
              className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-glacier-400/15 group-hover:bg-glacier-400/25 transition-colors duration-300"
              aria-hidden="true"
            />
            <div>
              <div className="w-14 h-14 rounded-2xl bg-glacier-300 text-ink-950 flex items-center justify-center shadow-md mb-6 group-hover:scale-105 transition-transform duration-300">
                <ArrowDownTrayIcon className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-extrabold text-ivory mb-2">
                {t('home.download.title')}
              </h2>
              <p className="text-sm sm:text-base text-glacier-200/90 leading-relaxed">
                {t('home.download.description')}
              </p>
            </div>
            <div className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-glacier-300 group-hover:text-ivory transition-colors">
              <span>{t('home.download.cta')}</span>
              <ArrowRightIcon className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </div>
          </button>
        </div>
      </div>
    </main>
  );

  return (
    <div className="min-h-screen flex flex-col w-full">
      <Navbar currentPage={currentPage} setCurrentPage={setCurrentPage} />
      {currentPage === 'home' && renderHome()}
      {currentPage === 'upload' && <UploadPage />}
      {currentPage === 'download' && <DownloadPage />}
      <Footer />
    </div>
  );
}

export default App;
