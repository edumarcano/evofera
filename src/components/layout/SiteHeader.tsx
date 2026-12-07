'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Compass, Info, Menu, Search, X } from 'lucide-react';
import { resolveText, uiCopyEn, type LocaleCode, type LocalizedText } from '@/content/locales/en';
import { SearchDialog } from '@/components/search/SearchDialog';

export interface NavLinkItem {
  id: 'explore' | 'ecosystems' | 'species' | 'fossil-record' | 'about';
  label: LocalizedText;
  href: string;
  active?: boolean;
}

export function SiteHeader({
  locale = 'en',
  eraBadge,
  modelAgePill,
  navLinks = [],
  onOpenSources,
  sourcesLabel = uiCopyEn.controls.openProvenance,
  compactSourcesLabel = 'Sources',
  originMa,
  originRegion,
}: {
  locale?: LocaleCode;
  eraBadge?: string;
  modelAgePill?: string;
  navLinks?: NavLinkItem[];
  onOpenSources?: () => void;
  sourcesLabel?: string;
  compactSourcesLabel?: string;
  originMa?: number;
  originRegion?: string;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && menuOpen) {
        setMenuOpen(false);
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMenuOpen(false);
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  return (
    <>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 px-3 pt-3 sm:px-5 sm:pt-4">
        <div className="flex items-start justify-between gap-2 lg:items-center">
          <div className="pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3">
            <Link
              href="/"
              className="flex min-h-11 items-center gap-2.5 rounded-full border border-[#275653]/85 bg-[#0d2829]/90 px-3.5 py-1.5 backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            >
              <Compass className="h-5 w-5 shrink-0 text-[#B58C4F]" aria-hidden="true" />
              <span className="font-display text-lg font-semibold tracking-wide text-[#F5F1E9] sm:text-xl">
                {uiCopyEn.brand.name}
              </span>
            </Link>

            {eraBadge && (
              <div className="flex min-h-11 items-center gap-2 rounded-full border border-[#B58C4F]/45 bg-[#113536]/90 px-3.5 py-1.5 text-xs backdrop-blur-md">
                <span className="h-2 w-2 rounded-full bg-[#B58C4F]" aria-hidden="true" />
                <span className="font-medium text-[#F5F1E9]">{eraBadge}</span>
                {modelAgePill && (
                  <span className="hidden text-[#b8d4d1] xl:inline">· {modelAgePill}</span>
                )}
              </div>
            )}
          </div>

          {/* Desktop navigation + search + sources */}
          <div className="pointer-events-auto hidden items-center gap-1.5 lg:flex">
            {navLinks.length > 0 && (
              <nav aria-label="Primary navigation" className="flex items-center gap-1.5">
                {navLinks.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={item.active ? 'page' : undefined}
                    className={`flex min-h-11 items-center rounded-full border px-3.5 text-xs font-medium whitespace-nowrap backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                      item.active
                        ? 'border-[#B58C4F] bg-[#113536]/95 text-[#F5F1E9]'
                        : 'border-[#275653]/80 bg-[#0d2829]/88 text-[#c7dedb] hover:border-[#B58C4F] hover:text-[#F5F1E9]'
                    }`}
                  >
                    {resolveText(item.label, locale)}
                  </Link>
                ))}
              </nav>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={uiCopyEn.search.dialogTitle}
              className="flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#0d2829]/90 px-3.5 py-2 text-xs font-medium text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] hover:bg-[#113536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              data-testid="open-search-btn"
            >
              <Search className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
              <span>{uiCopyEn.search.buttonLabel}</span>
            </button>
            {onOpenSources && (
              <button
                type="button"
                onClick={onOpenSources}
                className="flex min-h-11 items-center gap-2 rounded-full border border-[#275653] bg-[#0d2829]/90 px-3.5 py-2 text-xs font-medium whitespace-nowrap text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] hover:bg-[#113536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="open-provenance-btn"
              >
                <Info className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
                <span>{sourcesLabel}</span>
              </button>
            )}
          </div>

          {/* Mobile & Tablet compact actions */}
          <div className="pointer-events-auto flex items-center gap-2 lg:hidden">
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                setSearchOpen(true);
              }}
              aria-label={uiCopyEn.search.dialogTitle}
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
              data-testid="open-search-btn-mobile"
            >
              <Search className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
            </button>
            {onOpenSources && (
              <button
                type="button"
                onClick={onOpenSources}
                className="flex min-h-11 items-center gap-1.5 rounded-full border border-[#275653] bg-[#0d2829]/90 px-3.5 text-xs font-medium text-[#F5F1E9] backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="open-provenance-btn-mobile"
              >
                <Info className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
                <span>{compactSourcesLabel}</span>
              </button>
            )}
            {navLinks.length > 0 && (
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-expanded={menuOpen}
                aria-controls="mobile-nav-drawer"
                aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="mobile-menu-btn"
              >
                {menuOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Menu className="h-4 w-4" aria-hidden="true" />}
              </button>
            )}
          </div>
        </div>

        {menuOpen && navLinks.length > 0 && (
          <nav
            id="mobile-nav-drawer"
            aria-label="Mobile navigation"
            className="pointer-events-auto flex flex-col gap-1.5 rounded-2xl border border-[#275653] bg-[#0d2829]/96 p-2.5 shadow-xl backdrop-blur-md lg:hidden"
          >
            {navLinks.map((item) => (
              <Link
                key={item.id}
                href={item.href}
                aria-current={item.active ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
                className={`flex min-h-11 items-center rounded-xl px-3.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                  item.active
                    ? 'bg-[#113536] text-[#ebd2a4]'
                    : 'text-[#e6e1d7] hover:bg-[#113536]/60'
                }`}
              >
                {resolveText(item.label, locale)}
              </Link>
            ))}
          </nav>
        )}
      </header>

      <SearchDialog
        open={searchOpen}
        onClose={closeSearch}
        locale={locale}
        originMa={originMa}
        originRegion={originRegion}
      />
    </>
  );
}
