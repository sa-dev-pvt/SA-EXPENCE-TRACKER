import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { resolveCategoryMeta } from '../data/categories';
import {
  formatAmount,
  formatCurrencyValue,
  getCurrencyName,
} from '../data/currencies';
import {
  computePocketMetrics,
  resolveTransactionPocket,
  resolveTransactionSlot,
} from '../data/transactions';
import {
  formatDisplayDate,
  formatMonthLabel,
  getTodayIsoDate,
} from './dateUtils';
import {
  renderCategoryExpenseChartPng,
  renderIncomeVsExpenseChartPng,
} from './exportCharts';

function getCurrencySectionTitle(code) {
  if (code === 'KWD') return 'Kuwait (KWD)';
  if (code === 'INR') return 'India (INR)';
  return `${getCurrencyName(code)} (${code})`;
}

function getSectionDescriptors({
  transactions,
  currencyFilter,
  primaryCurrency,
  secondaryCurrency,
  currencyMode,
}) {
  const isDualSameCurrency =
    currencyMode !== 'single' && primaryCurrency === secondaryCurrency;

  if (currencyFilter === 'primary') {
    return [
      {
        slot: 'primary',
        currency: primaryCurrency,
        title: `Primary - ${getCurrencySectionTitle(primaryCurrency)}`,
      },
    ];
  }

  if (currencyFilter === 'secondary') {
    return [
      {
        slot: 'secondary',
        currency: secondaryCurrency,
        title: `Secondary - ${getCurrencySectionTitle(secondaryCurrency)}`,
      },
    ];
  }

  if (
    isDualSameCurrency &&
    (currencyFilter === 'all' || currencyFilter === primaryCurrency)
  ) {
    return [
      {
        slot: 'primary',
        currency: primaryCurrency,
        title: `Primary - ${getCurrencySectionTitle(primaryCurrency)}`,
      },
      {
        slot: 'secondary',
        currency: secondaryCurrency,
        title: `Secondary - ${getCurrencySectionTitle(secondaryCurrency)}`,
      },
    ];
  }

  if (currencyFilter !== 'all') {
    return [
      {
        slot: null,
        currency: currencyFilter,
        title: getCurrencySectionTitle(currencyFilter),
      },
    ];
  }

  const ordered = [];
  const addCode = (code) => {
    if (code && !ordered.includes(code)) ordered.push(code);
  };

  // Put Kuwait (KWD) first and India (INR) second when present
  const knownCodes = new Set([
    primaryCurrency,
    secondaryCurrency,
    ...transactions.map((tx) => tx.currency),
  ]);

  if (knownCodes.has('KWD')) addCode('KWD');
  if (knownCodes.has('INR')) addCode('INR');
  addCode(primaryCurrency);
  addCode(secondaryCurrency);
  for (const tx of transactions) {
    addCode(tx.currency);
  }

  return ordered.map((code) => ({
    slot: null,
    currency: code,
    title: getCurrencySectionTitle(code),
  }));
}

function buildCurrencySectionData({
  slot,
  currency,
  title,
  primaryCurrency,
  secondaryCurrency,
  transactions,
  customCategories,
  scope,
  selectedMonth,
}) {
  const rows = transactions
    .filter((tx) => {
      if (tx.currency !== currency) return false;
      if (
        slot &&
        resolveTransactionSlot(tx, primaryCurrency, secondaryCurrency) !== slot
      ) {
        return false;
      }
      if (scope === 'month' && !tx.date.startsWith(selectedMonth)) return false;
      return true;
    })
    .sort((a, b) => b.date.localeCompare(a.date));

  const {
    totalIncome,
    totalExpense,
    bankBalance,
    walletBalance,
    totalBalance: netBalance,
  } = computePocketMetrics(rows);

  // Category-wise expense breakdown (transfers are excluded)
  const expenseMap = new Map();
  for (const tx of rows) {
    if (tx.type !== 'expense') continue;
    const cat = resolveCategoryMeta(tx.category, 'expense', customCategories);
    const existing = expenseMap.get(cat.name) || {
      name: cat.name,
      count: 0,
      amount: 0,
    };
    existing.count += 1;
    existing.amount += tx.amount;
    expenseMap.set(cat.name, existing);
  }

  const categoryBreakdown = Array.from(expenseMap.values())
    .sort((a, b) => b.amount - a.amount)
    .map((item) => ({
      ...item,
      percentage: totalExpense > 0 ? (item.amount / totalExpense) * 100 : 0,
    }));

  return {
    slot,
    currency,
    title,
    rows,
    totalIncome,
    totalExpense,
    bankBalance,
    walletBalance,
    netBalance,
    categoryBreakdown,
  };
}

