import {useEffect, useState} from 'react';

/** A book's cover, or its name on grey. */
export default function BookCover({title, format, blob, url, className = ''}: {title: string; format: string; blob?: Blob; url?: string; className?: string}) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    setSrc(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  const shown = url ?? src;
  return (
    <span className={`relative block overflow-hidden bg-neutral-800 ${className}`}>
      {shown ? (
        <img src={shown} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className="flex h-full flex-col justify-between p-2">
          <span className="line-clamp-5 text-xs font-semibold text-neutral-200">{title}</span>
          <span className="text-[10px] uppercase text-neutral-500">{format}</span>
        </span>
      )}
    </span>
  );
}
