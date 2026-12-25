import { useState } from 'react';
import { Shield } from 'lucide-react';

interface ImageWithFallbackProps {
  src: string;
  alt: string;
  className?: string;
  title?: string;
}

export function ImageWithFallback({
  src,
  alt,
  className = '',
  title = 'CyberRakshak',
}: ImageWithFallbackProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#0B1630] via-[#0E1E3F] to-[#081122] text-slate-300 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shield className="h-10 w-10 text-blue-400/80 mb-3" strokeWidth={1.5} />
        <span className="text-sm font-medium tracking-wide text-slate-300">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