function buildExportSections({
  user,
  transactions,
  customCategories,
  scope,
  selectedMonth,
  currencyFilter,
}) {
  const scopeTransactions =
    scope === 'month'
      ? transactions.filter((tx) => tx.date.startsWith(selectedMonth))
      : transactions;

  const descriptors = getSectionDescriptors({
    transactions: scopeTransactions,
    currencyFilter,
    primaryCurrency: user.primaryCurrency,
    secondaryCurrency: user.secondaryCurrency,
    currencyMode: user.currencyMode,
  });

  return descriptors.map((desc) =>
    buildCurrencySectionData({
      slot: desc.slot,
      currency: desc.currency,
      title: desc.title,
      primaryCurrency: user.primaryCurrency,
      secondaryCurrency: user.secondaryCurrency,
      transactions,
      customCategories,
      scope,
      selectedMonth,
    })
  );
}

function getExportPocketLabel(tx) {
  if (tx.type === 'transfer') {
    return tx.category === 'wallet_to_bank' ? 'Wallet -> Bank' : 'Bank -> Wallet';
  }
  return resolveTransactionPocket(tx) === 'wallet' ? 'Wallet' : 'Bank';
}

function getExportTypeLabel(tx) {
  if (tx.type === 'income') return 'Income';
  if (tx.type === 'transfer') return 'Transfer';
  return 'Expense';
}

function buildExportFilename(user, currencyFilter, ext) {
  if (currencyFilter === 'primary') {
    return `SA-Expense-Primary-${user.primaryCurrency}.${ext}`;
  }
  if (currencyFilter === 'secondary') {
    return `SA-Expense-Secondary-${user.secondaryCurrency}.${ext}`;
  }
  if (currencyFilter !== 'all') {
    return `SA-Expense-${currencyFilter}.${ext}`;
  }
  return `SA-Expense-Report.${ext}`;
}

function formatTransactionNote(tx, customCategories) {
  const cat = resolveCategoryMeta(tx.category, tx.type, customCategories);
  return tx.note && tx.note !== cat.name
    ? `${tx.title} (${tx.note})`
    : tx.title;
}

