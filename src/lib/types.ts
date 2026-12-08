export type ThemePref = 'system' | 'light' | 'dark';
export type Frequency = 'weekly' | 'monthly' | 'yearly';
export type ExpenseSource = 'manual' | 'csv' | 'recurring';

export interface Profile {
  currency: string;
  monthStartDay: number;
  theme: ThemePref;
  navTransparency?: number;
  initialized: boolean;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  isDefault: boolean;
  keywords: string[];
}

export interface Expense {
  id: string;
  amount: number;
  categoryId: string;
  title: string;
  date: string; // YYYY-MM-DD
  note: string;
  rawDescription?: string;
  source: ExpenseSource;
  importHash?: string;
  recurringRuleId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Budget {
  id: string;
  categoryId: 'overall' | string;
  monthlyLimit: number;
}

export interface RecurringRule {
  id: string;
  title: string;
  amount: number;
  categoryId: string;
  frequency: Frequency;
  nextDueDate: string;
  isActive: boolean;
  /** Original day-of-month, used to avoid drift (31st → 28th → 28th…). */
  anchorDay?: number;
}
