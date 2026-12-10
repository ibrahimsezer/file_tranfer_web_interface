import { useState, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DocumentIcon,
  PhotoIcon,
  FilmIcon,
  MusicalNoteIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

const ACCEPT_TYPES =
  '.pdf,.doc,.docx,.txt,.mp3,.mp4,.wav,.avi,.mov,.png,.jpg,.jpeg,.gif';

function getFileIcon(mimeType) {
  if (!mimeType) return DocumentIcon;
  if (mimeType.startsWith('image/')) return PhotoIcon;
  if (mimeType.startsWith('video/')) return FilmIcon;
  if (mimeType.startsWith('audio/')) return MusicalNoteIcon;
  return DocumentIcon;
}

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function BasketballDropzone({ file, onFileSelect, onClearFile, disabled }) {
  const { t } = useTranslation();
  const [isDragging, setIsDragging] = useState(false);
  const [swishKey, setSwishKey] = useState(0);
  const [isSwishing, setIsSwishing] = useState(false);
  const dragCounter = useRef(0);
  const inputRef = useRef(null);
  const swishTimer = useRef(null);

  const triggerSwish = () => {
    if (swishTimer.current) clearTimeout(swishTimer.current);
    setSwishKey((prev) => prev + 1);
    setIsSwishing(true);
    swishTimer.current = setTimeout(() => {
      setIsSwishing(false);
    }, 1150);
  };

  const handlePickedFile = (selectedFile) => {
    if (!selectedFile || disabled) return;
    onFileSelect(selectedFile);
    triggerSwish();
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (disabled) return;
    dragCounter.current += 1;
    if (e.dataTransfer?.items && e.dataTransfer.items.length > 0) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current -= 1;
    if (dragCounter.current <= 0) {
      dragCounter.current = 0;
      setIsDragging(false);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    dragCounter.current = 0;
    if (disabled) return;
    const droppedFile = e.dataTransfer?.files?.[0];
    if (droppedFile) {
      handlePickedFile(droppedFile);
    }
  };

  const handleInputChange = (e) => {
    const selected = e.target.files?.[0];
    if (selected) {
      handlePickedFile(selected);
    }
    // Reset input value so picking the same file again triggers change
    e.target.value = '';
  };

  const FileIcon = getFileIcon(file?.type);

  return (
    <div className="space-y-4">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === 'Enter' || e.key === ' ')) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={`group relative overflow-hidden rounded-2xl border-2 border-dashed transition-all duration-300 cursor-pointer select-none px-5 pt-7 pb-6 ${
          disabled ? 'opacity-65 cursor-not-allowed' : ''
        } ${
          isDragging
            ? 'border-rim-500 bg-gradient-to-b from-glacier-100/90 via-ivory to-glacier-50 shadow-glow-teal scale-[1.01]'
            : file
              ? 'border-glacier-500 bg-gradient-to-b from-glacier-50/90 to-ivory hover:border-ink-800'
              : 'border-glacier-300 bg-gradient-to-b from-glacier-50/70 via-ivory to-white hover:border-glacier-500 hover:bg-glacier-50/90'
        }`}
      >
        {/* Subtle Court Arc Pattern in Background */}
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14]"
          viewBox="0 0 400 220"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M 40 220 A 160 150 0 0 1 360 220"
            fill="none"
            stroke="#1E2C36"
            strokeWidth="2"
            strokeDasharray="6 6"
          />
          <circle cx="200" cy="220" r="65" fill="none" stroke="#357082" strokeWidth="1.5" />
        </svg>

        {/* SWISH! Floating Badge */}
        {isSwishing && (
          <div
            key={`badge-${swishKey}`}
            className="pointer-events-none absolute top-4 left-1/2 z-20 animate-swish-pop"
          >
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-ink-900 text-ivory text-xs font-bold tracking-wider uppercase shadow-badge">
              <span className="w-2 h-2 rounded-full bg-rim-400" />
              {t('upload.dropzone.swish')}
            </span>
          </div>
        )}

        {/* Hoop Stage */}
        <div className="relative mx-auto w-56 h-44 flex items-center justify-center">
          {/* Hovering File-Ball while Dragging */}
          {isDragging && (
            <div className="pointer-events-none absolute top-10 left-1/2 z-20 animate-ball-hover">
              <div className="w-12 h-12 rounded-full bg-gradient-to-br from-rim-400 to-rim-600 border-2 border-ink-900 shadow-lg flex items-center justify-center">
                <svg viewBox="0 0 36 36" className="w-10 h-10" aria-hidden="true">
                  <path d="M18 2V34M2 18H34" stroke="#1E2C36" strokeWidth="1.7" opacity="0.65" />
                  <path d="M7 7C13 13 13 23 7 29" fill="none" stroke="#1E2C36" strokeWidth="1.6" opacity="0.65" />
                  <path d="M29 7C23 13 23 23 29 29" fill="none" stroke="#1E2C36" strokeWidth="1.6" opacity="0.65" />
                </svg>
              </div>
            </div>
          )}

          {/* Dunking File-Ball on Drop/Select */}
          {isSwishing && (
            <div
              key={`ball-${swishKey}`}
              className="pointer-events-none absolute top-16 left-1/2 z-20 animate-ball-dunk"
            >
              <div className="w-11 h-11 rounded-full bg-gradient-to-br from-rim-400 to-rim-600 border-2 border-ink-900 shadow-md flex items-center justify-center">
                <svg viewBox="0 0 36 36" className="w-9 h-9" aria-hidden="true">
                  <path d="M18 2V34M2 18H34" stroke="#1E2C36" strokeWidth="1.8" opacity="0.7" />
                  <path d="M7 7C13 13 13 23 7 29" fill="none" stroke="#1E2C36" strokeWidth="1.6" opacity="0.7" />
                  <path d="M29 7C23 13 23 23 29 29" fill="none" stroke="#1E2C36" strokeWidth="1.6" opacity="0.7" />
                </svg>
              </div>
            </div>
          )}

          {/* Basketball Hoop SVG */}
          <svg
            viewBox="0 0 220 175"
            className="w-full h-full overflow-visible"
            aria-hidden="true"
          >
            {/* Backboard Support Pole Shadow */}
            <rect x="103" y="0" width="14" height="16" rx="3" fill="#1E2C36" opacity="0.25" />

            {/* Backboard Outer Frame */}
            <rect
              x="28"
              y="12"
              width="164"
              height="94"
              rx="12"
              fill="#FFFFFF"
              stroke="#1E2C36"
              strokeWidth="4"
              className="transition-all duration-300"
            />

            {/* Backboard Subtle Glass Tint */}
            <rect
              x="34"
              y="18"
              width="152"
              height="82"
              rx="7"
              fill={isDragging ? '#E2F0F4' : '#F2F8FA'}
              className="transition-colors duration-300"
            />

            {/* Diagonal Glass Reflection */}
            <path
              d="M42 20 L78 20 L48 96 L38 96 Z"
              fill="#FFFFFF"
              opacity="0.75"
            />
            <path
              d="M86 20 L100 20 L70 96 L56 96 Z"
              fill="#FFFFFF"
              opacity="0.45"
            />

            {/* Inner Shooter's Square */}
            <rect
              x="76"
              y="44"
              width="68"
              height="46"
              rx="3"
              fill="none"
              stroke={isDragging ? '#E5632B' : '#357082'}
              strokeWidth="3.5"
              className="transition-colors duration-300"
            />

            {/* Rim Mounting Bracket */}
            <rect x="98" y="88" width="24" height="12" rx="2.5" fill="#1E2C36" />

            {/* Animated Net Group */}
            <g
              key={`net-${swishKey}`}
              className={isSwishing ? 'animate-net-swish' : 'animate-net-idle'}
              style={{ transformOrigin: '110px 98px' }}
            >
              {/* Net Silhouette Fill */}
              <polygon
                points="74,99 146,99 132,162 88,162"
                fill="#FFFFFF"
                fillOpacity="0.65"
              />
              {/* Woven Mesh Lines Left-to-Right */}
              <path
                d="M78,99 L94,162 M92,99 L106,162 M106,99 L118,162 M120,99 L130,162 M134,99 L136,144"
                stroke="#1E2C36"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.72"
              />
              {/* Woven Mesh Lines Right-to-Left */}
              <path
                d="M142,99 L126,162 M128,99 L114,162 M114,99 L102,162 M100,99 L90,162 M86,99 L84,144"
                stroke="#1E2C36"
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.72"
              />
              {/* Horizontal Net Diamonds / Rings */}
              <path
                d="M79,116 Q110,122 141,116 M83,134 Q110,140 137,134 M86,151 Q110,157 134,151"
                fill="none"
                stroke="#498EA2"
                strokeWidth="1.6"
                strokeLinecap="round"
                opacity="0.85"
              />
              {/* Bottom Net Scallop */}
              <path
                d="M88,162 Q99,167 110,162 Q121,167 132,162"
                fill="none"
                stroke="#1E2C36"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </g>

            {/* Rim Back Arc */}
            <ellipse
              cx="110"
              cy="97"
              rx="39"
              ry="7.5"
              fill="none"
              stroke="#C94F1C"
              strokeWidth="4.5"
            />
            {/* Rim Front Arc (Vibrant Orange) */}
            <path
              d="M 71 97 A 39 7.5 0 0 0 149 97"
              fill="none"
              stroke="#E5632B"
              strokeWidth="5.5"
              strokeLinecap="round"
              className={isDragging || isSwishing ? 'animate-rim-pulse' : ''}
            />
            {/* Rim Specular Highlight */}
            <path
              d="M 80 99 A 33 5.5 0 0 0 140 99"
              fill="none"
              stroke="#FFD0B8"
              strokeWidth="1.5"
              strokeLinecap="round"
              opacity="0.75"
            />
          </svg>
        </div>

        {/* Text Prompt */}
        <div className="relative z-10 text-center mt-1 space-y-1.5">
          <p className="text-base sm:text-lg font-bold text-ink-900">
            {isDragging ? (
              <span className="text-rim-600">{t('upload.dropzone.dropNow')}</span>
            ) : (
              <>
                <span className="text-glacier-600 group-hover:text-ink-900 transition-colors underline decoration-glacier-300 decoration-2 underline-offset-4">
                  {t('upload.dropzone.title')}
                </span>{' '}
                <span className="font-medium text-ink-600">
                  {t('upload.dropzone.or')} {t('upload.dropzone.dragDrop')}
                </span>
              </>
            )}
          </p>
          <p className="text-xs sm:text-sm text-ink-500 max-w-md mx-auto">
            {t('upload.dropzone.supports')}
          </p>
          <p className="text-[11px] font-medium text-ink-400">
            {t('upload.dropzone.maxSize')}
          </p>
        </div>

        <input
          ref={inputRef}
          type="file"
          className="hidden"
          onChange={handleInputChange}
          accept={ACCEPT_TYPES}
          disabled={disabled}
        />
      </div>

      {/* Selected File Pill Card */}
      {file && (
        <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-glacier-50/90 border border-glacier-200 shadow-sm animate-tile-pop">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-ink-900 text-ivory flex items-center justify-center shrink-0 shadow-sm">
              <FileIcon className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-ink-900 truncate" title={file.name}>
                {file.name}
              </p>
              <div className="flex items-center gap-2 text-xs text-ink-500 mt-0.5">
                <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-white border border-glacier-200 font-medium text-ink-700">
                  {formatFileSize(file.size)}
                </span>
                <span className="truncate">{file.type || 'Unknown'}</span>
              </div>
            </div>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={onClearFile}
              aria-label="Remove selected file"
              className="p-2 rounded-lg text-ink-500 hover:text-ink-900 hover:bg-glacier-200/60 transition-colors shrink-0"
            >
              <XMarkIcon className="w-5 h-5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default BasketballDropzone;