export function exportTransactionsToExcel({
  user,
  transactions,
  customCategories,
  scope,
  selectedMonth,
  currencyFilter,
}) {
  const sections = buildExportSections({
    user,
    transactions,
    customCategories,
    scope,
    selectedMonth,
    currencyFilter,
  });

  const scopeLabel =
    scope === 'month' ? formatMonthLabel(selectedMonth) : 'All Transactions';
  const generatedLabel = formatDisplayDate(getTodayIsoDate());

  const workbook = XLSX.utils.book_new();

  // Worksheet 1: "Summary & Categories" with separated currency blocks
  const summarySheetRows = [
    ['SA EXPENCE TRACKER - Summary & Category Breakdown'],
    [`Account Holder: ${user.name} (${user.email})`],
    [`Report Period: ${scopeLabel} | Generated: ${generatedLabel}`],
    [],
  ];

  for (const section of sections) {
    summarySheetRows.push(
      [`=== ${section.title} ===`],
      [
        'Total Income',
        'Total Expense',
        'Bank Balance',
        'Wallet (By Hand)',
        'Net Balance',
        'Transactions',
      ],
      [
        `${section.currency} ${formatAmount(section.totalIncome, section.currency)}`,
        `${section.currency} ${formatAmount(section.totalExpense, section.currency)}`,
        `${section.bankBalance < 0 ? '-' : ''}${section.currency} ${formatAmount(
          section.bankBalance,
          section.currency
        )}`,
        `${section.walletBalance < 0 ? '-' : ''}${section.currency} ${formatAmount(
          section.walletBalance,
          section.currency
        )}`,
        `${section.netBalance < 0 ? '-' : ''}${section.currency} ${formatAmount(
          section.netBalance,
          section.currency
        )}`,
        section.rows.length,
      ],
      [],
      [`Expense Category Breakdown (${section.currency})`],
      ['Category', 'Transaction Count', 'Total Amount', '% of Total Expense']
    );

    if (section.categoryBreakdown.length > 0) {
      for (const cat of section.categoryBreakdown) {
        summarySheetRows.push([
          cat.name,
          cat.count,
          Number(cat.amount.toFixed(3)),
          `${cat.percentage.toFixed(1)}%`,
        ]);
      }
    } else {
      summarySheetRows.push(['No expense categories recorded', 0, 0, '0.0%']);
    }

    summarySheetRows.push([], []);
  }

  const summarySheet = XLSX.utils.aoa_to_sheet(summarySheetRows);
  summarySheet['!cols'] = [
    { wch: 28 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 18 },
    { wch: 14 },
  ];
  XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary & Categories');

  // Separate Transaction Worksheet per Currency / Slot
  let totalExportedRows = 0;
  for (const section of sections) {
    totalExportedRows += section.rows.length;

    const txSheetRows = [
      [`SA EXPENCE TRACKER - ${section.title}`],
      [`Account Holder: ${user.name} (${user.email})`],
      [`Report Period: ${scopeLabel} | Generated: ${generatedLabel}`],
      [],
      [
        'Date',
        'Type',
        'Category',
        'Note',
        'Pocket',
        'Mode',
        'Currency',
        'Amount',
      ],
    ];

    if (section.rows.length > 0) {
      for (const tx of section.rows) {
        const cat = resolveCategoryMeta(tx.category, tx.type, customCategories);
        txSheetRows.push([
          tx.date,
          getExportTypeLabel(tx),
          cat.name,
          formatTransactionNote(tx, customCategories),
          getExportPocketLabel(tx),
          tx.paymentMode,
          tx.currency,
          tx.type === 'expense' ? -tx.amount : tx.amount,
        ]);
      }
    } else {
      txSheetRows.push([
        '—',
        '—',
        '—',
        `No ${section.currency} transactions recorded for ${scopeLabel}`,
        '—',
        '—',
        section.currency,
        0,
      ]);
    }

    txSheetRows.push(
      [],
      [`${section.title} Totals`, '', '', '', '', '', '', ''],
      ['Total Income', section.totalIncome, '', '', '', '', '', ''],
      ['Total Expense', section.totalExpense, '', '', '', '', '', ''],
      ['Bank Balance', section.bankBalance, '', '', '', '', '', ''],
      ['Wallet (By Hand)', section.walletBalance, '', '', '', '', '', ''],
      ['Net Balance', section.netBalance, '', '', '', '', '', '']
    );

    const txSheet = XLSX.utils.aoa_to_sheet(txSheetRows);
    txSheet['!cols'] = [
      { wch: 14 },
      { wch: 12 },
      { wch: 18 },
      { wch: 30 },
      { wch: 16 },
      { wch: 14 },
      { wch: 11 },
      { wch: 16 },
    ];

    // Excel limits sheet names to 31 chars
    const safeSheetName = section.title.slice(0, 31);
    XLSX.utils.book_append_sheet(workbook, txSheet, safeSheetName);
  }

  const filename = buildExportFilename(user, currencyFilter, 'xlsx');

  XLSX.writeFile(workbook, filename);
  return { count: totalExportedRows, filename };
}

