import { Monogram } from './Logo';

export function Footer() {
  return (
    <footer className="mt-20 border-t border-line dark:border-line-dark">
      <div className="mx-auto flex max-w-[1320px] flex-col gap-4 px-4 py-10 text-[12px] text-black/45 dark:text-white/45 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex items-center gap-2.5">
          <Monogram size={22} />
          <span className="font-serif text-base text-ink dark:text-paper">MakoArchive</span>
          <span>· © {new Date().getFullYear()}</span>
        </div>
        <p className="max-w-xl sm:text-right">
          Independent catalogue. Not affiliated with any brand or shopping agent. Agent links may contain referral codes.
          Prices are converted from CNY and are estimates.
        </p>
      </div>
    </footer>
  );
}
