'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { LocaleCode } from '@/lib/schemas/science';
import { searchAtlasContent, type SearchResultItem } from '@/lib/search/atlas-search';
import { uiCopyEn } from '@/content/locales/en';

export function SearchDialog({
  open,
  onClose,
  locale = 'en',
  originMa,
  originRegion,
}: {
  open: boolean;
  onClose: () => void;
  locale?: LocaleCode;
  originMa?: number;
  originRegion?: string;
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (open) {
      if (!wasOpenRef.current) {
        previouslyFocusedRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
      }
      wasOpenRef.current = true;
      inputRef.current?.focus();

      const onKeyDown = (e: KeyboardEvent) => {
        if (e.key === 'Escape') onCloseRef.current();
      };
      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }

    if (wasOpenRef.current) {
      wasOpenRef.current = false;
      setQuery('');
      const previous = previouslyFocusedRef.current;
      previouslyFocusedRef.current = null;
      if (previous && previous.isConnected) {
        previous.focus();
      }
    }
    return undefined;
  }, [open]);

  const results = useMemo(
    () => searchAtlasContent(query, { locale, originMa, originRegion }),
    [query, locale, originMa, originRegion]
  );

  if (!open || typeof document === 'undefined') return null;

  const groups: Array<{ key: keyof Omit<typeof results, 'totalCount'>; label: string; items: SearchResultItem[] }> = [
    { key: 'epochs', label: uiCopyEn.search.groups.epochs, items: results.epochs },
    { key: 'regions', label: uiCopyEn.search.groups.regions, items: results.regions },
    { key: 'species', label: uiCopyEn.search.groups.species, items: results.species },
    { key: 'specimens', label: uiCopyEn.search.groups.specimens, items: results.specimens },
  ];

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 p-3 pt-16 backdrop-blur-sm sm:p-6 sm:pt-20"
      role="dialog"
      aria-modal="true"
      aria-labelledby="atlas-search-title"
      data-testid="search-dialog"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="max-h-[80dvh] w-full max-w-2xl overflow-hidden rounded-2xl border border-[#275653] bg-[#F5F1E9] text-[#182E2C] shadow-2xl flex flex-col">
        <div className="flex items-center justify-between gap-3 border-b border-[#275653]/25 px-4 py-3.5 sm:px-5">
          <h2 id="atlas-search-title" className="font-display text-xl font-semibold text-[#113536]">
            {uiCopyEn.search.dialogTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={uiCopyEn.search.closeLabel}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-[#275653]/30 bg-white/80 text-[#113536] transition-colors hover:border-[#B58C4F] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
            data-testid="close-search-btn"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Search Input Bar */}
        <div className="border-b border-[#275653]/20 bg-white/75 px-4 py-3 sm:px-5">
          <div className="flex min-h-11 items-center gap-2 rounded-xl border border-[#275653]/40 bg-[#F5F1E9] px-3 focus-within:border-[#113536]">
            <Search className="h-4 w-4 shrink-0 text-[#275653]" aria-hidden="true" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={uiCopyEn.search.placeholder}
              aria-label={uiCopyEn.search.dialogTitle}
              className="min-h-11 w-full bg-transparent text-sm text-[#182E2C] placeholder:text-[#275653]/75 focus:outline-none"
              data-testid="search-input"
            />
            {query && (
              <button
                type="button"
                onClick={() => {
                  setQuery('');
                  inputRef.current?.focus();
                }}
                aria-label={uiCopyEn.search.clearLabel}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[#275653] hover:text-[#113536] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                data-testid="clear-search-btn"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5" data-testid="search-results">
          {!query.trim() ? (
            <p className="text-sm text-[#275653]">{uiCopyEn.search.emptyPrompt}</p>
          ) : results.totalCount === 0 ? (
            <p className="text-sm text-[#275653]">{uiCopyEn.search.noResults}</p>
          ) : (
            <div className="space-y-5">
              {groups.map(
                (group) =>
                  group.items.length > 0 && (
                    <section key={group.key} aria-label={group.label}>
                      <h3 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#275653]">
                        {group.label} ({group.items.length})
                      </h3>
                      <ul className="mt-2 space-y-2">
                        {group.items.map((item) => (
                          <li key={`${group.key}-${item.id}`}>
                            <Link
                              href={item.href}
                              onClick={onClose}
                              className="flex min-h-11 items-center justify-between gap-3 rounded-xl border border-[#275653]/25 bg-white/85 px-3.5 py-2.5 text-left transition-colors hover:border-[#B58C4F] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F]"
                              data-testid={`search-result-${group.key}-${item.id}`}
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-semibold text-[#113536]">
                                  {item.title}
                                </p>
                                <p className="truncate text-xs text-[#275653]">{item.subtitle}</p>
                              </div>
                              <ArrowUpRight className="h-4 w-4 shrink-0 text-[#B58C4F]" aria-hidden="true" />
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )
              )}
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
