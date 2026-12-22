import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  formatBankAccountHeading,
  getBanksForSlot,
  getPocketNameById,
  getTransferSummaryLabels,
  normalizeSlotBanks,
} from '../data/bankAccounts';
import { resolveCategoryMeta } from '../data/categories';
import {
  formatAmount,
  formatCurrencyValue,
  getCurrencyName,
} from '../data/currencies';
import {
  computePocketMetrics,
  resolveTransactionNote,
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
  slotBanks,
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

  const sectionSlot =
    slot ||
    (currency === secondaryCurrency && primaryCurrency !== secondaryCurrency
      ? 'secondary'
      : 'primary');
  const bankAccounts = getBanksForSlot(slotBanks, sectionSlot);

  const {
    totalIncome,
    totalExpense,
    bankIncome,
    bankExpense,
    bank2Income,
    bank2Expense,
    bank3Income,
    bank3Expense,
    walletIncome,
    walletExpense,
    bankBalance,
    bank2Balance,
    bank3Balance,
    walletBalance,
    totalBalance: netBalance,
  } = computePocketMetrics(rows, bankAccounts);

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
    sectionSlot,
    currency,
    title,
    bankAccounts,
    rows,
    totalIncome,
    totalExpense,
    bankIncome,
    bankExpense,
    bank2Income,
    bank2Expense,
    bank3Income,
    bank3Expense,
    walletIncome,
    walletExpense,
    bankBalance,
    bank2Balance,
    bank3Balance,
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

  const slotBanks = normalizeSlotBanks(user.slotBanks, user.inrBanks, {
    primaryCurrency: user.primaryCurrency,
    secondaryCurrency: user.secondaryCurrency,
  });

  return descriptors.map((desc) =>
    buildCurrencySectionData({
      slot: desc.slot,
      currency: desc.currency,
      title: desc.title,
      primaryCurrency: user.primaryCurrency,
      secondaryCurrency: user.secondaryCurrency,
      slotBanks,
      transactions,
      customCategories,
      scope,
      selectedMonth,
    })
  );
}

function getExportPocketLabel(tx, bankAccounts) {
  if (tx.type === 'transfer') {
    return `Transfer: ${getTransferSummaryLabels(tx, bankAccounts).summary}`;
  }
  const pocket = resolveTransactionPocket(tx, bankAccounts);
  return getPocketNameById(pocket, bankAccounts);
}

function formatSignedCurrencyLabel(amount, currency) {
  return `${amount < 0 ? '-' : ''}${currency} ${formatAmount(amount, currency)}`;
}

function getPocketBreakdownEntries(section) {
  const banks = section.bankAccounts || getBanksForSlot(null);
  const entries = [
    {
      label: formatBankAccountHeading(banks.bank1),
      income: section.bankIncome,
      expense: section.bankExpense,
      balance: section.bankBalance,
      isTotal: false,
    },
  ];

  if (banks.bank2) {
    entries.push({
      label: formatBankAccountHeading(banks.bank2),
      income: section.bank2Income,
      expense: section.bank2Expense,
      balance: section.bank2Balance,
      isTotal: false,
    });
  }

  if (banks.bank3) {
    entries.push({
      label: formatBankAccountHeading(banks.bank3),
      income: section.bank3Income,
      expense: section.bank3Expense,
      balance: section.bank3Balance,
      isTotal: false,
    });
  }

  entries.push(
    {
      label: 'Wallet (By Hand)',
      income: section.walletIncome,
      expense: section.walletExpense,
      balance: section.walletBalance,
      isTotal: false,
    },
    {
      label:
        banks.bank2 || banks.bank3
          ? 'Combined Total (Banks + Wallet)'
          : 'Combined Total (Bank + Wallet)',
      income: section.totalIncome,
      expense: section.totalExpense,
      balance: section.netBalance,
      isTotal: true,
    }
  );

  return entries;
}

