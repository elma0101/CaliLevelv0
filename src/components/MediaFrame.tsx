import { useState } from 'react';
import { Dumbbell } from 'lucide-react';

interface MediaFrameProps {
  src: string;
  alt: string;
  className?: string;
  imgClassName?: string;
  fallbackLabel?: string;
  scrim?: 'none' | 'bottom' | 'strong';
  children?: React.ReactNode;
}

export function MediaFrame({
  src,
  alt,
  className = '',
  imgClassName = 'object-cover object-center',
  fallbackLabel = 'CaliLevel',
  scrim = 'none',
  children,
}: MediaFrameProps) {
  const [failed, setFailed] = useState(false);
  // Behind the text, which gives the frame its height. In the flow, it would push the text out.
  const behind = children ? 'absolute inset-0' : '';

  return (
    <div
      className={`relative overflow-hidden bg-neutral-900 ${className}`}
    >
      {!failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`h-full w-full ${behind} ${imgClassName}`}
        />
      ) : (
        <div
          className={`flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-950 p-6 text-center text-white/80 ${behind}`}
        >
          <Dumbbell className="mb-2 h-8 w-8 text-white/60" />
          <span className="font-display text-xl font-bold tracking-wide">{fallbackLabel}</span>
        </div>
      )}

      {scrim === 'bottom' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent"
        />
      )}
      {scrim === 'strong' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/55 to-black/20"
        />
      )}

      {children}
    </div>
  );
}
