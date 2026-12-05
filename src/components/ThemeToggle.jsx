import { Moon, Sun } from 'lucide-react';

/**
 * Pill-style Sun/Moon theme toggle button placed at the top-right corner of every screen.
 */
export default function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
      onClick={onToggle}
      className="group relative inline-flex h-9 w-16 shrink-0 cursor-pointer items-center rounded-full border border-slate-200 bg-slate-100 p-1 transition-colors duration-200 hover:border-emerald-500/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 dark:border-slate-700 dark:bg-slate-800 dark:focus-visible:ring-offset-slate-900"
      title={isDark ? 'Dark Mode (click for Light)' : 'Light Mode (click for Dark)'}
    >
      <span className="sr-only">Toggle Light or Dark Mode</span>
      <span className="flex w-full items-center justify-between px-1.5 text-slate-400 dark:text-slate-500">
        <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
        <Moon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
      </span>
      <span
        className={`pointer-events-none absolute top-1 left-1 flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-sm ring-1 ring-slate-900/5 transition-transform duration-200 dark:bg-slate-900 dark:ring-white/10 ${
          isDark ? 'translate-x-7' : 'translate-x-0'
        }`}
      >
        {isDark ? (
          <Moon className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
        ) : (
          <Sun className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
        )}
      </span>
    </button>
  );
}
