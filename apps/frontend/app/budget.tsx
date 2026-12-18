import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { EDITORIAL as E } from '../constants/colors';
import { FONT_FAMILY as F } from '../constants/typography';
import { TextInput } from "../components/common/EditorialControls";
import JourneyScreen, { Action, useJourneyStyles } from '../components/common/JourneyScreen';
import { CATEGORIES, expenseCSV, expenseTotals, formatINR, parseINR, readExpenses, writeLedger, type Category, type ExpenseBook, type Ledger } from '../lib/expenses';
import { useAppStore } from '../stores/appStore';

const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export default function BudgetScreen() {
  const s = useJourneyStyles();
  const plan = useAppStore(state => state.activePlan);
  const cap = plan?.request ? (plan.request.budget.currency==='INR'?plan.request.budget.amount:undefined) :
    plan?.budget.currency==='INR'?plan.budget.total-plan.budget.variance:undefined;
  const [book, setBook] = useState<ExpenseBook>({ revision: 0, ledgers: [] });
  const [selected, setSelected] = useState('');
  const [ready, setReady] = useState(false), [blocked, setBlocked] = useState(false);
  const [error, setError] = useState(''), [message, setMessage] = useState('');
  const [name, setName] = useState(''), [budget, setBudget] = useState(''), [travellers, setTravellers] = useState('1');
  const [date, setDate] = useState(today), [description, setDescription] = useState(''), [amount, setAmount] = useState(''), [category, setCategory] = useState<Category>('Food');
  const [editing, setEditing] = useState<string | null>(null), [deleting, setDeleting] = useState<string | null>(null);
  const ledger = book.ledgers.find(l => l.id === selected);
  const totals = ledger ? expenseTotals(ledger) : null;
  function load() {
    try {
      if (Platform.OS !== 'web') throw new Error('Expense saving is currently supported in the browser. Open Aaroh web to keep a persistent ledger.');
      const next = readExpenses(window.localStorage); setBook(next); setBlocked(false); setError('');
    } catch (e) { setBlocked(true); setError((e as Error).message); }
    setReady(true);
  }
  useEffect(() => { load(); }, []);
  function mutate(next: Ledger, remove = false): boolean {
    setError(''); setMessage('');
    try { const nextBook = writeLedger(window.localStorage, book.revision, next, remove); setBook(nextBook); setMessage('Saved on this browser.'); return true; }
    catch (e) { setError((e as Error).message); return false; }
  }
  function choose(id: string) {
    const l = book.ledgers.find(x => x.id === id); setSelected(id); setName(l?.name || ''); setBudget(l ? String(l.budgetPaise / 100) : ''); setTravellers(String(l?.travellers || 1)); setEditing(null); setDescription(''); setAmount(''); setDeleting(null); setMessage('');
  }
  function saveTrip() {
    try {
      if (!/^[1-9]\d?$/.test(travellers) || Number(travellers) > 50) throw new Error('Enter a whole traveller count from 1 to 50.');
      const next = { id: ledger?.id || uid(), name: name.trim(), budgetPaise: parseINR(budget), travellers: Number(travellers), expenses: ledger?.expenses || [] };
      if (mutate(next)) setSelected(next.id);
    } catch (e) { setError((e as Error).message); }
  }
  function saveExpense() {
    if (!ledger) return;
    try {
      const expense = { id: editing || uid(), date, description: description.trim(), category, paise: parseINR(amount) };
      const next = { ...ledger, expenses: [expense, ...ledger.expenses.filter(e => e.id !== expense.id)] };
      if (mutate(next)) { setEditing(null); setDescription(''); setAmount(''); }
    } catch (e) { setError((e as Error).message); }
  }
  function download() {
    if (!ledger) return;
    try {
      const url = URL.createObjectURL(new Blob([expenseCSV(ledger)], { type: 'text/csv;charset=utf-8' }));
      const a = document.createElement('a'); a.href = url; a.download = 'aaroh-expenses.csv'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000); setMessage('CSV exported. Keep it somewhere private.');
    } catch { setError('Export could not start. Allow downloads in this browser and retry.'); }
  }
  function field(label: string, value: string, onChangeText: (text: string) => void, maxLength: number, numeric = false) {
    return <View style={{ gap: 6 }}><Text style={s.muted}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} maxLength={maxLength} keyboardType={numeric ? 'decimal-pad' : 'default'} placeholderTextColor="#AAA" style={s.input} /></View>;
  }
  return <JourneyScreen title="Every rupee, remembered." intro="Compare your planned INR budget with what you actually spend. Your entries stay on this browser, separate from account trips and AI estimates.">
    <View style={s.panel}><Text style={s.tag}>TRAVEL BUDGET / BROWSER LOCAL</Text><Text style={s.muted}>No bank connection or payments. Other people using this browser can see these ledgers. Export before clearing browser data. Up to 20 trips and 500 expenses per trip; account sync and native saving are pending.</Text></View>
    {error ? <View accessibilityRole="alert" style={s.panel}><Text style={s.muted}>{error}</Text><Action title="Reload saved expenses" onPress={load} /></View> : null}
    {message ? <Text accessibilityLiveRegion="polite" style={s.tag}>{message}</Text> : null}
    {!ready ? <Text style={s.muted}>Reading saved expenses…</Text> : <>
      <View style={s.row}><Action title="New trip ledger" onPress={() => choose('')} />{book.ledgers.map(l => <Action key={l.id} title={`${selected === l.id ? '✓ ' : ''}${l.name}`} onPress={() => choose(l.id)} />)}</View>
      <View style={s.panel}><Text style={s.heading}>{ledger ? 'Trip budget settings' : 'Start a trip ledger'}</Text>
        {!ledger && plan && cap && cap>0 && Number.isFinite(cap) ? <Action title={"Use group cap ₹"+cap.toLocaleString('en-IN')} onPress={() => { setName(plan.destination || 'My trip'); setBudget(String(cap)); setMessage('Copied the group cap. Your trip estimate and spending are unchanged.'); }} /> : null}
        {field('Trip name', name, setName, 80)}{field('Planned budget INR', budget, setBudget, 10, true)}{field('Travellers', travellers, setTravellers, 2, true)}
        <Action variant="primary" title={ledger ? 'Save trip settings' : 'Create trip ledger'} onPress={saveTrip} disabled={blocked} />
      </View>
      {ledger && totals ? <>
        <View style={s.panel}>
          <View style={summary.row}>
            <Text style={[summary.tile, summary.planned]}>PLANNED {formatINR(ledger.budgetPaise)}</Text>
            <Text style={[summary.tile, summary.spent]}>Spent {formatINR(totals.spent)}</Text>
            <Text style={[summary.tile, totals.remaining < 0 ? summary.over : summary.remaining]}>{totals.remaining < 0 ? 'Over budget' : 'Remaining'} {formatINR(Math.abs(totals.remaining))}</Text>
          </View>
          <Text style={s.muted}>Equal split: {formatINR(totals.perPerson)} per traveller{totals.remainder ? `, with ${totals.remainder} paise left to allocate` : ''}. This is a calculation, not a payment request.</Text>
          <Action title="Export expenses CSV" onPress={download} />
        </View>
        <View style={s.panel}><Text style={s.heading}>{editing ? 'Edit expense' : 'Add an actual expense'}</Text>
          {field('Expense date YYYY-MM-DD', date, setDate, 10)}{field('Expense description', description, setDescription, 160)}{field('Expense amount INR', amount, setAmount, 10, true)}
          <View style={s.row}>{CATEGORIES.map(c => <Action key={c} title={`${category === c ? '✓ ' : ''}${c}`} onPress={() => setCategory(c)} />)}</View>
          <Action variant="primary" title={editing ? 'Save expense changes' : 'Add expense'} onPress={saveExpense} disabled={blocked} />
          {editing ? <Action title="Cancel expense edit" onPress={() => { setEditing(null); setDescription(''); setAmount(''); }} /> : null}
        </View>
        <View style={s.panel}><Text style={s.heading}>By category</Text>{Object.entries(totals.categories).map(([c, n]) => <Text key={c} style={s.muted}>{c}: {formatINR(n)}</Text>)}<Text style={s.heading}>By day</Text>{Object.entries(totals.days).sort(([a], [b]) => a.localeCompare(b)).map(([d, n]) => <Text key={d} style={s.muted}>{d}: {formatINR(n)}</Text>)}</View>
        {!ledger.expenses.length ? <Text style={s.muted}>No expenses yet. Your planned budget has not been counted as spending.</Text> : null}
        {[...ledger.expenses].sort((a, b) => b.date.localeCompare(a.date)).map(e => <View key={e.id} style={s.panel}><Text style={s.heading}>{e.description}</Text><Text style={s.muted}>{e.date} · {e.category} · {formatINR(e.paise)}</Text><View style={s.row}>
          <Action title={`Edit ${e.description}`} onPress={() => { setEditing(e.id); setDate(e.date); setDescription(e.description); setAmount(String(e.paise / 100)); setCategory(e.category); }} />
          <Action title={`Delete ${e.description}`} onPress={() => setDeleting(e.id)} disabled={blocked} />
        </View>{deleting === e.id ? <View style={s.row}><Action title="Keep expense" onPress={() => setDeleting(null)} /><Action title="Confirm delete expense" disabled={blocked} onPress={() => { if (mutate({ ...ledger, expenses: ledger.expenses.filter(x => x.id !== e.id) })) { setDeleting(null); if (editing === e.id) { setEditing(null); setDescription(''); setAmount(''); } } }} /></View> : null}</View>)}
        <View style={s.panel}><Action title="Remove this trip ledger" onPress={() => setDeleting('trip')} disabled={blocked} />{deleting === 'trip' ? <><Text style={s.muted}>Remove this ledger and all its expenses? Export a backup first.</Text><View style={s.row}><Action title="Keep trip ledger" onPress={() => setDeleting(null)} /><Action title="Confirm remove trip ledger" disabled={blocked} onPress={() => { if (mutate(ledger, true)) choose(''); }} /></View></> : null}</View>
      </> : null}
    </>}
  </JourneyScreen>;
}

const summary = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexGrow: 1, flexBasis: 140, minWidth: 0, padding: 13, borderRadius: 10, color: E.ink, fontFamily: F.sansBold, fontSize: 15 },
  planned: { backgroundColor: E.card },
  spent: { backgroundColor: E.marigold },
  remaining: { backgroundColor: E.teal },
  over: { backgroundColor: E.coral },
});
