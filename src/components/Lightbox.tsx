import { useEffect, useState } from 'react';
import { useLockBody } from '../lib/useLockBody';
import { ChevronLeft, ChevronRight, CloseIcon } from './Icons';
import { SmartImage } from './SmartImage';

interface Props {
  images: string[];
  index: number | null;
  onClose: () => void;
  onIndex: (i: number) => void;
  title: string;
}

/** Full-screen QC photo viewer with keyboard nav and click-to-zoom. */
export function Lightbox({ images, index, onClose, onIndex, title }: Props) {
  const open = index !== null;
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  useLockBody(open);

  useEffect(() => setZoom(null), [index]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') onIndex(((index ?? 0) + 1) % images.length);
      if (e.key === 'ArrowLeft') onIndex(((index ?? 0) - 1 + images.length) % images.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, index, images.length, onClose, onIndex]);

  if (!open || index === null) return null;
  const go = (d: number) => onIndex((index + d + images.length) % images.length);

  return (
    <div
      className="fixed inset-0 z-[70] flex animate-fade-in flex-col bg-[#0B0B0C]/95 text-white backdrop-blur"
      role="dialog"
      aria-modal="true"
      aria-label={`QC photo ${index + 1} of ${images.length}`}
    >
      <div className="flex items-center justify-between px-5 py-4 text-[13px]">
        <span className="text-white/60">
          <span className="font-serif text-lg italic text-white">{title}</span>
          <span className="mx-2">·</span>
          QC {index + 1} / {images.length}
        </span>
        <button type="button" onClick={onClose} className="rounded-full p-2 hover:bg-white/10" aria-label="Close viewer">
          <CloseIcon width={22} height={22} />
        </button>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 sm:px-20" onClick={onClose}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            go(-1);
          }}
          className="absolute left-3 z-10 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:left-6"
          aria-label="Previous photo"
        >
          <ChevronLeft width={22} height={22} />
        </button>

        <div
          className={`relative h-full max-h-[78vh] w-full max-w-[78vh] overflow-hidden rounded-xl ${zoom ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
          onClick={(e) => {
            e.stopPropagation();
            if (zoom) return setZoom(null);
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
          onMouseMove={(e) => {
            if (!zoom) return;
            const r = e.currentTarget.getBoundingClientRect();
            setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
          }}
        >
          <SmartImage
            key={images[index]}
            src={images[index]}
            alt={`QC photo ${index + 1}`}
            eager
            className="h-full w-full object-contain transition-transform duration-200"
            style={zoom ? { transform: 'scale(2.2)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}
          />
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            go(1);
          }}
          className="absolute right-3 z-10 rounded-full bg-white/10 p-3 hover:bg-white/20 sm:right-6"
          aria-label="Next photo"
        >
          <ChevronRight width={22} height={22} />
        </button>
      </div>

      <div className="no-scrollbar flex justify-center gap-2 overflow-x-auto px-4 py-4">
        {images.map((src, i) => (
          <button
            key={src + i}
            type="button"
            onClick={() => onIndex(i)}
            className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg transition ${i === index ? 'ring-2 ring-white' : 'opacity-50 hover:opacity-90'}`}
            aria-label={`Show QC photo ${i + 1}`}
          >
            <SmartImage src={src} alt="" className="h-full w-full object-cover" />
          </button>
        ))}
      </div>
    </div>
  );
}
