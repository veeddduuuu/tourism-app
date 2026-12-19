import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXPENSE_KEY, budgetProgress, categoryBreakdown, expenseCSV, expenseTotals, ledgerSummary, parseINR, readExpenses, writeLedger, type Ledger } from './expenses';
const ledger = (): Ledger => ({ id: 'trip-a', name: 'Jaipur', budgetPaise: 10000, travellers: 3, expenses: [{ id: 'food', date: '2026-11-09', category: 'Food', description: 'Lunch', paise: 1001 }] });
const store = () => { const map = new Map<string, string>(); return { getItem: (k: string) => map.get(k) ?? null, setItem: (k: string, v: string) => { map.set(k, v); } }; };
test('INR parsing rejects precision loss, negative/invalid amounts and enforces bounds', () => {
  assert.equal(parseINR('0.29'), 29); assert.equal(parseINR('1000000.00'), 100000000);
  for (const s of ['-1', '1.001', '1e3', 'NaN', 'Infinity', '1,000', '1000000.01', '', '01']) assert.throws(() => parseINR(s));
});
test('actual totals reconcile categories/days, exact split remainder and overspend', () => {
  const l = ledger(); l.expenses.push({ ...l.expenses[0], id: 'stay', category: 'Stay', paise: 10000 });
  assert.deepEqual(expenseTotals(l), { spent: 11001, remaining: -1001, categories: { Food: 1001, Stay: 10000 }, days: { '2026-11-09': 11001 }, perPerson: 3667, remainder: 0 });
  l.expenses.pop(); assert.equal(expenseTotals(l).remainder, 2);
});
test('separate trips survive serialization, edit and deletion without mixing expenses', () => {
  const s = store(); let b = writeLedger(s, 0, ledger()); b = writeLedger(s, b.revision, { ...ledger(), id: 'trip-b', expenses: [] });
  assert.equal(readExpenses(s).ledgers.find(l => l.id === 'trip-b')!.expenses.length, 0);
  b = writeLedger(s, b.revision, { ...ledger(), expenses: [{ ...ledger().expenses[0], paise: 55 }] });
  assert.equal(readExpenses(s).ledgers[0].expenses[0].paise, 55);
  writeLedger(s, b.revision, ledger(), true); assert.equal(readExpenses(s).ledgers.length, 1);
});
test('corrupt, duplicate, invalid dates and stale drafts preserve saved data', () => {
  const s = store(); writeLedger(s, 0, ledger()); const before = s.getItem(EXPENSE_KEY);
  assert.throws(() => writeLedger(s, 0, ledger()), /another tab/); assert.equal(s.getItem(EXPENSE_KEY), before);
  for (const expenses of [[{ ...ledger().expenses[0], date: '2026-02-30' }], [ledger().expenses[0], ledger().expenses[0]], [{ ...ledger().expenses[0], paise: 0 }]]) assert.throws(() => writeLedger(s, 1, { ...ledger(), expenses }));
  s.setItem(EXPENSE_KEY, '{bad'); assert.throws(() => writeLedger(s, 1, ledger()), /preserved/); assert.equal(s.getItem(EXPENSE_KEY), '{bad');
});
test('quota failure keeps prior data; CSV escapes user formulas, commas and quotes', () => {
  const s = store(); writeLedger(s, 0, ledger()); const before = s.getItem(EXPENSE_KEY);
  assert.throws(() => writeLedger({ ...s, setItem: () => { throw new Error('quota'); } }, 1, ledger()), /full/); assert.equal(s.getItem(EXPENSE_KEY), before);
  const l = ledger(); l.name = '=HYPERLINK("bad")'; l.expenses[0].description = 'Tea, "snack"';
  const csv = expenseCSV(l); assert.ok(csv.includes('"\'=HYPERLINK(""bad"")"')); assert.ok(csv.includes('"Tea, ""snack"""')); assert.ok(csv.includes('"10.01"'));
});
test('category breakdown, budget progress and ledger summary reconcile exact paise totals', () => {
  const l = ledger();
  l.expenses.push(
    { id: 'stay', date: '2026-11-09', category: 'Stay', description: 'Hotel', paise: 6000 },
    { id: 'tea', date: '2026-11-10', category: 'Food', description: 'Chai', paise: 999 },
  );
  const breakdown = categoryBreakdown(l);
  assert.deepEqual(breakdown, [
    { category: 'Stay', paise: 6000, count: 1, sharePct: 75 },
    { category: 'Food', paise: 2000, count: 2, sharePct: 25 },
  ]);
  assert.deepEqual(budgetProgress(10000, 8000), { ratio: 0.8, pct: 80, overBudget: false, unbudgeted: false });
  assert.deepEqual(budgetProgress(10000, 12500), { ratio: 1, pct: 125, overBudget: true, unbudgeted: false });
  assert.deepEqual(budgetProgress(0, 500), { ratio: 1, pct: 100, overBudget: true, unbudgeted: true });
  assert.deepEqual(ledgerSummary(l), {
    id: 'trip-a', name: 'Jaipur', budgetPaise: 10000, spentPaise: 8000, remainingPaise: 2000, expenseCount: 3, travellers: 3,
  });
});
