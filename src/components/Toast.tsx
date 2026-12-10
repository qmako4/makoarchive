import { useApp } from '../context/AppContext';
import { CheckIcon } from './Icons';

export function Toast() {
  const { toast } = useApp();
  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-[80] md:bottom-6 flex justify-center px-4">
      {toast && (
        <div className="flex animate-rise items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-[13px] font-medium text-paper shadow-xl dark:bg-paper dark:text-ink">
          <CheckIcon width={15} height={15} /> {toast}
        </div>
      )}
    </div>
  );
}
