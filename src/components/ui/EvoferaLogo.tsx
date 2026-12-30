import { getUiCopy, type LocaleCode } from '@/content/locales/en';

interface EvoferaLogoProps {
  locale: LocaleCode;
  background: 'dark' | 'light';
  variant?: 'full' | 'mark';
}

export function EvoferaLogo({ locale, background, variant = 'full' }: EvoferaLogoProps) {
  const name = getUiCopy(locale).brand.name;
  const dark = background === 'dark';
  const mark = (
    <img
      src={dark ? '/first-flight.svg' : '/first-flight-light.svg'}
      alt={variant === 'mark' ? name : ''}
      width="32"
      height="32"
      className="size-7 shrink-0 lg:size-8"
    />
  );
  if (variant === 'mark') return mark;

  return (
    <span className={`inline-flex items-center gap-2 ${dark ? 'text-[var(--evo-paper)]' : 'text-[var(--evo-forest)]'}`}>
      {mark}
      <span className="font-display text-[26px] leading-none font-semibold tracking-[-0.025em] lg:text-[28px]">
        {name}
      </span>
    </span>
  );
}
