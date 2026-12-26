'use client';

import { useState } from 'react';
import { ChevronDown, HelpCircle, Microscope, Sparkles, StickyNote } from 'lucide-react';
import type { StoryWidget } from '@/lib/schemas/science';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';
import { EvidenceBadge } from '@/components/ui/EvidenceBadge';

type RevealCardWidgetData = Extract<StoryWidget, { kind: 'reveal_card' }>;

function ModeIcon({ mode }: { mode: RevealCardWidgetData['mode'] }) {
  const cls = 'h-4 w-4 shrink-0 text-[#B58C4F]';
  switch (mode) {
    case 'question':
      return <HelpCircle className={cls} aria-hidden="true" />;
    case 'fun_fact':
      return <Sparkles className={cls} aria-hidden="true" />;
    case 'closer_look':
      return <Microscope className={cls} aria-hidden="true" />;
    case 'bonus_note':
      return <StickyNote className={cls} aria-hidden="true" />;
  }
}

export function RevealCardWidget({
  widget,
  locale = 'en',
}: {
  widget: RevealCardWidgetData;
  locale?: LocaleCode;
}) {
  const copy = getUiCopy(locale);
  const [open, setOpen] = useState(false);
  const panelId = `reveal-panel-${widget.id}`;

  return (
    <div
      className="overflow-hidden rounded-2xl border border-[#B58C4F]/65 bg-gradient-to-br from-[#113536] to-[#0b2324] text-[#F5F1E9] shadow-md"
      data-testid={`widget-reveal-card-${widget.id}`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#174647]/65 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#ebd2a4] sm:px-5"
        data-testid={`reveal-toggle-${widget.id}`}
      >
        <div className="min-w-0 space-y-1">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#ebd2a4]">
            <ModeIcon mode={widget.mode} />
            <span>{copy.story.widgets.revealModes[widget.mode]}</span>
          </div>
          <p className="font-display text-lg font-semibold leading-snug text-[#F5F1E9]">
            {resolveText(widget.prompt, locale)}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#B58C4F]/60 bg-[#08181a]/70 px-3 py-1.5 text-[11px] font-semibold text-[#ebd2a4]">
          <span className="hidden sm:inline">
            {open ? copy.story.widgets.revealHideHint : copy.story.widgets.revealTapHint}
          </span>
          <ChevronDown
            className={`h-4 w-4 transition-transform duration-300 ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </span>
      </button>

      <div
        id={panelId}
        aria-hidden={!open}
        className={`grid transition-[grid-template-rows] duration-300 ease-out ${
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        }`}
      >
        <div className="overflow-hidden">
          <div
            className="space-y-2.5 border-t border-[#275653] bg-[#08181a]/55 px-4 py-4 text-sm leading-relaxed text-[#e6e1d7] sm:px-5"
            data-testid={`reveal-content-${widget.id}`}
          >
            <p>{resolveText(widget.reveal, locale)}</p>

            {widget.analogy && (
              <p className="rounded-xl border border-[#B58C4F]/40 bg-[#113536]/70 px-3 py-2 text-xs text-[#ebd2a4]">
                {resolveText(widget.analogy, locale)}
              </p>
            )}

            {(widget.evidenceLevel || (widget.citations && widget.citations.length > 0)) && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {widget.evidenceLevel && (
                  <EvidenceBadge level={widget.evidenceLevel} locale={locale} />
                )}
                {widget.citations && widget.citations.length > 0 && (
                  <span className="text-[11px] text-[#9ec2be]">
                    {widget.citations.length} {copy.story.widgets.sourcesCountSuffix}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
