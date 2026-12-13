import { useState } from 'react';

interface EventImageProps {
  src: string;
  alt: string;
  caption?: string;
  aspectClass?: string;
  className?: string;
  fallbackTitle: string;
}

export function EventImage({
  src,
  alt,
  caption,
  aspectClass = 'aspect-[16/9]',
  className = '',
  fallbackTitle,
}: EventImageProps) {
  const [hasError, setHasError] = useState(false);

  return (
    <figure className={`flex flex-col ${className}`}>
      <div
        className={`relative w-full overflow-hidden bg-[#ECEEE9] border border-[#E2E4DF] ${aspectClass}`}
      >
        {!hasError ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setHasError(true)}
            className="w-full h-full object-cover object-center transition-transform duration-700 ease-out"
          />
        ) : (
          <div
            role="img"
            aria-label={alt}
            className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F2F3F0] via-[#E8EBE5] to-[#DDE3DA]"
          >
            <svg
              width="44"
              height="44"
              viewBox="0 0 44 44"
              fill="none"
              aria-hidden="true"
              className="text-[#1B3B2B]/50 mb-4"
            >
              <path
                d="M22 6C22 6 12 14 12 24C12 29.5228 16.4772 34 22 34C27.5228 34 32 29.5228 32 24C32 14 22 6 22 6Z"
                stroke="currentColor"
                strokeWidth="1.25"
              />
              <path
                d="M22 14V38M22 24L16 19M22 27L28 22"
                stroke="currentColor"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
            </svg>
            <p className="font-serif text-xl text-[#161816]">{fallbackTitle}</p>
            <p className="text-xs text-[#5B6059] mt-1 max-w-xs">{alt}</p>
          </div>
        )}
      </div>
      {caption && (
        <figcaption className="mt-3 text-xs font-serif italic text-[#5B6059]">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
