import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { GUIDE as G } from '../constants/colors';
import { FONT_FAMILY as F } from '../constants/typography';
import { TextInput } from '../components/common/EditorialControls';
import JourneyScreen, { Action } from '../components/common/JourneyScreen';
import Text from '../components/common/ReadableText';
import { utilityStyles as s } from '../components/common/utilityStyles';
import {
  budgetProgress,
  CATEGORIES,
  categoryBreakdown,
  expenseCSV,
  expenseTotals,
  formatINR,
  ledgerSummary,
  parseINR,
  readExpenses,
  writeLedger,
  type Category,
  type Expense,
  type ExpenseBook,
  type Ledger,
} from '../lib/expenses';
import { useAppStore } from '../stores/appStore';

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export default function BudgetScreen() {
  const params = useLocalSearchParams<{ destination?: string }>();
  const plan = useAppStore((state) => state.activePlan);
  const cap = plan?.request
    ? plan.request.budget.currency === 'INR'
      ? plan.request.budget.amount
      : undefined
    : plan?.budget.currency === 'INR'
      ? plan.budget.total - plan.budget.variance
      : undefined;

  const [book, setBook] = useState<ExpenseBook>({ revision: 0, ledgers: [] });
  const [selected, setSelected] = useState('');
  const [ready, setReady] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [retryKind, setRetryKind] = useState<'trip' | 'expense' | null>(null);

  const [name, setName] = useState(() => (typeof params.destination === 'string' ? params.destination : ''));
  const [budget, setBudget] = useState('');
  const [travellers, setTravellers] = useState('1');

  const [date, setDate] = useState(today);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<Category>('Food');
  const [categoryFilter, setCategoryFilter] = useState<Category | 'All'>('All');

  const [editing, setEditing] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [lastDeleted, setLastDeleted] = useState<{ ledgerId: string; expense: Expense } | null>(null);

  const ledger = book.ledgers.find((l) => l.id === selected);
  const totals = ledger ? expenseTotals(ledger) : null;
  const breakdown = ledger ? categoryBreakdown(ledger) : [];
  const progress = ledger && totals ? budgetProgress(ledger.budgetPaise, totals.spent) : null;

  function load() {
    try {
      if (Platform.OS !== 'web') {
        throw new Error('Expense saving is currently supported in the browser. Open Aaroh web to keep a persistent ledger.');
      }
      const next = readExpenses(window.localStorage);
      setBook(next);
      setBlocked(false);
      setError('');
      setRetryKind(null);
    } catch (e) {
      setBlocked(true);
      setError((e as Error).message);
    }
    setReady(true);
  }

  useEffect(() => {
    load();
  }, []);

  function mutate(next: Ledger, remove = false): boolean {
    setError('');
    setMessage('');
    try {
      const nextBook = writeLedger(window.localStorage, book.revision, next, remove);
      setBook(nextBook);
      setRetryKind(null);
      setMessage('Saved on this browser.');
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    }
  }

  function choose(id: string) {
    const l = book.ledgers.find((x) => x.id === id);
    setSelected(id);
    setName(l?.name || '');
    setBudget(l ? String(l.budgetPaise / 100) : '');
    setTravellers(String(l?.travellers || 1));
    setEditing(null);
    setDescription('');
    setAmount('');
    setDeleting(null);
    setCategoryFilter('All');
    setLastDeleted(null);
    setMessage('');
    setRetryKind(null);
  }

  function saveTrip() {
    try {
      if (!/^[1-9]\d?$/.test(travellers) || Number(travellers) > 50) {
        throw new Error('Enter a whole traveller count from 1 to 50.');
      }
      const next: Ledger = {
        id: ledger?.id || uid(),
        name: name.trim(),
        budgetPaise: parseINR(budget),
        travellers: Number(travellers),
        expenses: ledger?.expenses || [],
      };
      if (mutate(next)) {
        setSelected(next.id);
      } else {
        setRetryKind('trip');
      }
    } catch (e) {
      setError((e as Error).message);
      setRetryKind('trip');
    }
  }

  function saveExpense() {
    if (!ledger) return;
    try {
      const expense: Expense = {
        id: editing || uid(),
        date,
        description: description.trim(),
        category,
        paise: parseINR(amount),
      };
      const next: Ledger = {
        ...ledger,
        expenses: [expense, ...ledger.expenses.filter((e) => e.id !== expense.id)],
      };
      if (mutate(next)) {
        setEditing(null);
        setDescription('');
        setAmount('');
        setLastDeleted(null);
      } else {
        setRetryKind('expense');
      }
    } catch (e) {
      setError((e as Error).message);
      setRetryKind('expense');
    }
  }

  function confirmDeleteExpense(expense: Expense) {
    if (!ledger) return;
    const next: Ledger = {
      ...ledger,
      expenses: ledger.expenses.filter((x) => x.id !== expense.id),
    };
    if (mutate(next)) {
      setDeleting(null);
      setLastDeleted({ ledgerId: ledger.id, expense });
      setMessage(`Removed "${expense.description}". You can undo below.`);
      if (editing === expense.id) {
        setEditing(null);
        setDescription('');
        setAmount('');
      }
    }
  }

  function undoDeleteExpense() {
    if (!ledger || !lastDeleted || lastDeleted.ledgerId !== ledger.id) return;
    const restored: Ledger = {
      ...ledger,
      expenses: [lastDeleted.expense, ...ledger.expenses.filter((e) => e.id !== lastDeleted.expense.id)],
    };
    if (mutate(restored)) {
      setLastDeleted(null);
      setMessage(`Restored "${lastDeleted.expense.description}".`);
    }
  }

  function download() {
    if (!ledger) return;
    try {
      const url = URL.createObjectURL(new Blob([expenseCSV(ledger)], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'aaroh-expenses.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage('CSV exported. Keep it somewhere private.');
    } catch {
      setError('Export could not start. Allow downloads in this browser and retry.');
    }
  }

  function field(label: string, value: string, onChangeText: (text: string) => void, maxLength: number, numeric = false) {
    return (
      <View style={styles.fieldGroup}>
        <Text style={s.muted}>{label}</Text>
        <TextInput
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          maxLength={maxLength}
          keyboardType={numeric ? 'decimal-pad' : 'default'}
          placeholderTextColor={G.secondary}
          style={s.input}
        />
      </View>
    );
  }

  const visibleExpenses = ledger
    ? [...ledger.expenses]
        .filter((e) => categoryFilter === 'All' || e.category === categoryFilter)
        .sort((a, b) => b.date.localeCompare(a.date))
    : [];

  return (
    <JourneyScreen
      light
      parent="/tools"
      title="Trip spending"
      intro="Compare your planned INR budget with what you actually spend. Entries stay on this browser, separate from account trips and AI estimates."
    >
      <View style={s.panel}>
        <Text style={s.tag}>TRAVEL BUDGET · BROWSER LOCAL</Text>
        <Text style={s.muted}>
          No bank connection or payments. Other people using this browser can see these ledgers. Export a CSV before clearing browser data. Up to 20 trips and 500 expenses per trip; account sync and native saving are pending.
        </Text>
      </View>

      {error ? (
        <View accessibilityRole="alert" style={[s.panel, styles.alertPanel]}>
          <Text style={styles.alertText}>{error}</Text>
          <View style={s.row}>
            <Action title="Reload saved expenses" onPress={load} />
            {!blocked && retryKind ? (
              <Action
                title="Retry save"
                onPress={retryKind === 'expense' ? saveExpense : saveTrip}
              />
            ) : null}
          </View>
        </View>
      ) : null}

      {message ? (
        <Text accessibilityLiveRegion="polite" style={s.tag}>
          {message}
        </Text>
      ) : null}

      {lastDeleted && ledger && lastDeleted.ledgerId === ledger.id ? (
        <View style={[s.panel, styles.recoveryPanel]}>
          <Text style={s.muted}>
            Removed {lastDeleted.expense.description} ({formatINR(lastDeleted.expense.paise)}).
          </Text>
          <Action title="Undo delete" onPress={undoDeleteExpense} disabled={blocked} />
        </View>
      ) : null}

      {!ready ? (
        <Text style={s.muted}>Reading saved expenses…</Text>
      ) : (
        <>
          <View style={s.panel}>
            <Text style={s.heading}>Your trip ledgers ({book.ledgers.length}/20)</Text>
            <View style={s.row}>
              <Action title="New trip ledger" onPress={() => choose('')} />
              {book.ledgers.map((l) => (
                <Action
                  key={l.id}
                  variant={selected === l.id ? 'primary' : 'secondary'}
                  title={`${selected === l.id ? '✓ ' : ''}${l.name}`}
                  onPress={() => choose(l.id)}
                />
              ))}
            </View>
            {book.ledgers.length > 0 ? (
              <View style={styles.historyList}>
                {book.ledgers.map((l) => {
                  const info = ledgerSummary(l);
                  return (
                    <View key={l.id} style={styles.historyRow}>
                      <Text style={styles.historyName}>{info.name}</Text>
                      <Text style={s.muted}>
                        {formatINR(info.spentPaise)} of {formatINR(info.budgetPaise)} · {info.expenseCount}{' '}
                        {info.expenseCount === 1 ? 'entry' : 'entries'}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ) : null}
          </View>

          <View style={s.panel}>
            <Text style={s.heading}>{ledger ? 'Trip budget settings' : 'Start a trip ledger'}</Text>
            {!ledger && plan && cap && cap > 0 && Number.isFinite(cap) ? (
              <Action
                title={'Use group cap ₹' + cap.toLocaleString('en-IN')}
                onPress={() => {
                  setName(plan.destination || 'My trip');
                  setBudget(String(cap));
                  setMessage('Copied the group cap. Your trip estimate and spending are unchanged.');
                }}
              />
            ) : null}
            {field('Trip name', name, setName, 80)}
            {field('Planned budget INR', budget, setBudget, 10, true)}
            {field('Travellers', travellers, setTravellers, 2, true)}
            <Action
              variant="primary"
              title={ledger ? 'Save trip settings' : 'Create trip ledger'}
              onPress={saveTrip}
              disabled={blocked}
            />
          </View>

          {ledger && totals && progress ? (
            <>
              <View style={s.panel}>
                <Text style={s.tag}>SUMMARY · {ledger.name.toUpperCase()}</Text>
                <View style={styles.summaryRow}>
                  <View style={[styles.tile, styles.plannedTile]}>
                    <Text style={styles.tileText}>PLANNED {formatINR(ledger.budgetPaise)}</Text>
                  </View>
                  <View style={[styles.tile, styles.spentTile]}>
                    <Text style={styles.tileText}>Spent {formatINR(totals.spent)}</Text>
                  </View>
                  <View style={[styles.tile, totals.remaining < 0 ? styles.overTile : styles.remainingTile]}>
                    <Text style={totals.remaining < 0 ? styles.overTileText : styles.remainingTileText}>
                      {totals.remaining < 0 ? 'Over budget' : 'Remaining'} {formatINR(Math.abs(totals.remaining))}
                    </Text>
                  </View>
                </View>

                <View
                  accessible
                  accessibilityLabel={
                    progress.overBudget
                      ? `Over budget by ${formatINR(Math.abs(totals.remaining))}`
                      : `${progress.pct} percent of planned budget spent`
                  }
                  style={styles.progressTrack}
                >
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${Math.round(progress.ratio * 100)}%`,
                        backgroundColor: progress.overBudget ? G.danger : G.action,
                      },
                    ]}
                  />
                </View>
                <Text style={s.muted}>
                  {progress.unbudgeted
                    ? 'No planned budget set yet.'
                    : progress.overBudget
                      ? `${progress.pct}% of planned budget (${formatINR(Math.abs(totals.remaining))} over)`
                      : `${progress.pct}% of planned budget used`}
                </Text>

                <Text style={s.muted}>
                  Equal split: {formatINR(totals.perPerson)} per traveller
                  {totals.remainder ? `, with ${totals.remainder} paise left to allocate` : ''}. This is a
                  calculation, not a payment request.
                </Text>
                <View style={s.row}>
                  <Action title="Export expenses CSV" onPress={download} />
                </View>
              </View>

              <View style={s.panel}>
                <Text style={s.heading}>{editing ? 'Edit expense' : 'Add an actual expense'}</Text>
                {field('Expense date YYYY-MM-DD', date, setDate, 10)}
                {field('Expense description', description, setDescription, 160)}
                {field('Expense amount INR', amount, setAmount, 10, true)}
                <View style={s.row}>
                  {CATEGORIES.map((c) => (
                    <Action
                      key={c}
                      variant={category === c ? 'primary' : 'secondary'}
                      title={`${category === c ? '✓ ' : ''}${c}`}
                      onPress={() => setCategory(c)}
                    />
                  ))}
                </View>
                <View style={s.row}>
                  <Action
                    variant="primary"
                    title={editing ? 'Save expense changes' : 'Add expense'}
                    onPress={saveExpense}
                    disabled={blocked}
                  />
                  {editing ? (
                    <Action
                      title="Cancel expense edit"
                      onPress={() => {
                        setEditing(null);
                        setDescription('');
                        setAmount('');
                      }}
                    />
                  ) : null}
                </View>
              </View>

              <View style={s.panel}>
                <Text style={s.heading}>By category</Text>
                {breakdown.length ? (
                  <View style={styles.breakdownList}>
                    {breakdown.map((item) => (
                      <View key={item.category} style={styles.breakdownItem}>
                        <View style={styles.breakdownHeader}>
                          <Text style={styles.breakdownLabel}>
                            {item.category} ({item.count})
                          </Text>
                          <Text style={s.muted}>
                            {formatINR(item.paise)} · {item.sharePct}%
                          </Text>
                        </View>
                        <View style={styles.barTrack}>
                          <View style={[styles.barFill, { width: `${Math.max(4, item.sharePct)}%` }]} />
                        </View>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={s.muted}>Category totals appear once you record an expense.</Text>
                )}

                <Text style={s.heading}>By day</Text>
                {Object.keys(totals.days).length ? (
                  Object.entries(totals.days)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([d, n]) => (
                      <Text key={d} style={s.muted}>
                        {d}: {formatINR(n)}
                      </Text>
                    ))
                ) : (
                  <Text style={s.muted}>Daily totals appear once you record an expense.</Text>
                )}
              </View>

              {!ledger.expenses.length ? (
                <Text style={s.muted}>
                  No expenses yet. Your planned budget has not been counted as spending.
                </Text>
              ) : (
                <View style={styles.expenseSection}>
                  {breakdown.length > 1 ? (
                    <View style={s.row}>
                      <Action
                        variant={categoryFilter === 'All' ? 'primary' : 'secondary'}
                        title={`${categoryFilter === 'All' ? '✓ ' : ''}All (${ledger.expenses.length})`}
                        onPress={() => setCategoryFilter('All')}
                      />
                      {breakdown.map((item) => (
                        <Action
                          key={item.category}
                          variant={categoryFilter === item.category ? 'primary' : 'secondary'}
                          title={`${categoryFilter === item.category ? '✓ ' : ''}${item.category} (${item.count})`}
                          onPress={() => setCategoryFilter(item.category)}
                        />
                      ))}
                    </View>
                  ) : null}

                  {visibleExpenses.map((e) => (
                    <View key={e.id} style={s.panel}>
                      <View style={styles.expenseHeader}>
                        <Text style={s.heading}>{e.description}</Text>
                        <Text style={styles.expenseAmount}>{formatINR(e.paise)}</Text>
                      </View>
                      <Text style={s.muted}>
                        {e.date} · {e.category} · {formatINR(e.paise)}
                      </Text>
                      <View style={s.row}>
                        <Action
                          title={`Edit ${e.description}`}
                          onPress={() => {
                            setEditing(e.id);
                            setDate(e.date);
                            setDescription(e.description);
                            setAmount(String(e.paise / 100));
                            setCategory(e.category);
                          }}
                        />
                        <Action
                          title={`Delete ${e.description}`}
                          onPress={() => setDeleting(e.id)}
                          disabled={blocked}
                        />
                      </View>
                      {deleting === e.id ? (
                        <View style={s.row}>
                          <Action title="Keep expense" onPress={() => setDeleting(null)} />
                          <Action
                            title="Confirm delete expense"
                            disabled={blocked}
                            onPress={() => confirmDeleteExpense(e)}
                          />
                        </View>
                      ) : null}
                    </View>
                  ))}
                </View>
              )}

              <View style={s.panel}>
                <Action
                  title="Remove this trip ledger"
                  onPress={() => setDeleting('trip')}
                  disabled={blocked}
                />
                {deleting === 'trip' ? (
                  <>
                    <Text style={s.muted}>
                      Remove this ledger and all its expenses? Export a backup first.
                    </Text>
                    <View style={s.row}>
                      <Action title="Keep trip ledger" onPress={() => setDeleting(null)} />
                      <Action
                        title="Confirm remove trip ledger"
                        disabled={blocked}
                        onPress={() => {
                          if (mutate(ledger, true)) choose('');
                        }}
                      />
                    </View>
                  </>
                ) : null}
              </View>
            </>
          ) : null}
        </>
      )}
    </JourneyScreen>
  );
}

const styles = StyleSheet.create({
  fieldGroup: { gap: 6 },
  alertPanel: { borderColor: G.danger, backgroundColor: '#FDF4F4' },
  alertText: { color: G.danger, fontFamily: F.sansBold, fontSize: 15, lineHeight: 22 },
  recoveryPanel: { borderColor: G.emphasis, backgroundColor: '#FDF7F2' },
  historyList: { gap: 8, paddingTop: 4, borderTopWidth: 1, borderColor: G.line },
  historyRow: { gap: 2 },
  historyName: { color: G.text, fontFamily: F.sansBold, fontSize: 15 },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: 130, minWidth: 0, padding: 13, borderRadius: 12, borderWidth: 1 },
  plannedTile: { backgroundColor: G.canvas, borderColor: G.line },
  spentTile: { backgroundColor: '#FDF4E3', borderColor: '#E8C984' },
  remainingTile: { backgroundColor: G.subtle, borderColor: '#B8D4C9' },
  overTile: { backgroundColor: '#FDECEC', borderColor: '#E5B2B4' },
  tileText: { color: G.text, fontFamily: F.sansBold, fontSize: 15 },
  remainingTileText: { color: G.action, fontFamily: F.sansBold, fontSize: 15 },
  overTileText: { color: G.danger, fontFamily: F.sansBold, fontSize: 15 },
  progressTrack: { height: 10, borderRadius: 999, backgroundColor: G.line, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  breakdownList: { gap: 10 },
  breakdownItem: { gap: 4 },
  breakdownHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 },
  breakdownLabel: { color: G.text, fontFamily: F.sansBold, fontSize: 15 },
  barTrack: { height: 8, borderRadius: 999, backgroundColor: G.subtle, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: 999, backgroundColor: G.emphasis },
  expenseSection: { gap: 12 },
  expenseHeader: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  expenseAmount: { color: G.action, fontFamily: F.sansBold, fontSize: 16 },
});
