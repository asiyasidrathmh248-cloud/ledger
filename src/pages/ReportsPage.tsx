import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { Download, FileSpreadsheet, BarChart3 } from 'lucide-react';
import { format, parseISO, eachDayOfInterval } from 'date-fns';
import type { Expense, ReportPreset } from '../types';
import {
  formatCompactCurrency,
  formatCurrency,
  getFullMonthLabel,
  getMonthBounds,
  getMonthLabel,
  getPresetRange,
} from '../lib/format';
import { getCategoryColor } from '../lib/categories';
import { exportExpensesToCSV, exportExpensesToExcel } from '../lib/export';
import { EmptyState } from '../components/EmptyState';

interface ReportsPageProps {
  expenses: Expense[];
  currencySymbol: string;
  currencyCode: string;
  loading: boolean;
  notify: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

const PRESETS: { id: ReportPreset; label: string }[] = [
  { id: 'this_month', label: 'This month' },
  { id: 'last_month', label: 'Last month' },
  { id: 'last_30_days', label: 'Last 30 days' },
  { id: 'this_year', label: 'This year' },
  { id: 'all_time', label: 'All time' },
  { id: 'custom', label: 'Custom' },
];

export function ReportsPage({
  expenses,
  currencySymbol,
  currencyCode,
  loading,
  notify,
}: ReportsPageProps) {
  const defaultMonth = getMonthBounds();
  const [preset, setPreset] = useState<ReportPreset>('this_month');
  const [customStart, setCustomStart] = useState(defaultMonth.start);
  const [customEnd, setCustomEnd] = useState(defaultMonth.end);
  const [trendMode, setTrendMode] = useState<'daily' | 'monthly'>('daily');

  const range = useMemo(
    () => getPresetRange(preset, customStart, customEnd),
    [preset, customStart, customEnd]
  );

  const rangeExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (range.start && e.expense_date < range.start) return false;
      if (range.end && e.expense_date > range.end) return false;
      return true;
    });
  }, [expenses, range]);

  const totalSpent = useMemo(
    () => rangeExpenses.reduce((sum, e) => sum + Number(e.amount), 0),
    [rangeExpenses]
  );

  const avgSpent =
    rangeExpenses.length > 0 ? totalSpent / rangeExpenses.length : 0;

  // Category Breakdown
  const categoryBreakdown = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    for (const e of rangeExpenses) {
      const key = e.category_name_snapshot || 'Uncategorized';
      const prev = map.get(key) ?? { amount: 0, count: 0 };
      map.set(key, { amount: prev.amount + Number(e.amount), count: prev.count + 1 });
    }
    return Array.from(map.entries())
      .map(([name, stats], idx) => ({
        name,
        amount: Number(stats.amount.toFixed(2)),
        count: stats.count,
        percent: totalSpent > 0 ? (stats.amount / totalSpent) * 100 : 0,
        color: getCategoryColor(idx),
      }))
      .sort((a, b) => b.amount - a.amount)
      .map((item, idx) => ({ ...item, color: getCategoryColor(idx) }));
  }, [rangeExpenses, totalSpent]);

  // Daily Spending Trend (within range, capped cleanly to avoid cramped bars)
  const dailyData = useMemo(() => {
    const byDate = new Map<string, number>();
    for (const e of rangeExpenses) {
      byDate.set(e.expense_date, (byDate.get(e.expense_date) ?? 0) + Number(e.amount));
    }

    if (range.start && range.end) {
      try {
        const s = parseISO(range.start);
        const end = parseISO(range.end);
        const days = eachDayOfInterval({ start: s, end });
        if (days.length <= 45) {
          return days.map((d) => {
            const key = format(d, 'yyyy-MM-dd');
            return {
              label: format(d, 'd MMM'),
              amount: Number((byDate.get(key) ?? 0).toFixed(2)),
            };
          });
        }
      } catch {
        // Fallback below
      }
    }

    return Array.from(byDate.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-31)
      .map(([date, amount]) => ({
        label: format(parseISO(date), 'd MMM'),
        amount: Number(amount.toFixed(2)),
      }));
  }, [rangeExpenses, range]);

  // Monthly Summary (across all saved expenses for trend context)
  const monthlySummary = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    for (const e of expenses) {
      const monthKey = e.expense_date.slice(0, 7);
      const prev = map.get(monthKey) ?? { amount: 0, count: 0 };
      map.set(monthKey, {
        amount: prev.amount + Number(e.amount),
        count: prev.count + 1,
      });
    }
    return Array.from(map.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([monthKey, stats]) => ({
        monthKey,
        label: getMonthLabel(monthKey),
        fullLabel: getFullMonthLabel(monthKey),
        amount: Number(stats.amount.toFixed(2)),
        count: stats.count,
      }));
  }, [expenses]);

  const handleExportCSV = () => {
    if (rangeExpenses.length === 0) {
      notify('No expenses in this range to export.', 'info');
      return;
    }
    exportExpensesToCSV(rangeExpenses, currencyCode);
    notify(`Exported ${rangeExpenses.length} expenses to CSV`);
  };

  const handleExportExcel = () => {
    if (rangeExpenses.length === 0) {
      notify('No expenses in this range to export.', 'info');
      return;
    }
    exportExpensesToExcel(rangeExpenses, currencyCode);
    notify(`Exported ${rangeExpenses.length} expenses to Excel`);
  };

  const activeChartData = trendMode === 'daily' ? dailyData : monthlySummary.slice(-12);

  return (
    <div className="page-enter">
      <div className="page-title-row">
        <div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">{range.label}</p>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          <button
            id="export-csv-btn"
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleExportCSV}
            disabled={rangeExpenses.length === 0}
            title="Export selected range to CSV"
          >
            <Download size={14} />
            CSV
          </button>
          <button
            id="export-excel-btn"
            type="button"
            className="btn btn-soft btn-sm"
            onClick={handleExportExcel}
            disabled={rangeExpenses.length === 0}
            title="Export selected range to Excel"
          >
            <FileSpreadsheet size={14} />
            Excel
          </button>
        </div>
      </div>

      {/* Date Range Presets */}
      <div className="preset-scroll" style={{ marginBottom: 12 }}>
        {PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            className={`preset-pill ${preset === p.id ? 'active' : ''}`}
            onClick={() => setPreset(p.id)}
          >
            {p.label}
          </button>
        ))}
      </div>

      {preset === 'custom' ? (
        <div className="card card-padded" style={{ marginBottom: 14 }}>
          <div className="form-grid-2">
            <div className="field">
              <label className="field-label" htmlFor="report-start">
                From
              </label>
              <input
                id="report-start"
                type="date"
                className="input input-sm"
                value={customStart}
                onChange={(e) => setCustomStart(e.target.value)}
              />
            </div>
            <div className="field">
              <label className="field-label" htmlFor="report-end">
                To
              </label>
              <input
                id="report-end"
                type="date"
                className="input input-sm"
                value={customEnd}
                onChange={(e) => setCustomEnd(e.target.value)}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Range KPIs */}
      <div className="kpi-grid" style={{ marginBottom: 16 }}>
        <div className="kpi-hero">
          <div>
            <div className="kpi-hero-label">Total spending</div>
            <div className="kpi-hero-value">
              {formatCurrency(totalSpent, currencySymbol)}
            </div>
          </div>
          <div className="kpi-hero-meta">
            <div style={{ fontWeight: 600, color: 'var(--text)' }}>
              {rangeExpenses.length}
            </div>
            <div>
              {rangeExpenses.length === 1 ? 'Transaction' : 'Transactions'}
            </div>
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-label">Average expense</div>
          <div className="kpi-card-value">
            {formatCurrency(avgSpent, currencySymbol)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-card-label">Top category</div>
          <div
            className="kpi-card-value"
            style={{
              fontSize: 14.5,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              paddingTop: 4,
            }}
          >
            {categoryBreakdown[0]?.name ?? '—'}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card card-padded stack-md">
          <div className="skeleton" style={{ height: 200, width: '100%' }} />
        </div>
      ) : expenses.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={<BarChart3 size={22} />}
            title="No data to report yet"
            description="Record company expenses to unlock live spending trends, category breakdowns, and CSV/Excel exports."
          />
        </div>
      ) : (
        <div className="stack-lg">
          {/* Spending Trend Chart */}
          <div className="card chart-card">
            <div className="chart-header">
              <h2 className="chart-title">Spending trend</h2>
              <div className="segmented" style={{ width: 'auto' }}>
                <button
                  type="button"
                  className={`segmented-btn ${trendMode === 'daily' ? 'active' : ''}`}
                  style={{ minHeight: 28, padding: '0 10px', fontSize: 12 }}
                  onClick={() => setTrendMode('daily')}
                >
                  Daily
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${trendMode === 'monthly' ? 'active' : ''}`}
                  style={{ minHeight: 28, padding: '0 10px', fontSize: 12 }}
                  onClick={() => setTrendMode('monthly')}
                >
                  Monthly
                </button>
              </div>
            </div>

            {activeChartData.length === 0 ||
            activeChartData.every((d) => d.amount === 0) ? (
              <div
                style={{
                  padding: '38px 12px',
                  textAlign: 'center',
                  fontSize: 13,
                  color: 'var(--text-muted)',
                }}
              >
                No spending recorded in this period.
              </div>
            ) : (
              <div className="chart-box">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={activeChartData}
                    margin={{ top: 8, right: 6, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      vertical={false}
                      stroke="#E5E9E7"
                    />
                    <XAxis
                      dataKey="label"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#7B8782' }}
                      interval="preserveStartEnd"
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#7B8782' }}
                      tickFormatter={(v) =>
                        formatCompactCurrency(Number(v), currencySymbol)
                      }
                    />
                    <Tooltip
                      cursor={{ fill: 'rgba(7, 155, 112, 0.08)' }}
                      contentStyle={{
                        background: '#FFFFFF',
                        border: '1px solid #E5E9E7',
                        borderRadius: 10,
                        fontSize: 12.5,
                        boxShadow: '0 4px 14px rgba(17,24,21,0.08)',
                      }}
                      formatter={(val: unknown) => [
                        formatCurrency(Number(val), currencySymbol),
                        'Spent',
                      ]}
                    />
                    <Bar
                      dataKey="amount"
                      fill="#079B70"
                      radius={[5, 5, 0, 0]}
                      maxBarSize={36}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Category Breakdown */}
          <div className="card chart-card">
            <div className="chart-header">
              <h2 className="chart-title">Category breakdown</h2>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {categoryBreakdown.length}{' '}
                {categoryBreakdown.length === 1 ? 'category' : 'categories'}
              </span>
            </div>

            {categoryBreakdown.length === 0 ? (
              <div
                style={{
                  padding: '28px 12px',
                  textAlign: 'center',
                  fontSize: 13,
                  color: 'var(--text-muted)',
                }}
              >
                No expenses in this date range.
              </div>
            ) : (
              <>
                <div style={{ width: '100%', height: 190, marginBottom: 12 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={categoryBreakdown}
                        dataKey="amount"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={52}
                        outerRadius={80}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {categoryBreakdown.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: '#FFFFFF',
                          border: '1px solid #E5E9E7',
                          borderRadius: 10,
                          fontSize: 12.5,
                          boxShadow: '0 4px 14px rgba(17,24,21,0.08)',
                        }}
                        formatter={(val: unknown) => [
                          formatCurrency(Number(val), currencySymbol),
                          'Amount',
                        ]}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div>
                  {categoryBreakdown.map((cat) => (
                    <div key={cat.name} className="cat-row">
                      <div className="cat-row-top">
                        <div className="cat-name-wrap">
                          <span
                            className="cat-dot"
                            style={{ background: cat.color }}
                          />
                          <span className="cat-name">{cat.name}</span>
                          <span
                            style={{ fontSize: 11.5, color: 'var(--text-muted)' }}
                          >
                            ({cat.count})
                          </span>
                        </div>
                        <div className="cat-stats">
                          <span className="cat-amount">
                            {formatCurrency(cat.amount, currencySymbol)}
                          </span>
                          <span className="cat-pct">
                            {cat.percent.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                      <div className="progress-track">
                        <div
                          className="progress-fill"
                          style={{
                            width: `${Math.max(cat.percent, 2)}%`,
                            background: cat.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Monthly Expense Summary */}
          <div className="card" style={{ overflow: 'hidden' }}>
            <div
              style={{
                padding: '14px 16px',
                borderBottom: '1px solid var(--border)',
              }}
            >
              <h2 className="chart-title">Monthly summary</h2>
            </div>
            {[...monthlySummary].reverse().map((m) => (
              <div key={m.monthKey} className="settings-row">
                <div>
                  <div className="settings-row-title">{m.fullLabel}</div>
                  <div className="settings-row-desc">
                    {m.count} {m.count === 1 ? 'transaction' : 'transactions'}
                  </div>
                </div>
                <div
                  className="tabular"
                  style={{
                    fontSize: 15,
                    fontWeight: 700,
                    color: 'var(--text)',
                  }}
                >
                  {formatCurrency(m.amount, currencySymbol)}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
