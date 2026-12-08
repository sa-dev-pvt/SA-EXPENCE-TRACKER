import {
  ArrowLeftRight,
  Award,
  Briefcase,
  Building2,
  Car,
  Coffee,
  Dumbbell,
  Gift,
  GraduationCap,
  Heart,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  Receipt,
  SendHorizontal,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

export const CUSTOM_CATEGORIES_STORAGE_KEY = 'sa_expence_custom_categories';

export const ICON_REGISTRY = {
  ArrowLeftRight,
  Utensils,
  ShoppingCart,
  Car,
  Receipt,
  Home,
  ShoppingBag,
  HeartPulse,
  Briefcase,
  Building2,
  Laptop,
  TrendingUp,
  Award,
  Gift,
  Wallet,
  Coffee,
  Heart,
  Zap,
  Smartphone,
  GraduationCap,
  Plane,
  Dumbbell,
  Tag,
  SendHorizontal,
};

export const CURATED_CUSTOM_ICONS = [
  { key: 'Coffee', label: 'Coffee' },
  { key: 'Car', label: 'Car' },
  { key: 'Home', label: 'Home' },
  { key: 'Heart', label: 'Heart' },
  { key: 'Briefcase', label: 'Briefcase' },
  { key: 'Gift', label: 'Gift' },
  { key: 'Zap', label: 'Zap' },
  { key: 'Smartphone', label: 'Phone' },
  { key: 'GraduationCap', label: 'Study' },
  { key: 'Plane', label: 'Plane' },
  { key: 'Dumbbell', label: 'Fitness' },
  { key: 'Tag', label: 'Tag' },
];

export const DEFAULT_CATEGORIES = {
  expense: [
    {
      id: 'food',
      name: 'Food',
      icon: 'Utensils',
      badgeClass:
        'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400',
    },
    {
      id: 'groceries',
      name: 'Groceries',
      icon: 'ShoppingCart',
      badgeClass:
        'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    },
    {
      id: 'travel',
      name: 'Travel',
      icon: 'Car',
      badgeClass:
        'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
    },
    {
      id: 'bills',
      name: 'Bills',
      icon: 'Receipt',
      badgeClass:
        'bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400',
    },
    {
      id: 'rent',
      name: 'Rent',
      icon: 'Home',
      badgeClass:
        'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
    },
    {
      id: 'shopping',
      name: 'Shopping',
      icon: 'ShoppingBag',
      badgeClass:
        'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400',
    },
    {
      id: 'medical',
      name: 'Medical',
      icon: 'HeartPulse',
      badgeClass:
        'bg-red-50 text-red-600 dark:bg-red-950/60 dark:text-red-400',
    },
  ],
  income: [
    {
      id: 'salary',
      name: 'Salary',
      icon: 'Briefcase',
      badgeClass:
        'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
    },
    {
      id: 'business',
      name: 'Business',
      icon: 'Building2',
      badgeClass:
        'bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-400',
    },
    {
      id: 'freelance',
      name: 'Freelance',
      icon: 'Laptop',
      badgeClass:
        'bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-400',
    },
    {
      id: 'investment',
      name: 'Investment',
      icon: 'TrendingUp',
      badgeClass:
        'bg-green-50 text-green-600 dark:bg-green-950/60 dark:text-green-400',
    },
    {
      id: 'bonus',
      name: 'Bonus',
      icon: 'Award',
      badgeClass:
        'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400',
    },
    {
      id: 'gift',
      name: 'Gift',
      icon: 'Gift',
      badgeClass:
        'bg-pink-50 text-pink-600 dark:bg-pink-950/60 dark:text-pink-400',
    },
    {
      id: 'other',
      name: 'Other',
      icon: 'Wallet',
      badgeClass:
        'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    },
  ],
};

// Legacy sample-data aliases so pre-seeded entries match cleanly
const LEGACY_CATEGORY_ALIASES = {
  dining: {
    id: 'food',
    name: 'Food',
    icon: 'Coffee',
    badgeClass:
      'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400',
  },
  transport: {
    id: 'travel',
    name: 'Travel',
    icon: 'Car',
    badgeClass:
      'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
  },
  transfer: {
    id: 'transfer',
    name: 'Transfer',
    icon: 'SendHorizontal',
    badgeClass:
      'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400',
  },
  bank_to_wallet: {
    id: 'bank_to_wallet',
    name: 'Bank -> Wallet',
    icon: 'ArrowLeftRight',
    badgeClass:
      'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
  },
  wallet_to_bank: {
    id: 'wallet_to_bank',
    name: 'Wallet -> Bank',
    icon: 'ArrowLeftRight',
    badgeClass:
      'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
  },
};

export function loadCustomCategories() {
  try {
    const raw = localStorage.getItem(CUSTOM_CATEGORIES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return {
          expense: Array.isArray(parsed.expense) ? parsed.expense : [],
          income: Array.isArray(parsed.income) ? parsed.income : [],
        };
      }
    }
  } catch {
    // Ignore storage errors
  }
  return { expense: [], income: [] };
}

export function saveCustomCategories(customCategories) {
  try {
    localStorage.setItem(
      CUSTOM_CATEGORIES_STORAGE_KEY,
      JSON.stringify(customCategories)
    );
  } catch {
    // Ignore storage errors
  }
}

export function getCategoriesForType(type, customCategories) {
  const defaults = DEFAULT_CATEGORIES[type] || DEFAULT_CATEGORIES.expense;
  const custom = (customCategories && customCategories[type]) || [];
  return [...defaults, ...custom];
}

export function resolveCategoryMeta(categoryId, type, customCategories) {
  if (type === 'transfer') {
    const transferAlias = LEGACY_CATEGORY_ALIASES[categoryId] || {
      id: categoryId || 'bank_to_wallet',
      name: 'Pocket Transfer',
      icon: 'ArrowLeftRight',
      badgeClass:
        'bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400',
    };
    return {
      ...transferAlias,
      IconComponent: ICON_REGISTRY[transferAlias.icon] || ArrowLeftRight,
    };
  }

  const list = getCategoriesForType(type, customCategories);
  const found = list.find((c) => c.id === categoryId);
  if (found) {
    return {
      ...found,
      IconComponent: ICON_REGISTRY[found.icon] || Wallet,
    };
  }

  const alias = LEGACY_CATEGORY_ALIASES[categoryId];
  if (alias) {
    return {
      ...alias,
      IconComponent: ICON_REGISTRY[alias.icon] || Wallet,
    };
  }

  return {
    id: categoryId || 'other',
    name: categoryId ? categoryId.charAt(0).toUpperCase() + categoryId.slice(1) : 'Other',
    icon: 'Wallet',
    badgeClass:
      'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    IconComponent: Wallet,
  };
}

export function normalizeCategoryIdForForm(categoryId, type, customCategories) {
  const list = getCategoriesForType(type, customCategories);
  if (list.some((c) => c.id === categoryId)) return categoryId;
  const alias = LEGACY_CATEGORY_ALIASES[categoryId];
  if (alias && list.some((c) => c.id === alias.id)) return alias.id;
  return list[0]?.id || 'other';
}
