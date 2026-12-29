import type { ReactNode } from 'react';

export function PaperFrame({ children, navigation }: { children: ReactNode; navigation?: ReactNode }) {
  return (
    <main className="px-2 pt-[calc(var(--header-height)+8px)] pb-8 sm:px-5 lg:px-8">
      {navigation}
      <div className="mx-auto max-w-[1080px] rounded-[14px] bg-(--evo-paper) px-4 py-5 text-(--evo-ink) [overflow-wrap:anywhere] sm:p-8">
        {children}
      </div>
    </main>
  );
}
