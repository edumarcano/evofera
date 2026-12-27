'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Compass, Info, Menu, Search, X } from 'lucide-react';
import { getUiCopy, resolveText, type LocaleCode, type LocalizedText } from '@/content/locales/en';
import { buildExploreUrl } from '@/lib/state/explore-url';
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
  sourcesLabel,
  compactSourcesLabel,
  originMa,
  originRegion,
  solidBackdrop = false,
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
  solidBackdrop?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const copy = getUiCopy(locale);

  const resolvedSourcesLabel = sourcesLabel ?? copy.controls.openProvenance;
  const resolvedCompactSourcesLabel = compactSourcesLabel ?? copy.header.compactSources;

  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const closeSearch = useCallback(() => setSearchOpen(false), []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = locale;
    }
  }, [locale]);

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

  const switchLocale = useCallback(
    (nextLocale: LocaleCode) => {
      if (nextLocale === locale) return;
      const params = new URLSearchParams(searchParams?.toString() ?? '');
      if (nextLocale === 'en') {
        params.delete('locale');
      } else {
        params.set('locale', nextLocale);
      }
      const query = params.toString();
      const basePath = pathname || '/';
      const nextUrl = query ? `${basePath}?${query}` : basePath;
      router.replace(nextUrl, { scroll: false });
    },
    [locale, pathname, router, searchParams]
  );

  const homeHref = buildExploreUrl('/', {
    ma: originMa,
    region: originRegion,
    locale,
  });

  return (
    <>
      <header
        className={
          solidBackdrop
            ? 'fixed inset-x-0 top-0 z-30 flex flex-col gap-2 border-b border-[#275653]/65 bg-[#08181a]/95 px-3 py-2.5 backdrop-blur-md sm:px-5 sm:py-3'
            : 'pointer-events-none fixed inset-x-0 top-0 z-30 flex flex-col gap-2 px-3 pt-3 sm:px-5 sm:pt-4'
        }
      >
        <div className="flex flex-wrap items-start justify-between gap-2 lg:flex-nowrap lg:items-center">
          <div className="pointer-events-auto flex min-w-0 max-w-full flex-wrap items-center gap-2 sm:gap-3 lg:flex-nowrap">
            <Link
              href={homeHref}
              className="flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-[#275653]/85 bg-[#0d2829]/90 px-3 py-1.5 backdrop-blur-md transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] sm:gap-2.5 sm:px-3.5"
            >
              <Compass className="h-5 w-5 shrink-0 text-[#B58C4F]" aria-hidden="true" />
              <span className="font-display text-lg font-semibold tracking-wide text-[#F5F1E9] sm:text-xl">
                {copy.brand.name}
              </span>
            </Link>

            {eraBadge && (
              <div className="flex min-h-11 min-w-0 max-w-full items-center gap-2 rounded-full border border-[#B58C4F]/45 bg-[#113536]/90 px-3.5 py-1.5 text-xs backdrop-blur-md">
                <span className="h-2 w-2 shrink-0 rounded-full bg-[#B58C4F]" aria-hidden="true" />
                <span className="truncate font-medium text-[#F5F1E9]">{eraBadge}</span>
                {modelAgePill && (
                  <span className="hidden shrink-0 whitespace-nowrap text-[#b8d4d1] 2xl:inline">
                    · {modelAgePill}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right Header Actions: Desktop Nav + Shared Locale Switcher + Search + Sources */}
          <div className="pointer-events-auto flex max-w-full flex-wrap items-center justify-end gap-1.5 lg:shrink-0 lg:flex-nowrap">
            {navLinks.length > 0 && (
              <nav aria-label={copy.header.primaryNavAria} className="hidden items-center gap-1.5 lg:flex">
                {navLinks.map((item) => (
                  <Link
                    key={item.id}
                    href={item.href}
                    aria-current={item.active ? 'page' : undefined}
                    className={`flex min-h-11 items-center rounded-full border px-2.5 text-xs font-medium whitespace-nowrap backdrop-blur-md transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] xl:px-3.5 ${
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

            {/* Shared EN | ES Locale Toggle (44x44+ touch targets, visible on desktop & mobile) */}
            <div
              role="group"
              aria-label={copy.localeSwitcher.switchLabel}
              className="inline-flex items-center overflow-hidden rounded-full border border-[#275653] bg-[#0d2829]/90 backdrop-blur-md"
              data-testid="locale-switcher"
            >
              <button
                type="button"
                onClick={() => switchLocale('en')}
                aria-pressed={locale === 'en'}
                aria-label={copy.localeSwitcher.enAria}
                className={`flex min-h-11 min-w-11 items-center justify-center px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B58C4F] ${
                  locale === 'en'
                    ? 'bg-[#B58C4F]/25 text-[#ebd2a4]'
                    : 'text-[#c7dedb] hover:bg-[#113536] hover:text-[#F5F1E9]'
                }`}
                data-testid="locale-btn-en"
              >
                {copy.localeSwitcher.enLabel}
              </button>
              <span aria-hidden="true" className="h-5 w-px bg-[#275653]/80" />
              <button
                type="button"
                onClick={() => switchLocale('es')}
                aria-pressed={locale === 'es'}
                aria-label={copy.localeSwitcher.esAria}
                className={`flex min-h-11 min-w-11 items-center justify-center px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B58C4F] ${
                  locale === 'es'
                    ? 'bg-[#B58C4F]/25 text-[#ebd2a4]'
                    : 'text-[#c7dedb] hover:bg-[#113536] hover:text-[#F5F1E9]'
                }`}
                data-testid="locale-btn-es"
              >
                {copy.localeSwitcher.esLabel}
              </button>
            </div>

            {/* Desktop Search + Sources */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label={copy.search.dialogTitle}
              className="hidden min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#275653] bg-[#0d2829]/90 px-2.5 py-2 text-xs font-medium whitespace-nowrap text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] hover:bg-[#113536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] lg:flex xl:px-3.5"
              data-testid="open-search-btn"
            >
              <Search className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
              <span className="hidden xl:inline">{copy.search.buttonLabel}</span>
            </button>
            {onOpenSources && (
              <button
                type="button"
                onClick={onOpenSources}
                aria-label={resolvedSourcesLabel}
                className="hidden min-h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full border border-[#275653] bg-[#0d2829]/90 px-2.5 py-2 text-xs font-medium whitespace-nowrap text-[#F5F1E9] backdrop-blur-md transition-colors hover:border-[#B58C4F] hover:bg-[#113536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] lg:flex xl:px-3.5"
                data-testid="open-provenance-btn"
              >
                <Info className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
                <span className="xl:hidden">{resolvedCompactSourcesLabel}</span>
                <span className="hidden xl:inline">{resolvedSourcesLabel}</span>
              </button>
            )}

            {/* Mobile & Tablet compact actions */}
            <div className="flex items-center gap-1.5 lg:hidden">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setSearchOpen(true);
                }}
                aria-label={copy.search.dialogTitle}
                className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="open-search-btn-mobile"
              >
                <Search className="h-4 w-4 text-[#B58C4F]" aria-hidden="true" />
              </button>
              {onOpenSources && (
                <button
                  type="button"
                  onClick={onOpenSources}
                  aria-label={resolvedSourcesLabel}
                  className="flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-[#275653] bg-[#0d2829]/90 px-2.5 text-xs font-medium text-[#F5F1E9] backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] sm:px-3.5"
                  data-testid="open-provenance-btn-mobile"
                >
                  <Info className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
                  <span className="hidden sm:inline">{resolvedCompactSourcesLabel}</span>
                </button>
              )}
              {navLinks.length > 0 && (
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  aria-controls="mobile-nav-drawer"
                  aria-label={menuOpen ? copy.header.closeMenu : copy.header.openMenu}
                  className="flex h-11 w-11 items-center justify-center rounded-full border border-[#275653] bg-[#0d2829]/90 text-[#F5F1E9] backdrop-blur-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                  data-testid="mobile-menu-btn"
                >
                  {menuOpen ? (
                    <X className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Menu className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              )}
            </div>
          </div>
        </div>

        {menuOpen && navLinks.length > 0 && (
          <nav
            id="mobile-nav-drawer"
            aria-label={copy.header.mobileNavAria}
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
