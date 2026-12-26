'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { ArrowUpRight, Search, X } from 'lucide-react';
import type { LocaleCode } from '@/lib/schemas/science';
import { searchAtlasContent, type SearchResultItem } from '@/lib/search/atlas-search';
import { useDialogFocusTrap } from '@/lib/ui/use-dialog-focus-trap';
import { getUiCopy } from '@/content/locales/en';
import { CONTENT_REGISTRY } from '@/content/registry';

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
  const copy = getUiCopy(locale);
  const [query, setQuery] = useState('');
  const dialogPanelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const clearQuery = useCallback(() => setQuery(''), []);

  useDialogFocusTrap({
    open,
    onClose,
    containerRef: dialogPanelRef,
    initialFocusRef: inputRef,
    onAfterClose: clearQuery,
  });

  const results = useMemo(
    () => searchAtlasContent(query, { locale, originMa, originRegion }),
    [query, locale, originMa, originRegion]
  );

  if (!open || typeof document === 'undefined') return null;

  const groups: Array<{
    key: keyof Omit<typeof results, 'totalCount'>;
    label: string;
    items: SearchResultItem[];
  }> = [
    { key: 'epochs', label: copy.search.groups.epochs, items: results.epochs },
    { key: 'regions', label: copy.search.groups.regions, items: results.regions },
    { key: 'species', label: copy.search.groups.species, items: results.species },
    { key: 'specimens', label: copy.search.groups.specimens, items: results.specimens },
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
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className="flex max-h-[80dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#275653] bg-[#F5F1E9] text-[#182E2C] shadow-2xl focus:outline-none"
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#275653]/25 px-4 py-3.5 sm:px-5">
          <h2 id="atlas-search-title" className="font-display text-xl font-semibold text-[#113536]">
            {copy.search.dialogTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.search.closeLabel}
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
              placeholder={copy.search.placeholder}
              aria-label={copy.search.dialogTitle}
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
                aria-label={copy.search.clearLabel}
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
            <p className="text-sm text-[#275653]">
              {copy.search.emptyPrompt
                .replace('{epochs}', String(CONTENT_REGISTRY.snapshots.length))
                .replace('{regions}', String(CONTENT_REGISTRY.regions.length))
                .replace('{species}', String(CONTENT_REGISTRY.speciesSummaries.length))
                .replace('{specimens}', String(CONTENT_REGISTRY.specimens.length))}
            </p>
          ) : results.totalCount === 0 ? (
            <p className="text-sm text-[#275653]">{copy.search.noResults}</p>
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
