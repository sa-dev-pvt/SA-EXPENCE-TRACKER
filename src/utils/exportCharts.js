import { formatAmount, formatCurrencyValue } from '../data/currencies';

const CHART_PALETTE = [
  '#059669',
  '#0ea5e9',
  '#f59e0b',
  '#f43f5e',
  '#8b5cf6',
  '#14b8a6',
  '#ec4899',
  '#64748b',
];

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}...`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}...`;
}

/**
 * Renders Chart 1: Category-wise Expense Breakdown (Horizontal Bar Chart)
 * at 2x DPI off-screen and returns a PNG data URL.
 */
export function renderCategoryExpenseChartPng({
  currency,
  categoryBreakdown,
}) {
  const width = 660;
  const height = 400;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);

  // Card background
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, 1, 1, width - 2, height - 2, 16);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  ctx.fillText(`Expense by Category (${currency})`, 24, 36);

  ctx.fillStyle = '#64748b';
  ctx.font = '500 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  ctx.fillText('Top spending categories & share of total expense', 24, 58);

  if (!categoryBreakdown || categoryBreakdown.length === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 16px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No expense transactions for this period', width / 2, height / 2 + 12);
    ctx.textAlign = 'left';
    return canvas.toDataURL('image/png');
  }

  // Show up to 6 rows cleanly; group remainder into "Other"
  let items = categoryBreakdown.slice(0, 6);
  if (categoryBreakdown.length > 6) {
    const rest = categoryBreakdown.slice(6);
    const restAmount = rest.reduce((s, r) => s + r.amount, 0);
    const restPct = rest.reduce((s, r) => s + r.percentage, 0);
    const restCount = rest.reduce((s, r) => s + r.count, 0);
    items = [
      ...categoryBreakdown.slice(0, 5),
      {
        name: 'Other Categories',
        amount: restAmount,
        percentage: restPct,
        count: restCount,
      },
    ];
  }

  const maxAmount = Math.max(1, ...items.map((i) => i.amount));
  const startY = 90;
  const rowHeight = 48;
  const labelX = 42;
  const barX = 185;
  const barMaxWidth = 280;
  const valueX = width - 24;

  items.forEach((item, index) => {
    const y = startY + index * rowHeight;
    const color = CHART_PALETTE[index % CHART_PALETTE.length];

    // Legend color dot
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(28, y + 14, 6, 0, Math.PI * 2);
    ctx.fill();

    // Category label
    ctx.fillStyle = '#1e293b';
    ctx.font = '600 14px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(truncateText(ctx, item.name, 134), labelX, y + 19);

    // Track bar
    ctx.fillStyle = '#f1f5f9';
    drawRoundedRect(ctx, barX, y + 5, barMaxWidth, 18, 9);
    ctx.fill();

    // Value bar
    const filledWidth = Math.max(10, (item.amount / maxAmount) * barMaxWidth);
    ctx.fillStyle = color;
    drawRoundedRect(ctx, barX, y + 5, filledWidth, 18, 9);
    ctx.fill();

    // Value & % label on right
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textAlign = 'right';
    const valueText = `${formatCurrencyValue(item.amount, currency)} (${item.percentage.toFixed(1)}%)`;
    ctx.fillText(valueText, valueX, y + 19);
  });

  ctx.textAlign = 'left';
  return canvas.toDataURL('image/png');
}

/**
 * Renders Chart 2: Income vs. Expense Comparison Bar Chart
 * at 2x DPI off-screen and returns a PNG data URL.
 */
export function renderIncomeVsExpenseChartPng({
  currency,
  totalIncome,
  totalExpense,
}) {
  const width = 420;
  const height = 400;
  const scale = 2;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(scale, scale);

  // Card background
  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, 1, 1, width - 2, height - 2, 16);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 20px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  ctx.fillText(`Income vs. Expense (${currency})`, 24, 36);

  const net = totalIncome - totalExpense;
  const netSign = net < 0 ? '-' : '+';
  ctx.fillStyle = net >= 0 ? '#059669' : '#e11d48';
  ctx.font = '700 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
  ctx.fillText(
    `Net: ${netSign} ${formatCurrencyValue(net, currency)}`,
    24,
    58
  );

  if (totalIncome === 0 && totalExpense === 0) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 15px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No activity for this period', width / 2, height / 2 + 12);
    ctx.textAlign = 'left';
    return canvas.toDataURL('image/png');
  }

  const chartTop = 105;
  const chartBottom = 325;
  const chartHeight = chartBottom - chartTop;
  const maxVal = Math.max(1, totalIncome, totalExpense);

  // Horizontal dashed gridlines
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  for (let i = 0; i <= 3; i += 1) {
    const gy = chartTop + (chartHeight / 3) * i;
    ctx.beginPath();
    ctx.moveTo(32, gy);
    ctx.lineTo(width - 32, gy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  // Baseline
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(32, chartBottom);
  ctx.lineTo(width - 32, chartBottom);
  ctx.stroke();

  const barWidth = 96;
  const incomeX = width / 2 - barWidth - 24;
  const expenseX = width / 2 + 24;

  const drawBar = (x, value, color, label) => {
    const barH = value > 0 ? Math.max(12, (value / maxVal) * chartHeight) : 0;
    const y = chartBottom - barH;

    if (barH > 0) {
      ctx.fillStyle = color;
      drawRoundedRect(ctx, x, y, barWidth, barH, 10);
      ctx.fill();
    }

    // Amount label above bar
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${currency} ${formatAmount(value, currency)}`,
      x + barWidth / 2,
      Math.max(88, y - 10)
    );

    // Axis label below baseline
    ctx.fillStyle = '#475569';
    ctx.font = '600 14px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillText(label, x + barWidth / 2, chartBottom + 26);
  };

  drawBar(incomeX, totalIncome, '#059669', 'Total Income');
  drawBar(expenseX, totalExpense, '#f43f5e', 'Total Expense');

  ctx.textAlign = 'left';
  return canvas.toDataURL('image/png');
}
