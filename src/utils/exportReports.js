import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { resolveCategoryMeta } from '../data/categories';
import { formatAmount, formatCurrencyValue } from '../data/currencies';
import { formatDisplayDate, formatMonthLabel, getTodayIsoDate } from './dateUtils';

function filterTransactionsForExport({
  transactions,
  scope,
  selectedMonth,
  currencyFilter,
  primaryCurrency,
  secondaryCurrency,
}) {
  return transactions
    .filter((tx) => {
      if (scope === 'month' && !tx.date.startsWith(selectedMonth)) {
        return false;
      }
      if (currencyFilter === 'primary' && tx.currency !== primaryCurrency) {
        return false;
      }
      if (currencyFilter === 'secondary' && tx.currency !== secondaryCurrency) {
        return false;
      }
      if (
        currencyFilter === 'both' &&
        tx.currency !== primaryCurrency &&
        tx.currency !== secondaryCurrency
      ) {
        return false;
      }
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

function summarizeByCurrency(items) {
  const map = new Map();
  for (const tx of items) {
    const entry = map.get(tx.currency) || {
      currency: tx.currency,
      income: 0,
      expense: 0,
    };
    if (tx.type === 'income') {
      entry.income += tx.amount;
    } else {
      entry.expense += tx.amount;
    }
    map.set(tx.currency, entry);
  }
  return Array.from(map.values()).map((entry) => ({
    ...entry,
    balance: entry.income - entry.expense,
  }));
}

export function exportTransactionsToExcel({
  user,
  transactions,
  customCategories,
  scope,
  selectedMonth,
  currencyFilter,
}) {
  const rows = filterTransactionsForExport({
    transactions,
    scope,
    selectedMonth,
    currencyFilter,
    primaryCurrency: user.primaryCurrency,
    secondaryCurrency: user.secondaryCurrency,
  });

  const summaries = summarizeByCurrency(rows);
  const scopeLabel =
    scope === 'month' ? formatMonthLabel(selectedMonth) : 'All Transactions';

  const sheetData = [
    ['SA EXPENCE TRACKER - Financial Report'],
    [`Account Holder: ${user.name} (${user.email})`],
    [`Scope: ${scopeLabel} | Generated: ${formatDisplayDate(getTodayIsoDate())}`],
    [],
    ['Date', 'Type', 'Category', 'Note', 'Payment Mode', 'Currency', 'Amount'],
    ...rows.map((tx) => {
      const cat = resolveCategoryMeta(tx.category, tx.type, customCategories);
      const noteValue =
        tx.note && tx.note !== cat.name
          ? `${tx.title} (${tx.note})`
          : tx.title;
      return [
        tx.date,
        tx.type === 'income' ? 'Income' : 'Expense',
        cat.name,
        noteValue,
        tx.paymentMode,
        tx.currency,
        tx.type === 'income' ? tx.amount : -tx.amount,
      ];
    }),
    [],
    ['Summary Totals by Currency', '', '', '', '', '', ''],
    ['Currency', 'Total Income', 'Total Expense', 'Net Balance', '', '', ''],
    ...summaries.map((s) => [
      s.currency,
      s.income,
      s.expense,
      s.balance,
      '',
      '',
      '',
    ]),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(sheetData);
  worksheet['!cols'] = [
    { wch: 14 },
    { wch: 12 },
    { wch: 16 },
    { wch: 28 },
    { wch: 14 },
    { wch: 11 },
    { wch: 15 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Transactions');
  XLSX.writeFile(workbook, 'SA_EXPENCE_TRACKER_Report.xlsx');

  return rows.length;
}

export function exportTransactionsToPdf({
  user,
  transactions,
  customCategories,
  scope,
  selectedMonth,
  currencyFilter,
}) {
  const rows = filterTransactionsForExport({
    transactions,
    scope,
    selectedMonth,
    currencyFilter,
    primaryCurrency: user.primaryCurrency,
    secondaryCurrency: user.secondaryCurrency,
  });

  const summaries = summarizeByCurrency(rows);
  const scopeLabel =
    scope === 'month' ? formatMonthLabel(selectedMonth) : 'All Transactions';

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();

  // Emerald header band
  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, pageWidth, 82, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SA EXPENCE TRACKER', 40, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Personal Multi-Currency Financial Statement', 40, 54);
  doc.text(`Generated: ${formatDisplayDate(getTodayIsoDate())}`, pageWidth - 40, 54, {
    align: 'right',
  });

  // Account & Range Info
  doc.setTextColor(30, 41, 59);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`Account Holder: ${user.name}`, 40, 106);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`Email: ${user.email}`, 40, 122);
  doc.text(`Report Period: ${scopeLabel}`, pageWidth - 40, 106, {
    align: 'right',
  });
  doc.text(`Entries: ${rows.length}`, pageWidth - 40, 122, {
    align: 'right',
  });

  // Summary Totals Table
  let currentY = 142;
  if (summaries.length > 0) {
    autoTable(doc, {
      startY: currentY,
      head: [['Currency', 'Total Income', 'Total Expense', 'Net Balance']],
      body: summaries.map((s) => [
        s.currency,
        `+ ${formatCurrencyValue(s.income, s.currency)}`,
        `- ${formatCurrencyValue(s.expense, s.currency)}`,
        `${s.balance < 0 ? '-' : ''}${formatCurrencyValue(s.balance, s.currency)}`,
      ]),
      theme: 'grid',
      headStyles: {
        fillColor: [5, 150, 105],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 9,
      },
      bodyStyles: {
        fontSize: 9,
        textColor: [30, 41, 59],
      },
      margin: { left: 40, right: 40 },
    });

    currentY = doc.lastAutoTable.finalY + 18;
  }

  // Itemized Transactions Table
  autoTable(doc, {
    startY: currentY,
    head: [['Date', 'Type', 'Category', 'Note', 'Mode', 'Currency', 'Amount']],
    body:
      rows.length > 0
        ? rows.map((tx) => {
            const cat = resolveCategoryMeta(tx.category, tx.type, customCategories);
            const noteValue =
              tx.note && tx.note !== cat.name
                ? `${tx.title} (${tx.note})`
                : tx.title;
            return [
              formatDisplayDate(tx.date),
              tx.type === 'income' ? 'Income' : 'Expense',
              cat.name,
              noteValue,
              tx.paymentMode,
              tx.currency,
              `${tx.type === 'income' ? '+' : '-'} ${formatAmount(
                tx.amount,
                tx.currency
              )}`,
            ];
          })
        : [['—', '—', '—', 'No transactions found for this selection', '—', '—', '0.00']],
    theme: 'striped',
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [30, 41, 59],
    },
    columnStyles: {
      6: { halign: 'right', fontStyle: 'bold' },
    },
    margin: { left: 40, right: 40 },
  });

  doc.save('SA_EXPENCE_TRACKER_Report.pdf');
  return rows.length;
}
