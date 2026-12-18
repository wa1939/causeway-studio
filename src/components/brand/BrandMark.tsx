import { Link } from 'react-router-dom';
import { brand } from '@/config/brand';
import { cn } from '@/lib/utils';

/** Graphic stacked-sheets mark: three offset sheets in grape, lavender and apricot. */
export function SheetsMark({ className, size = 28 }: { className?: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" className={cn('shrink-0', className)}>
      <rect x="9" y="2" width="21" height="24" fill="hsl(var(--apricot))" />
      <rect x="5" y="5" width="21" height="24" fill="hsl(var(--lavender-strong))" />
      <rect x="1" y="8" width="21" height="24" fill="hsl(var(--grape))" />
      <rect x="5" y="13" width="13" height="2" fill="hsl(var(--paper))" opacity="0.9" />
      <rect x="5" y="18" width="9" height="2" fill="hsl(var(--paper))" opacity="0.6" />
    </svg>
  );
}

interface BrandMarkProps { variant?: 'mark' | 'full' | 'light'; showText?: boolean; className?: string; to?: string; }

export function BrandMark({ showText = true, className, to = '/' }: BrandMarkProps) {
  const node = (
    <span className={cn('inline-flex items-center gap-3', className)}>
      <SheetsMark size={showText ? 28 : 36} />
      {showText && (
        <span className="flex flex-col leading-none">
          <span className="font-display text-[19px] font-bold tracking-tight text-ink">{brand.name}</span>
          <span className="mt-1 text-[11px] text-ink-soft">{brand.tagline.ar}</span>
        </span>
      )}
    </span>
  );
  return to ? <Link to={to} className="inline-flex">{node}</Link> : node;
}