function buildPocketBreakdownRows(section) {
  return [
    ['Pocket', 'Total Income', 'Total Expense', 'Net Balance'],
    ...getPocketBreakdownEntries(section).map((entry) => [
      entry.label,
      formatSignedCurrencyLabel(entry.income, section.currency),
      formatSignedCurrencyLabel(entry.expense, section.currency),
      formatSignedCurrencyLabel(entry.balance, section.currency),
    ]),
  ];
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
  const note = resolveTransactionNote(tx, cat.name);
  if (tx.type === 'transfer') {
    const fallbackNote = tx.note || cat.name;
    return note ? `${note} (${fallbackNote})` : fallbackNote;
  }
  return note || cat.name;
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
      [`=== ${section.title} (${section.rows.length} entries) ===`],
      ...buildPocketBreakdownRows(section),
      [
        'Note: Internal Bank <-> Wallet transfers are excluded from Total Income and Total Expense.',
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
    { wch: 30 },
    { wch: 20 },
    { wch: 20 },
    { wch: 20 },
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
      [`Pocket Summary Breakdown (${section.currency})`],
      ...buildPocketBreakdownRows(section),
      [
        'Note: Internal Bank <-> Wallet transfers are excluded from Total Income and Total Expense.',
      ],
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
          getExportPocketLabel(tx, section.bankAccounts),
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

    const reconciledRows = [];
    for (const entry of getPocketBreakdownEntries(section)) {
      if (entry.isTotal) {
        reconciledRows.push(
          [`${entry.label} Income`, entry.income, '', '', '', '', '', ''],
          [`${entry.label} Expense`, entry.expense, '', '', '', '', '', ''],
          [entry.label, entry.balance, '', '', '', '', '', '']
        );
      } else {
        reconciledRows.push(
          [`${entry.label} - Income`, entry.income, '', '', '', '', '', ''],
          [`${entry.label} - Expense`, entry.expense, '', '', '', '', '', ''],
          [`${entry.label} - Net Balance`, entry.balance, '', '', '', '', '', '']
        );
      }
    }

    txSheetRows.push(
      [],
      [`${section.title} Reconciled Totals`, '', '', '', '', '', '', ''],
      ...reconciledRows
    );

    const txSheet = XLSX.utils.aoa_to_sheet(txSheetRows);
    txSheet['!cols'] = [
      { wch: 32 },
      { wch: 18 },
      { wch: 20 },
      { wch: 30 },
      { wch: 25 },
      { wch: 12 },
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

    // Pocket Summary Breakdown Table (Bank vs Wallet vs Combined Total)
    currentY = ensureSpace(doc, currentY, 108);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(
      `Pocket Balance Breakdown (${section.currency})`,
      40,
      currentY
    );
    currentY += 6;

    const pocketEntries = getPocketBreakdownEntries(section);
    autoTable(doc, {
      startY: currentY,
      head: [['Pocket', 'Total Income', 'Total Expense', 'Net Balance']],
      body: pocketEntries.map((entry) => [
        entry.label,
        `+ ${formatCurrencyValue(entry.income, section.currency)}`,
        `- ${formatCurrencyValue(entry.expense, section.currency)}`,
        `${entry.balance < 0 ? '-' : ''}${formatCurrencyValue(
          entry.balance,
          section.currency
        )}`,
      ]),
      theme: 'grid',
      rowPageBreak: 'avoid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: 8,
      },
      bodyStyles: {
        fontSize: 8.2,
        textColor: [30, 41, 59],
      },
      columnStyles: {
        0: { cellWidth: 185, fontStyle: 'bold' },
        1: { cellWidth: 110, halign: 'right', textColor: [5, 150, 105] },
        2: { cellWidth: 110, halign: 'right', textColor: [225, 29, 72] },
        3: { cellWidth: 110, halign: 'right', fontStyle: 'bold' },
      },
      didParseCell: (hookData) => {
        if (
          hookData.section === 'body' &&
          hookData.row.index === pocketEntries.length - 1
        ) {
          hookData.cell.styles.fillColor = [236, 253, 245];
          hookData.cell.styles.fontStyle = 'bold';
        }
      },
      margin: { left: 40, right: 40, bottom: 44 },
    });

    currentY = doc.lastAutoTable.finalY + 10;
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.text(
      'Note: Internal Bank <-> Wallet transfers move balances between pockets and are excluded from Total Income and Total Expense.',
      40,
      currentY
    );
    currentY += 14;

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
          getExportPocketLabel(tx, section.bankAccounts),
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
        fontSize: 8,
        cellPadding: 4.5,
      },
      bodyStyles: {
        fontSize: 7.8,
        textColor: [30, 41, 59],
        cellPadding: 4.5,
        overflow: 'linebreak',
        valign: 'middle',
      },
      columnStyles: {
        0: { cellWidth: 64 },
        1: { cellWidth: 48 },
        2: { cellWidth: 74 },
        3: { cellWidth: 108 },
        4: { cellWidth: 95 },
        5: { cellWidth: 44, halign: 'center' },
        6: { cellWidth: 82, halign: 'right', fontStyle: 'bold' },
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
