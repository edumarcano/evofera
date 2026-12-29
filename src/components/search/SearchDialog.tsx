'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ArrowRight, Search, X } from 'lucide-react';
import type { LocaleCode } from '@/lib/schemas/science';
import { orderedSearchGroups, searchAtlasContent, type SearchResultItem } from '@/lib/search/atlas-search';
import { buildExploreUrl } from '@/lib/state/explore-url';
import { useDialogFocusTrap } from '@/lib/ui/use-dialog-focus-trap';
import { getUiCopy } from '@/content/locales/en';
import { CONTENT_REGISTRY } from '@/content/registry';

export function SearchDialog({
  open,
  onClose,
  locale = 'en',
  originRegion,
  restoredQuery,
  restoreFocus,
}: {
  open: boolean;
  onClose: () => void;
  locale?: LocaleCode;
  originRegion?: string;
  restoredQuery?: string;
  restoreFocus?: () => () => void;
}) {
  const copy = getUiCopy(locale).search;
  const [editedQuery, setEditedQuery] = useState<string>();
  const query = editedQuery ?? restoredQuery ?? '';
  const dialogPanelRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useDialogFocusTrap({
    open,
    onClose,
    containerRef: dialogPanelRef,
    initialFocusRef: inputRef,
    onAfterClose: () => setEditedQuery(undefined),
  });

  // Let the trap capture the opener before restoring a particular result.
  useEffect(() => {
    if (open) return restoreFocus?.();
  }, [open, restoreFocus]);

  // Phone keyboards can resize the visual viewport without changing dvh.
  useEffect(() => {
    const viewport = window.visualViewport;
    const overlay = dialogPanelRef.current?.parentElement;
    if (!open || !viewport || !overlay) return;
    const resize = () => {
      overlay.style.height = viewport.height + 'px';
      overlay.style.top = viewport.offsetTop + 'px';
    };
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
    };
  }, [open]);

  const results = useMemo(
    () => searchAtlasContent(query, { locale, originRegion }),
    [query, locale, originRegion]
  );

  if (!open || typeof document === 'undefined') return null;

  const groups = orderedSearchGroups(results).map(key => ({
    key, label: copy.groups[key], items: results[key],
  }));

  function edit(value: string) {
    setEditedQuery(value);
    if (listRef.current) listRef.current.scrollTop = 0;
  }

  function handleKeys(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing || event.keyCode === 229) {
      event.stopPropagation();
      return;
    }
    if (event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return;
    const input = inputRef.current;
    if (!input || !listRef.current) return;
    const links = Array.from(listRef.current.querySelectorAll('a'));
    if (event.key === 'Enter' && event.target === input && query.trim()) {
      event.preventDefault();
      links[0]?.click();
      return;
    }
    if (!links.length || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) return;
    const choices = [input, ...links];
    const index = choices.findIndex(node => node === event.target);
    if (index < 0) return;
    event.preventDefault();
    const step = event.key === 'ArrowDown' ? 1 : -1;
    choices[(index + step + choices.length) % choices.length].focus();
  }

  function follow(event: MouseEvent<HTMLAnchorElement>) {
    if (!event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey &&
        !event.altKey && event.button === 0) onClose();
  }

  function row(item: SearchResultItem) {
    const id = `search-result-${item.group}-${item.id}`;
    return (
      <li key={id}>
        <Link href={item.href} onClick={follow} data-testid={id}
          className="flex min-h-11 items-center justify-between gap-3 rounded-lg px-2 py-2.5 hover:bg-[#275653]/10 focus-visible:outline-2 focus-visible:outline-[#275653]">
          <span className="min-w-0 [overflow-wrap:anywhere]">
            <strong className="block text-base font-semibold text-[#113536]">{item.title}</strong>
            <span className="block text-sm text-[#275653]">{item.subtitle}</span>
          </span>
          <ArrowRight className="size-4 shrink-0 text-[#275653]" aria-hidden="true" />
        </Link>
      </li>
    );
  }

  const examples = !query.trim() && [
    searchAtlasContent('T. rex', { locale, originRegion }).species[0],
    searchAtlasContent('Sue', { locale, originRegion }).specimens[0],
    searchAtlasContent('Morrison', { locale, originRegion }).regions[0],
    searchAtlasContent('230 Ma', { locale, originRegion }).epochs[0],
  ].filter(Boolean);

  return createPortal(
    <div
      className="fixed inset-x-0 top-0 z-50 flex h-dvh items-start justify-center bg-black/65 p-2 backdrop-blur-sm sm:p-6 sm:pt-[min(8vh,5rem)]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="atlas-search-title"
      data-testid="search-dialog"
      data-journey-search
      onKeyDown={handleKeys}
      onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#275653] bg-[#F5F1E9] text-[#182E2C] shadow-2xl focus:outline-none sm:max-h-[min(100%,80dvh)]"
      >
        <div className="flex shrink-0 items-center justify-between gap-2 px-3 py-1.5 sm:px-5 sm:py-3">
          <h2 id="atlas-search-title" className="font-display text-xl font-semibold text-[#113536]">
            {copy.dialogTitle}
          </h2>
          <kbd className="ml-auto hidden text-xs sm:block">{copy.shortcutHint}</kbd>
          <button type="button" onClick={onClose} aria-label={copy.closeLabel}
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-[#275653]/30"
            data-testid="close-search-btn">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <div className="mx-3 mb-2 flex shrink-0 items-center gap-2 rounded-xl border border-[#275653]/40 bg-white/75 pl-3 pr-1 focus-within:border-[#113536] sm:mx-5">
          <Search className="size-4 shrink-0 text-[#275653]" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            autoComplete="off"
            enterKeyHint="search"
            value={query}
            onChange={event => edit(event.target.value)}
            placeholder={copy.placeholder}
            aria-label={copy.dialogTitle}
            className="min-h-11 min-w-0 flex-1 bg-transparent text-base placeholder:text-[#275653]/75 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            data-testid="search-input"
          />
          {query && (
            <button type="button" onClick={() => { edit(''); inputRef.current?.focus(); }}
              aria-label={copy.clearLabel}
              className="flex size-11 shrink-0 items-center justify-center rounded-lg text-[#275653]"
              data-testid="clear-search-btn">
              <X className="size-4" aria-hidden="true" />
            </button>
          )}
        </div>
        <div ref={listRef} data-search-list data-testid="search-results"
          className="min-h-0 overflow-y-auto overscroll-contain px-3 pb-3 sm:px-5 sm:pb-5">
          <p role="status" className="px-2 py-2 text-sm text-[#275653]">
            {examples ? copy.examples : results.totalCount
              ? copy.resultCount.replace('{count}', String(results.totalCount)) : copy.noResults}
          </p>
          {examples ? (
            <>
              <ul className="divide-y divide-[#275653]/20">{examples.map(row)}</ul>
              <Link href={buildExploreUrl('/species', { locale })} onClick={follow}
                data-testid="search-all-species"
                className="mt-2 flex min-h-11 items-center justify-between rounded-lg bg-[#113536] px-3 text-sm font-semibold text-[#F5F1E9]">
                {copy.allSpecies.replace('{count}', String(CONTENT_REGISTRY.speciesSummaries.length))}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </>
          ) : groups.map(group => group.items.length > 0 && (
            <section key={group.key} aria-label={group.label} className="mb-3">
              <h3 className="px-2 pt-2 text-xs font-semibold uppercase tracking-wider text-[#275653]">
                {group.label} ({group.items.length})
              </h3>
              <ul className="divide-y divide-[#275653]/20">{group.items.map(row)}</ul>
            </section>
          ))}
        </div>
      </div>
    </div>,
    document.body
  );
}
