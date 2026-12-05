import { Wallet } from 'lucide-react';

/**
 * Brand wallet icon badge in emerald green (#059669).
 */
export default function WalletBadge({ compact = false }) {
  return (
    <div
      className={`inline-flex items-center justify-center rounded-2xl bg-[#059669] text-white shadow-lg shadow-emerald-600/25 dark:shadow-emerald-950/50 ${
        compact ? 'h-12 w-12' : 'h-16 w-16'
      }`}
    >
      <Wallet
        className={compact ? 'h-6 w-6' : 'h-8 w-8'}
        strokeWidth={2.2}
        aria-hidden="true"
      />
    </div>
  );
}
