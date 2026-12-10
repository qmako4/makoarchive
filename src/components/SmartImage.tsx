import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Monogram } from './Logo';

interface Props {
  src: string;
  alt: string;
  className?: string;
  filter?: string;
  eager?: boolean;
  style?: CSSProperties;
}

/** Image with lazy loading, fade-in and a branded fallback if the URL fails. */
export function SmartImage({ src, alt, className = '', filter, eager, style }: Props) {
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const imgRef = useRef<HTMLImageElement>(null);
  const lastSrc = useRef(src);

  useEffect(() => {
    if (lastSrc.current !== src) {
      lastSrc.current = src;
      setState('loading');
    }
    // Cached images can finish before React attaches handlers.
    const img = imgRef.current;
    if (img?.complete) setState(img.naturalWidth > 0 ? 'ok' : 'error');
  }, [src]);

  if (state === 'error') {
    return (
      <div className={`flex items-center justify-center bg-studio dark:bg-studio-dark ${className}`} role="img" aria-label={alt}>
        <div className="opacity-20">
          <Monogram size={28} />
        </div>
      </div>
    );
  }
  return (
    <img
      ref={imgRef}
      src={src}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onLoad={() => setState('ok')}
      onError={() => setState('error')}
      className={`transition-opacity duration-300 ${state === 'ok' ? 'opacity-100' : 'opacity-0'} ${className}`}
      style={{ ...style, filter }}
    />
  );
}
