import * as XLSX from 'xlsx';
import { format } from 'date-fns';
import type { Expense } from '../types';

function toRows(expenses: Expense[], currencyCode = 'INR') {
  return expenses.map((e) => ({
    Date: e.expense_date,
    Description: e.description || '—',
    Category: e.category_name_snapshot || 'Uncategorized',
    'Payment Method': e.payment_method,
    [`Amount (${currencyCode})`]: Number(e.amount),
    'Receipt Attached': e.receipt_path ? 'Yes' : 'No',
  }));
}

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportExpensesToCSV(
  expenses: Expense[],
  currencyCode = 'INR',
  filenamePrefix = 'ledgernote-expenses'
): void {
  const rows = toRows(expenses, currencyCode);
  const headers = Object.keys(
    rows[0] ?? {
      Date: '',
      Description: '',
      Category: '',
      'Payment Method': '',
      [`Amount (${currencyCode})`]: '',
      'Receipt Attached': '',
    }
  );

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) =>
      headers
        .map((h) => escapeCsvCell((row as Record<string, string | number>)[h]))
        .join(',')
    ),
  ];

  // UTF-8 BOM ensures Excel opens rupee/unicode characters cleanly
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportExpensesToExcel(
  expenses: Expense[],
  currencyCode = 'INR',
  filenamePrefix = 'ledgernote-expenses'
): void {
  const workbook = XLSX.utils.book_new();
  const rows = toRows(expenses, currencyCode);

  const txSheet = XLSX.utils.json_to_sheet(rows);
  txSheet['!cols'] = [
    { wch: 13 },
    { wch: 32 },
    { wch: 24 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(workbook, txSheet, 'Expenses');

  // Category Summary sheet
  const total = expenses.reduce((sum, e) => sum + Number(e.amount), 0);
  const byCat = new Map<string, { amount: number; count: number }>();
  for (const e of expenses) {
    const key = e.category_name_snapshot || 'Uncategorized';
    const prev = byCat.get(key) ?? { amount: 0, count: 0 };
    byCat.set(key, {
      amount: prev.amount + Number(e.amount),
      count: prev.count + 1,
    });
  }

  const summaryRows = Array.from(byCat.entries())
    .sort((a, b) => b[1].amount - a[1].amount)
    .map(([category, data]) => ({
      Category: category,
      Transactions: data.count,
      [`Total (${currencyCode})`]: Number(data.amount.toFixed(2)),
      'Share (%)': total > 0 ? Number(((data.amount / total) * 100).toFixed(1)) : 0,
    }));

  summaryRows.push({
    Category: 'TOTAL',
    Transactions: expenses.length,
    [`Total (${currencyCode})`]: Number(total.toFixed(2)),
    'Share (%)': total > 0 ? 100 : 0,
  });

  const summarySheet = XLSX.utils.json_to_sheet(summaryRows);
  summarySheet['!cols'] = [{ wch: 28 }, { wch: 14 }, { wch: 18 }, { wch: 12 }];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Category Summary');

  XLSX.writeFile(
    workbook,
    `${filenamePrefix}-${format(new Date(), 'yyyy-MM-dd')}.xlsx`
  );
}