function drawPdfHeaderBanner(doc, { user, scopeLabel, filterLabel }) {
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFillColor(5, 150, 105);
  doc.rect(0, 0, pageWidth, 82, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.text('SA EXPENCE TRACKER', 40, 35);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.text('Financial Statement & Category Analytics', 40, 54);
  doc.text(
    `Generated: ${formatDisplayDate(getTodayIsoDate())}`,
    pageWidth - 40,
    54,
    { align: 'right' }
  );

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10.5);
  doc.text(`Account Holder: ${user.name}`, 40, 104);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Email: ${user.email}`, 40, 119);
  doc.text(`Report Period: ${scopeLabel}`, pageWidth - 40, 104, {
    align: 'right',
  });
  doc.text(`Currency Scope: ${filterLabel}`, pageWidth - 40, 119, {
    align: 'right',
  });

  return 136;
}

function ensureSpace(doc, currentY, requiredHeight) {
  const pageHeight = doc.internal.pageSize.getHeight();
  const bottomLimit = pageHeight - 44;
  if (currentY + requiredHeight > bottomLimit) {
    doc.addPage();
    return 40;
  }
  return currentY;
}

function drawSectionBanner(doc, y, section) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 80;

  doc.setFillColor(241, 245, 249);
  doc.roundedRect(40, y, contentWidth, 28, 6, 6, 'F');

  doc.setFillColor(5, 150, 105);
  doc.roundedRect(40, y, 5, 28, 2, 2, 'F');

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text(section.title, 54, y + 18);

  doc.setTextColor(71, 85, 105);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `${section.rows.length} ${section.rows.length === 1 ? 'entry' : 'entries'}`,
    pageWidth - 52,
    y + 18,
    { align: 'right' }
  );

  return y + 38;
}

function drawKpiSummaryRow(doc, y, section) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 80;
  const gap = 10;
  const cardWidth = (contentWidth - gap * 2) / 3;
  const cardHeight = 56;

  const cards = [
    {
      label: 'TOTAL INCOME',
      value: `+ ${formatCurrencyValue(section.totalIncome, section.currency)}`,
      bg: [236, 253, 245],
      border: [167, 243, 208],
      text: [5, 150, 105],
    },
    {
      label: 'TOTAL EXPENSE',
      value: `- ${formatCurrencyValue(section.totalExpense, section.currency)}`,
      bg: [255, 241, 242],
      border: [254, 205, 211],
      text: [225, 29, 72],
    },
    {
      label: 'NET BALANCE',
      value: `${section.netBalance < 0 ? '-' : ''}${formatCurrencyValue(
        section.netBalance,
        section.currency
      )}`,
      bg: [248, 250, 252],
      border: [203, 213, 225],
      text: section.netBalance >= 0 ? [15, 23, 42] : [225, 29, 72],
    },
  ];

  cards.forEach((card, idx) => {
    const x = 40 + idx * (cardWidth + gap);
    doc.setFillColor(...card.bg);
    doc.setDrawColor(...card.border);
    doc.setLineWidth(0.8);
    doc.roundedRect(x, y, cardWidth, cardHeight, 8, 8, 'FD');

    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(card.label, x + 12, y + 18);

    doc.setTextColor(...card.text);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(card.value, x + 12, y + 39);
  });

  return y + cardHeight + 14;
}

export function exportTransactionsToPdf({
  user,
  transactions,
  customCategories,
  scope,
  selectedMonth,
  currencyFilter,
}) {
  const sections = buildExportSections({
    user,
    transactions,
    customCategories,
    scope,
    selectedMonth,
    currencyFilter,
  });

  const scopeLabel =
    scope === 'month' ? formatMonthLabel(selectedMonth) : 'All Transactions';
  const filterLabel =
    currencyFilter === 'all'
      ? 'All (Separated)'
      : currencyFilter === 'primary'
        ? `Primary (${user.primaryCurrency})`
        : currencyFilter === 'secondary'
          ? `Secondary (${user.secondaryCurrency})`
          : `${currencyFilter} Only`;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - 80;

  let currentY = drawPdfHeaderBanner(doc, { user, scopeLabel, filterLabel });
  let totalExportedRows = 0;

  sections.forEach((section, index) => {
    totalExportedRows += section.rows.length;

    // Start subsequent currency sections on a clean new page when multiple currencies exist
    if (index > 0) {
      doc.addPage();
      currentY = 40;
    }

    currentY = ensureSpace(doc, currentY, 110);
    currentY = drawSectionBanner(doc, currentY, section);
    currentY = drawKpiSummaryRow(doc, currentY, section);

    if (section.rows.length === 0) {
      currentY = ensureSpace(doc, currentY, 54);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(40, currentY, contentWidth, 44, 8, 8, 'FD');
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.text(
        `No transactions recorded in ${section.title} for ${scopeLabel}.`,
        pageWidth / 2,
        currentY + 26,
        { align: 'center' }
      );
      currentY += 58;
      return;
    }

    // Embedded Analytics Charts (Chart 1 + Chart 2 side-by-side)
    const chartHeight = 192;
    const chartGap = 10;
    const chart1Width = 312;
    const chart2Width = contentWidth - chart1Width - chartGap;

    const chart1Png = renderCategoryExpenseChartPng({
      currency: section.currency,
      categoryBreakdown: section.categoryBreakdown,
    });
    const chart2Png = renderIncomeVsExpenseChartPng({
      currency: section.currency,
      totalIncome: section.totalIncome,
      totalExpense: section.totalExpense,
    });

    if (chart1Png || chart2Png) {
      currentY = ensureSpace(doc, currentY, chartHeight + 16);
      if (chart1Png) {
        doc.addImage(chart1Png, 'PNG', 40, currentY, chart1Width, chartHeight);
      }
      if (chart2Png) {
        doc.addImage(
          chart2Png,
          'PNG',
          40 + chart1Width + chartGap,
          currentY,
          chart2Width,
          chartHeight
        );
      }
      currentY += chartHeight + 16;
    }

    // Category Breakdown Table
    currentY = ensureSpace(doc, currentY, 85);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Category Breakdown (${section.currency})`, 40, currentY);
    currentY += 8;

    autoTable(doc, {
      startY: currentY,
      head: [['Category', 'Transactions', 'Total Amount', '% of Expense']],
      body:
        section.categoryBreakdown.length > 0
          ? section.categoryBreakdown.map((cat) => [
              cat.name,
              String(cat.count),
              formatCurrencyValue(cat.amount, section.currency),
              `${cat.percentage.toFixed(1)}%`,
            ])
          : [['No expenses recorded', '0', formatCurrencyValue(0, section.currency), '0.0%']],
      theme: 'grid',
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      headStyles: {
        fillColor: [5, 150, 105],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [30, 41, 59],
      },
      columnStyles: {
        1: { halign: 'center' },
        2: { halign: 'right', fontStyle: 'bold' },
        3: { halign: 'right' },
      },
      margin: { left: 40, right: 40, bottom: 44 },
    });

    currentY = doc.lastAutoTable.finalY + 18;

    // Detailed Transactions Table
    currentY = ensureSpace(doc, currentY, 85);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(`Detailed Transactions (${section.currency})`, 40, currentY);
    currentY += 8;

    autoTable(doc, {
      startY: currentY,
      head: [['Date', 'Type', 'Category', 'Note', 'Pocket', 'Currency', 'Amount']],
      body: section.rows.map((tx) => {
        const cat = resolveCategoryMeta(tx.category, tx.type, customCategories);
        const amountStr =
          tx.type === 'income'
            ? `+ ${formatAmount(tx.amount, tx.currency)}`
            : tx.type === 'transfer'
              ? formatAmount(tx.amount, tx.currency)
              : `- ${formatAmount(tx.amount, tx.currency)}`;

        return [
          formatDisplayDate(tx.date),
          getExportTypeLabel(tx),
          cat.name,
          formatTransactionNote(tx, customCategories),
          getExportPocketLabel(tx),
          tx.currency,
          amountStr,
        ];
      }),
      theme: 'striped',
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8.5,
      },
      bodyStyles: {
        fontSize: 8.2,
        textColor: [30, 41, 59],
      },
      columnStyles: {
        6: { halign: 'right', fontStyle: 'bold' },
      },
      margin: { left: 40, right: 40, bottom: 44 },
    });

    currentY = doc.lastAutoTable.finalY + 20;
  });

  // Page numbers footer on all pages
  const totalPages = doc.getNumberOfPages();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let p = 1; p <= totalPages; p += 1) {
    doc.setPage(p);
    doc.setTextColor(148, 163, 184);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(
      `SA EXPENCE TRACKER • Page ${p} of ${totalPages}`,
      pageWidth / 2,
      pageHeight - 20,
      { align: 'center' }
    );
  }

  const filename = buildExportFilename(user, currencyFilter, 'pdf');

  doc.save(filename);
  return { count: totalExportedRows, filename };
}
