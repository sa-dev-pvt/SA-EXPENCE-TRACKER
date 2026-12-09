import { useEffect } from 'react';
import { Cloud, X } from 'lucide-react';

export default function CloudPromptModal({
  isOpen,
  onEnableCloud,
  onDismiss,
}) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onDismiss();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onDismiss]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cloud-prompt-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/55 p-4 backdrop-blur-xs sm:items-center"
      onClick={onDismiss}
    >
      <div
        className="animate-screen-enter relative w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Close cloud backup prompt"
          className="absolute top-4 right-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-[#059669] dark:bg-emerald-950/60 dark:text-emerald-400">
          <Cloud className="h-7 w-7" aria-hidden="true" />
        </div>

        <h3
          id="cloud-prompt-modal-title"
          className="mt-4 text-base font-bold text-slate-900 dark:text-white"
        >
          Enable Cloud Storage Backup?
        </h3>

        <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Back up your expenses with Gmail so you never lose data if you change
          phones.
        </p>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onEnableCloud}
            className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full bg-[#059669] px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 active:scale-[0.99]"
          >
            Enable Cloud Storage
          </button>

          <button
            type="button"
            onClick={onDismiss}
            className="flex h-11 w-full cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-slate-50 px-4 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Maybe Later
          </button>
        </div>
      </div>
    </div>
  );
}
