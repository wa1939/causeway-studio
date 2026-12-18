import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, X, LogOut, ChevronLeft } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { BrandMark } from '@/components/brand/BrandMark';
import { brand } from '@/config/brand';
import { cn } from '@/lib/utils';

export interface NavGroup { title: string; items: { href: string; label: string; badge?: ReactNode }[] }

interface ShellProps {
  scope: string;                 // e.g. "مساحة العضو"
  groups: NavGroup[];
  tray?: ReactNode;              // work tray on wide screens
  previewLink?: { href: string; label: string };
  children: ReactNode;
}

/** Compact responsive project navigation: masthead + grouped index (desktop) + work tray (wide). */
export function Shell({ scope, groups, tray, previewLink, children }: ShellProps) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { signOut, user } = useAuth();
  useEffect(() => { setOpen(false); }, [pathname]);
  const isActive = (href: string) => (href === '/member' || href === '/admin' || href === '/task-lead' || href === '/coordinator' ? pathname === href : pathname.startsWith(href));

  const index = (
    <nav aria-label={scope} className="space-y-7">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="kicker mb-2">{g.title}</p>
          {g.items.map((it) => (
            <Link key={it.href} to={it.href} data-active={isActive(it.href)} className="index-link">
              <span>{it.label}</span>
              {it.badge}
            </Link>
          ))}
        </div>
      ))}
      {previewLink && (
        <div>
          <p className="kicker kicker-apricot mb-2">عرض</p>
          <Link to={previewLink.href} className="index-link"><span>{previewLink.label}</span></Link>
        </div>
      )}
    </nav>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="sticky top-0 z-40 border-b border-ink/15 bg-canvas/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1500px] items-center gap-4 px-4 md:px-8">
          <BrandMark to={groups[0]?.items[0]?.href ?? '/'} />
          <span className="hidden text-[12px] text-ink-soft sm:inline border-r border-border pr-4">{scope}</span>
          <div className="flex-1" />
          {user?.email && <span dir="ltr" className="hidden max-w-[220px] truncate text-[12px] text-ink-soft md:inline">{user.email}</span>}
          <button type="button" onClick={async () => { await signOut(); navigate('/login'); }} className="inline-flex items-center gap-1.5 text-[13px] text-ink-soft hover:text-ink">
            <LogOut className="h-4 w-4" /><span className="hidden sm:inline">تسجيل الخروج</span>
          </button>
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="الفهرس" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-grape md:hidden">
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}الفهرس
          </button>
        </div>
        {open && (
          <div className="border-t border-border bg-paper md:hidden">
            <div className="mx-auto max-w-[1500px] px-4 py-4 grid gap-x-6 gap-y-6 sm:grid-cols-2">{index}</div>
          </div>
        )}
      </header>

      <div className="mx-auto grid max-w-[1500px] gap-8 px-4 py-8 md:grid-cols-[180px_minmax(0,1fr)] md:px-8 lg:grid-cols-[200px_minmax(0,1fr)] xl:grid-cols-[210px_minmax(0,1fr)_272px]">
        <aside className="hidden md:block">{index}</aside>
        <main className="min-w-0">{children}</main>
        {tray && <aside className="hidden xl:block border-l border-border pl-6">{tray}</aside>}
      </div>

      <footer className="rule">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-2 px-4 py-4 text-[12px] text-ink-soft md:px-8">
          <span>{brand.footer.copyright} · جميع الحقوق محفوظة</span>
          <span className="inline-flex items-center gap-1"><ChevronLeft className="h-3 w-3" />{brand.tagline.ar}</span>
        </div>
      </footer>
    </div>
  );
}

export function PageHead({ kicker, title, lede, aside, className }: { kicker?: string; title: string; lede?: string; aside?: ReactNode; className?: string }) {
  return (
    <header className={cn('mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between', className)}>
      <div className="max-w-3xl">
        {kicker && <p className="kicker mb-3">{kicker}</p>}
        <h1 className="display">{title}</h1>
        {lede && <p className="lede mt-3">{lede}</p>}
      </div>
      {aside && <div className="flex flex-wrap items-center gap-2 md:justify-end">{aside}</div>}
    </header>
  );
}

export function Tray({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="sheet-flat p-5">
      <p className="kicker mb-3">{title}</p>
      <div>{children}</div>
    </div>
  );
}

export function Stat({ label, value, hint, tone = 'grape' }: { label: string; value: ReactNode; hint?: string; tone?: 'grape' | 'apricot' | 'ink' }) {
  const bar = tone === 'apricot' ? 'bg-apricot' : tone === 'ink' ? 'bg-ink' : 'bg-grape';
  return (
    <div className="border-r border-border pr-4 last:border-r-0">
      <p className="tray-label">{label}</p>
      <p className="num mt-1 text-[28px] font-bold leading-none text-ink">{value}</p>
      {hint && <p className="mt-1.5 text-[12px] text-ink-soft">{hint}</p>}
      <span className={cn('mt-3 block h-[3px] w-8', bar)} />
    </div>
  );
}
