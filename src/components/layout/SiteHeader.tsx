'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Menu, Search, X } from 'lucide-react';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { mapHref } from '@/lib/state/destinations';
import { buildExploreUrl, parseExploreState } from '@/lib/state/explore-url';
import { useJourney } from './JourneyProvider';
import { SearchDialog } from '@/components/search/SearchDialog';

const destinations = [
  ['explore', '/'],
  ['regions', '/regions'],
  ['species', '/species'],
  ['fossilRecord', '/fossil-record'],
  ['about', '/about'],
] as const;

export function SiteHeader({ locale, homeMa = 70 }: { locale: LocaleCode; homeMa?: number }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const copy = getUiCopy(locale);
  const journey = useJourney();
  const homeHref = mapHref({ ma: pathname === '/' ? homeMa : journey.homeMa, locale });
  const targetLocale = locale === 'en' ? 'es' : 'en';
  const menuButton = useRef<HTMLButtonElement>(null);
  const [overlay, setOverlay] = useState<'menu' | 'search' | null>(null);
  const menuOpen = overlay === 'menu';
  const searchOpen = overlay === 'search' || !!journey.restoredSearch;
  const close = useCallback(() => setOverlay(null), []);
  const closeSearch = useCallback(() => {
    journey.restoredSearch?.dismiss();
    close();
  }, [journey.restoredSearch, close]);

  useLayoutEffect(() => {
    // Give the trap a live opener even when navigation remounted this header.
    if (journey.restoredSearch) {
      const buttons = document.querySelectorAll<HTMLButtonElement>('.site-header [aria-haspopup="dialog"]');
      Array.from(buttons).find(button => button.getClientRects().length)?.focus({ preventScroll: true });
    }
  }, [journey.restoredSearch]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === 'Escape' && menuOpen && !document.querySelector('[aria-modal="true"]')) {
        event.preventDefault();
        menuButton.current?.focus();
        close();
      }
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (searchOpen) return closeSearch();
        if (document.querySelector('[aria-modal="true"]')) return;
        if (menuOpen) menuButton.current?.focus();
        setOverlay('search');
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [searchOpen, menuOpen, close, closeSearch]);

  function switchLocale() {
    const params = new URLSearchParams(searchParams.toString());
    if (targetLocale === 'en') params.delete('locale');
    else params.set('locale', targetLocale);
    const query = params.toString();
    close();
    router.replace(`${pathname}${query ? '?' + query : ''}${window.location.hash}`, { scroll: false });
  }

  const links = destinations.map(([key, path]) => {
    const active =
      pathname === path ||
      (key === 'regions' && pathname.startsWith('/ecosystems/')) ||
      (key === 'species' && pathname.startsWith('/species/'));
    return (
      <Link
        key={key}
        href={path === '/' ? homeHref : buildExploreUrl(path, { locale })}
        aria-current={active ? 'page' : undefined}
        onClick={close}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center border-b-2 border-transparent px-[8px] hover:text-[#ebd2a4] aria-[current=page]:border-[#d2b27b] aria-[current=page]:text-[#ebd2a4]"
      >
        {resolveText(copy.nav[key], locale)}
      </Link>
    );
  });

  return (
    <>
      <header
        className="site-header fixed inset-x-0 top-0 z-30 mx-auto flex h-[var(--header-height)] max-w-[1080px] items-center justify-between rounded-xl bg-[#0d3030] px-[8px] text-[13px] font-semibold text-[#F5F1E9] lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-[16px]"
        onBlur={(event) => {
          if (menuOpen && !event.currentTarget.contains(event.relatedTarget)) close();
        }}
      >
        <Link href={homeHref} onClick={close} className="flex min-h-[44px] items-center gap-[8px] px-[4px] lg:justify-self-start">
          <img src="/first-flight.svg" alt="" width="32" height="32" className="size-7 lg:size-8" />
          <span className="font-display text-[26px] leading-none tracking-[-0.025em] lg:text-[28px]">{copy.brand.name}</span>
        </Link>
        <nav aria-label={copy.header.primaryNavAria} className="hidden gap-[8px] lg:flex">
          {links}
        </nav>
        <div className="flex items-center justify-end">
          {['desktop', 'mobile'].map((size) => (
            <button
              key={size}
              type="button"
              onClick={event => {
                event.currentTarget.focus({ preventScroll: true });
                setOverlay('search');
              }}
              aria-haspopup="dialog"
              aria-label={copy.search.dialogTitle}
              className={`size-[44px] items-center justify-center ${size === 'desktop' ? 'hidden lg:flex' : 'flex lg:hidden'}`}
              data-testid={size === 'desktop' ? 'open-search-btn' : 'open-search-btn-mobile'}
            >
              <Search className="size-[20px]" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={switchLocale}
            aria-label={copy.localeSwitcher[`${targetLocale}Aria`]}
            className="size-[44px]"
            data-testid={`locale-btn-${targetLocale}`}
          >
            {copy.localeSwitcher[`${targetLocale}Label`]}
          </button>
          <button
            ref={menuButton}
            type="button"
            onClick={() => setOverlay(menuOpen ? null : 'menu')}
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? 'mobile-nav-drawer' : undefined}
            aria-label={menuOpen ? copy.header.closeMenu : copy.header.openMenu}
            className="flex size-[44px] items-center justify-center lg:hidden"
            data-testid="mobile-menu-btn"
          >
            {menuOpen ? <X className="size-[20px]" aria-hidden="true" /> : <Menu className="size-[20px]" aria-hidden="true" />}
          </button>
        </div>
        {menuOpen && (
          <nav
            id="mobile-nav-drawer"
            aria-label={copy.header.mobileNavAria}
            className="absolute inset-x-0 top-full max-h-[calc(100dvh-var(--header-height))] overflow-y-auto overscroll-contain rounded-b-xl bg-[#0d3030] px-3 pb-2 shadow-xl lg:hidden"
          >
            {links}
          </nav>
        )}
      </header>
      <SearchDialog
        open={searchOpen}
        restoredQuery={journey.restoredSearch?.query}
        restoreFocus={journey.restoredSearch?.restoreFocus}
        onClose={closeSearch}
        locale={locale}
        originRegion={parseExploreState(searchParams).region}
      />
    </>
  );
}
