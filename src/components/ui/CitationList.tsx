import { ExternalLink } from 'lucide-react';
import type { CitationRef, LocaleCode } from '@/lib/schemas/science';

export function CitationList({
  citations,
  variant = 'paper',
  heading,
  locale: _locale = 'en',
}: {
  citations: CitationRef[];
  variant?: 'dark' | 'paper';
  heading?: string;
  locale?: LocaleCode;
}) {
  const isDark = variant === 'dark';

  return (
    <div>
      {heading && (
        <p
          className={`text-[11px] font-semibold uppercase tracking-[0.1em] ${
            isDark ? 'text-[#9ec2be]' : 'text-[#275653]'
          }`}
        >
          {heading}
        </p>
      )}
      <ul
        className={`space-y-1.5 ${heading ? 'mt-1.5' : ''} ${
          isDark ? 'text-[11px] text-[#a9cac6]' : 'text-xs text-[#182E2C]'
        }`}
      >
        {citations.map((c, idx) => (
          <li key={idx}>
            {c.url ? (
              <a
                href={c.url}
                target="_blank"
                rel="noreferrer"
                className={`inline-flex min-h-11 items-center gap-1 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#B58C4F] ${
                  isDark
                    ? 'text-[#ebd2a4] hover:text-[#F5F1E9]'
                    : 'font-medium text-[#113536] hover:text-[#275653]'
                }`}
              >
                <span>{c.label}</span>
                <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
              </a>
            ) : (
              <span>{c.label}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
