'use client';

import { useStoryWidget } from '@/components/layout/JourneyProvider';
import { ChevronDown, HelpCircle, Microscope, Sparkles, StickyNote } from 'lucide-react';
import type { StoryWidget } from '@/lib/schemas/science';
import { getUiCopy, resolveText, type LocaleCode } from '@/content/locales/en';

type RevealCardWidgetData = Extract<StoryWidget, { kind: 'reveal_card' }>;

function ModeIcon({ mode }: { mode: RevealCardWidgetData['mode'] }) {
  const cls = 'h-3.5 w-3.5 shrink-0 text-[#9c7435]';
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
  const [open, setOpen] = useStoryWidget(widget.kind, widget.id, false);
  const panelId = `reveal-panel-${widget.id}`;

  return (
    <div
      className="border-l-2 border-[#B58C4F] bg-[#ebe4d4]/70 rounded-r-xl"
      data-testid={`widget-reveal-card-${widget.id}`}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-[#e4dcc8]/75 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#B58C4F]"
        data-testid={`reveal-toggle-${widget.id}`}
      >
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#7a5a26]">
            <ModeIcon mode={widget.mode} />
            <span>{copy.story.widgets.revealModes[widget.mode]}</span>
          </div>
          <p className="font-display text-base font-semibold leading-snug text-[#113536] sm:text-lg">
            {resolveText(widget.prompt, locale)}
          </p>
        </div>

        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#7a5a26]">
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
            className="space-y-2 border-t border-[#275653]/15 px-4 pt-3 pb-3.5 text-sm leading-relaxed text-[#182E2C]"
            data-testid={`reveal-content-${widget.id}`}
          >
            <p>{resolveText(widget.reveal, locale)}</p>

            {widget.analogy && (
              <p className="text-xs italic leading-relaxed text-[#275653]">
                {resolveText(widget.analogy, locale)}
              </p>
            )}

            {widget.citations && widget.citations.length > 0 && (
              <p className="text-[11px] text-[#275653]/85">
                {widget.citations.map((c) => c.label).join(' · ')}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
