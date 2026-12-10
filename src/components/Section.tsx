import type { ReactNode } from 'react';

interface Props {
  eyebrow: string;
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  id?: string;
}

export function Section({ eyebrow, title, aside, children, id }: Props) {
  return (
    <section id={id} className="scroll-mt-24 border-t border-line pt-10 dark:border-line-dark">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-label text-black/45 dark:text-white/45">{eyebrow}</p>
          <h2 className="mt-2 font-serif text-[2.1rem] leading-none tracking-tight sm:text-[2.5rem]">{title}</h2>
        </div>
        {aside}
      </div>
      {children}
    </section>
  );
}
