import { validJournalDate, type JournalStorage } from './journal';

export const EXPENSE_KEY = 'aaroh.expenses.v1';
export const CATEGORIES = ['Stay', 'Transport', 'Food', 'Activities', 'Shopping', 'Other'] as const;
export type Category = typeof CATEGORIES[number];
export interface Expense { id: string; date: string; category: Category; description: string; paise: number }
export interface Ledger { id: string; name: string; budgetPaise: number; travellers: number; expenses: Expense[] }
export interface ExpenseBook { revision: number; ledgers: Ledger[] }
const moneyValid = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) >= 0 && Number(n) <= 100000000;
export function parseINR(value: string): number {
  if (!/^(0|[1-9]\d{0,6})(\.\d{1,2})?$/.test(value.trim())) throw new Error('Enter INR using digits and up to two decimal places.');
  const [whole, decimal = ''] = value.trim().split('.');
  const paise = Number(whole) * 100 + Number(decimal.padEnd(2, '0'));
  if (!moneyValid(paise)) throw new Error('Enter an amount up to ₹10,00,000.');
  return paise;
}
export const formatINR = (paise: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(paise / 100);
const validId = (s: unknown): s is string => typeof s === 'string' && s.length > 0 && s.length <= 100;
const validText = (s: unknown, max: number): s is string => typeof s === 'string' && s.trim().length > 0 && s.length <= max;
function validExpense(e: Expense): boolean {
  return !!e && validId(e.id) && validJournalDate(e.date) && CATEGORIES.includes(e.category) && validText(e.description, 160) && moneyValid(e.paise) && e.paise > 0;
}
function validLedger(l: Ledger): boolean {
  return !!l && validId(l.id) && validText(l.name, 80) && moneyValid(l.budgetPaise) && Number.isInteger(l.travellers) && l.travellers >= 1 && l.travellers <= 50 && Array.isArray(l.expenses) && l.expenses.length <= 500 && l.expenses.every(validExpense) && new Set(l.expenses.map(e => e.id)).size === l.expenses.length;
}
export function readExpenses(storage: JournalStorage): ExpenseBook {
  const raw = storage.getItem(EXPENSE_KEY);
  if (raw === null) return { revision: 0, ledgers: [] };
  try {
    const b = JSON.parse(raw) as ExpenseBook;
    if (!b || !Number.isSafeInteger(b.revision) || b.revision < 0 || !Array.isArray(b.ledgers) || b.ledgers.length > 20 || !b.ledgers.every(validLedger) || new Set(b.ledgers.map(l => l.id)).size !== b.ledgers.length) throw new Error();
    return b;
  } catch { throw new Error('Saved expenses could not be read. Existing data is preserved; retry or export a backup from a working tab.'); }
}
// Re-read before mutation; stale screens must reload instead of overwriting another tab.
// localStorage does not provide a transaction across simultaneous browser processes.
export function writeLedger(storage: JournalStorage, revision: number, ledger: Ledger, remove = false): ExpenseBook {
  if (!validLedger(ledger)) throw new Error('Check the trip name, budget, travellers, expense date and positive amount.');
  const current = readExpenses(storage);
  if (current.revision !== revision) throw new Error('Expenses changed in another tab. Reload saved expenses before saving your draft.');
  const next = { revision: revision + 1, ledgers: remove ? current.ledgers.filter(l => l.id !== ledger.id) : [ledger, ...current.ledgers.filter(l => l.id !== ledger.id)] };
  if (next.ledgers.length > 20) throw new Error('This browser supports 20 trips. Export and remove an old trip first.');
  try { storage.setItem(EXPENSE_KEY, JSON.stringify(next)); } catch { throw new Error('Browser storage is full or unavailable. Your draft and previous saved expenses are kept.'); }
  return next;
}
export function expenseTotals(ledger: Ledger) {
  const categories: Record<string, number> = {}, days: Record<string, number> = {};
  let spent = 0;
  for (const e of ledger.expenses) { spent += e.paise; categories[e.category] = (categories[e.category] || 0) + e.paise; days[e.date] = (days[e.date] || 0) + e.paise; }
  return { spent, remaining: ledger.budgetPaise - spent, categories, days, perPerson: Math.floor(spent / ledger.travellers), remainder: spent % ledger.travellers };
}
export interface CategoryBreakdownItem {
  category: Category;
  paise: number;
  count: number;
  sharePct: number;
}
export function categoryBreakdown(ledger: Ledger): CategoryBreakdownItem[] {
  const counts: Partial<Record<Category, { paise: number; count: number }>> = {};
  let spent = 0;
  for (const e of ledger.expenses) {
    spent += e.paise;
    const prev = counts[e.category] ?? { paise: 0, count: 0 };
    counts[e.category] = { paise: prev.paise + e.paise, count: prev.count + 1 };
  }
  return CATEGORIES.flatMap((category) => {
    const entry = counts[category];
    if (!entry) return [];
    const sharePct = spent > 0 ? Math.round((entry.paise * 100) / spent) : 0;
    return [{ category, paise: entry.paise, count: entry.count, sharePct }];
  }).sort((a, b) => b.paise - a.paise || a.category.localeCompare(b.category));
}
export function budgetProgress(budgetPaise: number, spentPaise: number) {
  if (budgetPaise <= 0) {
    return { ratio: spentPaise > 0 ? 1 : 0, pct: spentPaise > 0 ? 100 : 0, overBudget: spentPaise > 0, unbudgeted: true };
  }
  const rawPct = Math.round((spentPaise * 100) / budgetPaise);
  return {
    ratio: Math.min(1, Math.max(0, spentPaise / budgetPaise)),
    pct: rawPct,
    overBudget: spentPaise > budgetPaise,
    unbudgeted: false,
  };
}
export function ledgerSummary(ledger: Ledger) {
  const { spent, remaining } = expenseTotals(ledger);
  return {
    id: ledger.id,
    name: ledger.name,
    budgetPaise: ledger.budgetPaise,
    spentPaise: spent,
    remainingPaise: remaining,
    expenseCount: ledger.expenses.length,
    travellers: ledger.travellers,
  };
}
const csvCell = (value: string) => '"' + (/^[\s]*[=+\-@\t\r]/.test(value) ? "'" + value : value).replace(/"/g, '""') + '"';
export function expenseCSV(ledger: Ledger): string {
  const t = expenseTotals(ledger);
  const rows = [ ['Trip', ledger.name], ['Currency', 'INR'], ['Planned budget', (ledger.budgetPaise / 100).toFixed(2)], ['Actual total', (t.spent / 100).toFixed(2)], ['Remaining', (t.remaining / 100).toFixed(2)], ['Travellers', String(ledger.travellers)], [], ['Date', 'Category', 'Description', 'Actual INR'], ...[...ledger.expenses].sort((a, b) => a.date.localeCompare(b.date)).map(e => [e.date, e.category, e.description, (e.paise / 100).toFixed(2)]) ];
  // All text is quoted and spreadsheet formula prefixes are escaped.
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
