/**
 * Combined Orders & Slips PDF
 * ---------------------------------------------
 * Creates one printable PDF containing:
 *   1. Cover / index
 *   2. A complete summary and payment-slip record for every order
 *   3. The original work-order PDF for every order
 *   4. Created Gate Pass / Packing List / Invoice documents
 *   5. Standalone saved documents (order ke baghair)
 *
 * Existing document generators are reused so saved edits, overrides and
 * factory layouts remain exactly the same as the individual PDF exports.
 */
const PDFDocument = require('pdfkit');
const { PDFDocument: MergeDocument, StandardFonts, rgb } = require('pdf-lib');
const {
  generateOrderPdfBuffer,
  generateGatePassFormPdfBuffer,
  generatePackingListPdfBuffer,
  generateInvoicePdfBuffer
} = require('./pdfService');
const { formatGatePassNumber } = require('../utils/gatePass');
const { formatPackingListNumber } = require('../utils/packingList');
const { formatInvoiceNumber } = require('../utils/invoice');

const PAGE = {
  width: 595.28,
  height: 841.89,
  margin: 40,
  contentWidth: 515.28
};

const COLORS = {
  navy: '#1E3A8A',
  blue: '#2563EB',
  slate: '#1E293B',
  muted: '#64748B',
  line: '#CBD5E1',
  soft: '#F1F5F9',
  softer: '#F8FAFC',
  green: '#15803D',
  amber: '#B45309',
  red: '#B91C1C'
};

const TYPE_LABEL = {
  gatePass: 'Gate Pass',
  packingList: 'Packing List',
  invoice: 'Commercial Invoice'
};

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function isValidIsoDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
}

function formatDate(value) {
  const raw = String(value || '').slice(0, 10);
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : raw || '-';
}

function money(value) {
  const amount = Number(value) || 0;
  return `${amount < 0 ? '-' : ''}£${Math.abs(amount).toLocaleString('en-GB', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function number(value) {
  return (Number(value) || 0).toLocaleString('en-GB');
}

function cleanText(value, fallback = '-') {
  const text = String(value ?? '').trim();
  return text || fallback;
}

function isOnOrBefore(value, cutoff) {
  const raw = String(value || '').slice(0, 10);
  return !raw || !isValidIsoDate(raw) || raw <= cutoff;
}

function sortByDate(list) {
  return [...list].sort((a, b) => {
    const dateCompare = String(a.orderDate || a.date || '').localeCompare(String(b.orderDate || b.date || ''));
    if (dateCompare !== 0) return dateCompare;
    return String(a.orderNumber || '').localeCompare(String(b.orderNumber || ''), undefined, { numeric: true });
  });
}

function isCreated(order, type) {
  if (type === 'gatePass') {
    return Boolean(order?.gatePassNo || order?.gatePassDate || order?.gatePassDriver || order?.gatePassVehicle);
  }
  if (type === 'packingList') {
    return Boolean(order?.packingListNo || order?.packingDate);
  }
  if (type === 'invoice') {
    return Boolean(order?.invoiceNo || order?.invoiceDate);
  }
  return false;
}

function documentDate(order, type) {
  if (type === 'gatePass') return order?.gatePassDate || order?.orderDate;
  if (type === 'packingList') return order?.packingDate || order?.orderDate;
  if (type === 'invoice') return order?.invoiceDate || order?.orderDate;
  return order?.orderDate;
}

function documentNumber(order, type) {
  if (type === 'gatePass') return formatGatePassNumber(order);
  if (type === 'packingList') return formatPackingListNumber(order);
  if (type === 'invoice') return formatInvoiceNumber(order);
  return order?.orderNumber || '-';
}

function orderStyleSummary(order) {
  const styles = (Array.isArray(order?.items) ? order.items : [])
    .map(item => cleanText(item?.style, ''))
    .filter(Boolean);
  return [...new Set(styles)].join(' & ') || '-';
}

function pdfKitBuffer(draw) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: PAGE.margin, size: 'A4' });
      const chunks = [];
      doc.on('data', chunk => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      draw(doc);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

function drawHeader(doc, company, title, subtitle) {
  const { margin, contentWidth } = PAGE;
  doc.rect(margin, margin, contentWidth, 76).fill(COLORS.navy);
  doc.fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(22)
    .text(company?.name || 'BUTT COLLECTION', margin + 14, margin + 10, { width: 300 });
  doc.font('Helvetica').fontSize(9.5)
    .text(company?.tagline || 'Garment Manufacturing & Exports', margin + 14, margin + 39, { width: 310 });
  doc.font('Helvetica-Bold').fontSize(11)
    .text(title, 330, margin + 15, { width: 210, align: 'right' });
  doc.font('Helvetica').fontSize(9)
    .text(subtitle, 330, margin + 37, { width: 210, align: 'right' });
  doc.fillColor(COLORS.slate);
  return 132;
}

function drawFooter(doc, leftText) {
  const { margin, contentWidth, height } = PAGE;
  doc.strokeColor(COLORS.line).lineWidth(0.5)
    .moveTo(margin, height - 70)
    .lineTo(margin + contentWidth, height - 70)
    .stroke();
  doc.fillColor(COLORS.muted).font('Helvetica').fontSize(8.5)
    .text(leftText, margin, height - 62, { width: contentWidth, align: 'left' });
}

function drawSectionTitle(doc, title, y) {
  doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(12).text(title, PAGE.margin, y);
  return y + 19;
}

function drawCards(doc, cards, y) {
  const { margin, contentWidth } = PAGE;
  const gap = 8;
  const cardWidth = (contentWidth - gap * (cards.length - 1)) / cards.length;
  cards.forEach((card, index) => {
    const x = margin + index * (cardWidth + gap);
    doc.rect(x, y, cardWidth, 58).fill(COLORS.soft);
    doc.rect(x, y, cardWidth, 58).strokeColor(COLORS.line).lineWidth(0.5).stroke();
    doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8)
      .text(card.label.toUpperCase(), x + 8, y + 8, { width: cardWidth - 16, lineBreak: false, ellipsis: true });
    doc.fillColor(card.color || COLORS.slate).font('Helvetica-Bold').fontSize(card.small ? 12 : 15)
      .text(card.value, x + 8, y + 26, { width: cardWidth - 16, lineBreak: false, ellipsis: true });
  });
  doc.fillColor(COLORS.slate);
  return y + 70;
}

function tableColumns(widths) {
  let x = PAGE.margin;
  return widths.map(width => {
    const column = { x, width, align: 'left' };
    x += width;
    return column;
  });
}

function drawTableHeader(doc, columns, y, height = 24) {
  doc.rect(PAGE.margin, y, PAGE.contentWidth, height).fill(COLORS.blue);
  doc.fillColor('#FFFFFF').font('Helvetica-Bold').fontSize(8.5);
  columns.forEach(column => {
    doc.text(column.label, column.x + 5, y + 6, {
      width: column.width - 10,
      align: column.align || 'left',
      lineBreak: false,
      ellipsis: true
    });
  });

  doc.strokeColor('#93C5FD').lineWidth(0.5);
  columns.forEach((column, index) => {
    if (index === 0) return;
    doc.moveTo(column.x, y).lineTo(column.x, y + height).stroke();
  });
  doc.rect(PAGE.margin, y, PAGE.contentWidth, height).stroke();

  doc.fillColor(COLORS.slate);
  return y + height;
}

function drawTableRow(doc, columns, values, y, options = {}) {
  const fontSize = options.fontSize || 9;
  const fontName = options.bold ? 'Helvetica-Bold' : 'Helvetica';
  const wrapColumns = new Set(options.wrapColumns || []);
  doc.font(fontName).fontSize(fontSize);

  let lineCount = 1;
  columns.forEach((column, index) => {
    if (!wrapColumns.has(index)) return;
    const textHeight = doc.heightOfString(cleanText(values[index]), { width: column.width - 10 });
    lineCount = Math.max(lineCount, Math.ceil(textHeight / (fontSize * 1.25)));
  });

  const height = options.height || Math.max(26, lineCount * 11 + 10);
  if (options.fillColor) {
    doc.rect(PAGE.margin, y, PAGE.contentWidth, height).fill(options.fillColor);
  } else if (options.shade) {
    doc.rect(PAGE.margin, y, PAGE.contentWidth, height).fill(COLORS.softer);
  }

  doc.strokeColor(options.gridColor || COLORS.line).lineWidth(0.4);
  columns.forEach((column, index) => {
    if (index === 0) return;
    doc.moveTo(column.x, y).lineTo(column.x, y + height).stroke();
  });
  doc.rect(PAGE.margin, y, PAGE.contentWidth, height).stroke();

  columns.forEach((column, index) => {
    const shouldWrap = wrapColumns.has(index);
    doc.fillColor(options.color || COLORS.slate)
      .font(fontName)
      .fontSize(fontSize)
      .text(cleanText(values[index]), column.x + 5, y + 6, {
        width: column.width - 10,
        height: height - 9,
        align: column.align || 'left',
        lineBreak: shouldWrap,
        ellipsis: !shouldWrap
      });
  });
  doc.fillColor(COLORS.slate).font('Helvetica').fontSize(9);
  return y + height;
}

function ensureSpace(doc, y, required) {
  if (y + required > PAGE.height - 52) {
    doc.addPage();
    return 54;
  }
  return y;
}

function createCoverPdf({ company, orders, cutoff }) {
  const totalPieces = orders.reduce((sum, order) => sum + (Number(order.totalPieces) || 0), 0);
  const totalValue = orders.reduce((sum, order) => sum + (Number(order.totalAmount) || 0), 0);
  const totalReceived = orders.reduce((sum, order) => sum + (Number(order.amountReceived) || 0), 0);
  const totalBalance = orders.reduce((sum, order) => sum + (Number(order.balance) || 0), 0);

  return pdfKitBuffer(doc => {
    let y = drawHeader(doc, company, 'COMBINED REPORT', `Orders & slips till ${formatDate(cutoff)}`);
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(24)
      .text('ALL ORDERS & INVOICE', PAGE.margin, y);
    y += 32;
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(10.5)
      .text(`Complete order records, payment/wasool slip references and saved documents up to ${formatDate(cutoff)}.`, PAGE.margin, y, {
        width: PAGE.contentWidth
      });
    y += 28;

    y = drawSectionTitle(doc, 'ORDERS INCLUDED', y);
    const orderColumns = tableColumns([20, 62, 60, 105.28, 36, 46, 60, 58, 68.28]);
    orderColumns[4].align = 'right';
    orderColumns[6].align = 'right';
    orderColumns[7].align = 'right';
    orderColumns[8].align = 'right';
    y = drawTableHeader(doc, [
      { label: '#' }, { label: 'ORDER #' }, { label: 'DATE' }, { label: 'STYLE / DESCRIPTION' },
      { label: 'PCS', align: 'right' }, { label: 'STATUS' }, { label: 'VALUE', align: 'right' },
      { label: 'RECEIVED', align: 'right' }, { label: 'BALANCE DUE', align: 'right' }
    ].map((column, index) => ({ ...orderColumns[index], ...column })), y);

    orders.forEach((order, index) => {
      y = drawTableRow(doc, orderColumns, [
        index + 1,
        order.orderNumber,
        formatDate(order.orderDate),
        orderStyleSummary(order),
        number(order.totalPieces),
        order.status,
        money(order.totalAmount),
        money(order.amountReceived),
        money(order.balance)
      ], y, { shade: index % 2 === 0, wrapColumns: [3, 5] });
    });

    y = drawTableRow(doc, orderColumns, [
      '', '', '', 'TOTAL PRICE', number(totalPieces), '', money(totalValue), money(totalReceived), money(totalBalance)
    ], y, { height: 30, bold: true, fillColor: '#E2E8F0', color: COLORS.navy });

    drawFooter(doc, `Generated ${new Date().toLocaleString('en-GB')} | Butt Collection Merchandiser Portal`);
  });
}

function createOrderSummaryPdf(order, orderPayments, company) {
  return pdfKitBuffer(doc => {
    let y = drawHeader(doc, company, 'COMPLETE ORDER RECORD', formatDate(order.orderDate));
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(22)
      .text(order.orderNumber || 'ORDER', PAGE.margin, y, { width: 250 });
    doc.fillColor(COLORS.slate).font('Helvetica-Bold').fontSize(12)
      .text(order.customer || '-', 300, y + 4, { width: PAGE.width - PAGE.margin - 300, align: 'right' });
    y += 34;

    const metaColumns = tableColumns([257.64, 257.64]);
    const metaRows = [
      ['Order Date', formatDate(order.orderDate), 'Deadline', formatDate(order.deadline)],
      ['Status', order.status || '-', 'Shipped On', formatDate(order.shippedOn)],
      ['Manufacturer', order.manufacturer || 'Butt Collection', 'Dispatch City', order.dispatchCity || 'Faisalabad']
    ];
    metaRows.forEach((row, rowIndex) => {
      if (rowIndex % 2 === 0) doc.rect(PAGE.margin, y, PAGE.contentWidth, 26).fill(COLORS.softer);
      doc.rect(PAGE.margin, y, PAGE.contentWidth, 26).strokeColor(COLORS.line).lineWidth(0.4).stroke();
      doc.moveTo(metaColumns[1].x, y).lineTo(metaColumns[1].x, y + 26).stroke();
      doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8.5).text(row[0], metaColumns[0].x + 6, y + 8);
      doc.fillColor(COLORS.slate).font('Helvetica').fontSize(9.5).text(cleanText(row[1]), metaColumns[0].x + 92, y + 8, {
        width: 150, lineBreak: false, ellipsis: true
      });
      doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(8.5).text(row[2], metaColumns[1].x + 6, y + 8);
      doc.fillColor(COLORS.slate).font('Helvetica').fontSize(9.5).text(cleanText(row[3]), metaColumns[1].x + 92, y + 8, {
        width: 150, lineBreak: false, ellipsis: true
      });
      y += 26;
    });

    y += 14;
    y = drawCards(doc, [
      { label: 'Total pieces', value: number(order.totalPieces), color: COLORS.blue },
      { label: 'Order value', value: money(order.totalAmount), color: COLORS.navy, small: true },
      { label: 'Wasool', value: money(order.amountReceived), color: COLORS.green, small: true },
      { label: 'Bakaya', value: money(order.balance), color: Number(order.balance) < 0 ? COLORS.blue : COLORS.red, small: true }
    ], y);

    y = drawSectionTitle(doc, 'ITEMS / PRODUCT DETAILS', y);
    const itemColumns = tableColumns([138, 35, 78, 58, 50, 65, 91.28]);
    itemColumns[3].align = 'right';
    itemColumns[4].align = 'right';
    itemColumns[5].align = 'right';
    itemColumns[6].align = 'right';
    y = drawTableHeader(doc, [
      { label: 'STYLE / DESCRIPTION' }, { label: 'GSM', align: 'right' }, { label: 'COLOR' },
      { label: 'CARTONS', align: 'right' }, { label: 'QTY', align: 'right' },
      { label: 'RATE', align: 'right' }, { label: 'AMOUNT', align: 'right' }
    ].map((column, index) => ({ ...itemColumns[index], ...column })), y);

    const items = Array.isArray(order.items) ? order.items : [];
    if (!items.length) {
      y = drawTableRow(doc, itemColumns, ['No items recorded', '-', '-', '-', '-', '-', '-'], y, { height: 25 });
    } else {
      items.forEach((item, index) => {
        y = ensureSpace(doc, y, 40);
        y = drawTableRow(doc, itemColumns, [
          item.style,
          item.gsm,
          item.color || 'Assorted',
          number(item.cartons),
          number(item.qty),
          money(item.rate),
          money(item.amount)
        ], y, { shade: index % 2 === 0, wrapColumns: [0, 2] });
      });
    }
    y = drawTableRow(doc, itemColumns, [
      'TOTAL', '', '', number(items.reduce((sum, item) => sum + (Number(item.cartons) || 0), 0)),
      number(order.totalPieces), '', money(order.totalAmount)
    ], y, { height: 24, bold: true, shade: true });

    y += 16;
    y = drawSectionTitle(doc, 'PAYMENT / WASOOL SLIPS', y);
    const paymentColumns = tableColumns([92, 76, 88, 163, 96.28]);
    paymentColumns[1].align = 'right';
    y = drawTableHeader(doc, [
      { label: 'DATE' }, { label: 'AMOUNT', align: 'right' }, { label: 'METHOD' },
      { label: 'SLIP / REFERENCE ID' }, { label: 'NOTES' }
    ].map((column, index) => ({ ...paymentColumns[index], ...column })), y);

    if (!orderPayments.length) {
      y = drawTableRow(doc, paymentColumns, ['-', '-', '-', 'No payment slip recorded', '-'], y, { height: 28 });
    } else {
      orderPayments.forEach((payment, index) => {
        y = ensureSpace(doc, y, 34);
        y = drawTableRow(doc, paymentColumns, [
          formatDate(payment.date),
          money(payment.amount),
          payment.method,
          payment.reference,
          payment.notes
        ], y, { shade: index % 2 === 0, height: 34 });
      });
      y = drawTableRow(doc, paymentColumns, [
        'TOTAL RECEIVED', money(orderPayments.reduce((sum, payment) => sum + (Number(payment.amount) || 0), 0)), '', '', ''
      ], y, { height: 25, bold: true, shade: true });
    }

    y += 16;
    y = drawSectionTitle(doc, 'CREATED ORDER DOCUMENTS', y);
    const createdDocs = ['gatePass', 'packingList', 'invoice']
      .filter(type => isCreated(order, type))
      .map(type => `${TYPE_LABEL[type]}: ${documentNumber(order, type)}`)
      .join('   |   ');
    doc.fillColor(COLORS.slate).font('Helvetica').fontSize(10)
      .text(createdDocs || 'No Gate Pass / Packing List / Invoice created for this order.', PAGE.margin, y, {
        width: PAGE.contentWidth
      });
    y += 28;

    if (order.notes) {
      y = ensureSpace(doc, y, 44);
      doc.fillColor(COLORS.muted).font('Helvetica-Bold').fontSize(9).text('ORDER NOTES', PAGE.margin, y);
      doc.fillColor(COLORS.slate).font('Helvetica').fontSize(9.5)
        .text(order.notes, PAGE.margin, y + 15, { width: PAGE.contentWidth });
    }

    drawFooter(doc, `${order.orderNumber} | Complete order summary and saved payment-slip references`);
  });
}

function createStandaloneIndexPdf(docs, company) {
  return pdfKitBuffer(doc => {
    let y = drawHeader(doc, company, 'SAVED DOCUMENTS', 'Standalone / order ke baghair');
    doc.fillColor(COLORS.navy).font('Helvetica-Bold').fontSize(22)
      .text('STANDALONE SAVED DOCUMENTS', PAGE.margin, y);
    y += 32;
    doc.fillColor(COLORS.muted).font('Helvetica').fontSize(10.5)
      .text(`${docs.length} saved documents. Yeh documents kisi production order se linked nahi hain.`, PAGE.margin, y, {
        width: PAGE.contentWidth
      });
    y += 30;

    const columns = tableColumns([26, 105, 80, 95, 120, 89.28]);
    y = drawTableHeader(doc, [
      { label: '#' }, { label: 'TYPE' }, { label: 'DOCUMENT NO' }, { label: 'REFERENCE' },
      { label: 'CUSTOMER' }, { label: 'DATE' }
    ].map((column, index) => ({ ...columns[index], ...column })), y);
    docs.forEach((item, index) => {
      y = ensureSpace(doc, y, 28);
      y = drawTableRow(doc, columns, [
        index + 1,
        TYPE_LABEL[item.standaloneType] || item.standaloneType,
        documentNumber(item, item.standaloneType),
        item.orderNumber,
        item.customer,
        formatDate(item.orderDate)
      ], y, { shade: index % 2 === 0, wrapColumns: [1, 3, 4] });
    });

    drawFooter(doc, 'Standalone documents appendix | Butt Collection Merchandiser Portal');
  });
}

async function appendPdf(target, sourceBuffer) {
  const source = await MergeDocument.load(sourceBuffer);
  const pages = await target.copyPages(source, source.getPageIndices());
  pages.forEach(page => target.addPage(page));
  return pages.length;
}

function getOrderPayments(order, payments, cutoff) {
  return payments.filter(payment => {
    const linked = payment.orderId
      ? String(payment.orderId) === String(order.id)
      : String(payment.orderNumber || '') === String(order.orderNumber || '');
    return linked && isOnOrBefore(payment.date, cutoff);
  });
}

async function generateCombinedOrdersPdf({
  orders = [],
  payments = [],
  standaloneDocs = [],
  company = {},
  upto = todayIso(),
  options = {}
}) {
  const cutoff = isValidIsoDate(upto) ? upto : todayIso();
  const include = {
    orders: options.orders !== false,
    payments: options.payments !== false,
    gatePass: options.gatePass !== false,
    packingList: options.packingList !== false,
    invoice: options.invoice !== false,
    standalone: options.standalone !== false
  };

  const includedOrders = include.orders
    ? sortByDate(orders.filter(order => !order.isStandalone && isOnOrBefore(order.orderDate, cutoff)))
    : [];
  const includedStandalone = include.standalone
    ? sortByDate(standaloneDocs.filter(doc => doc.isStandalone && isOnOrBefore(doc.orderDate, cutoff)))
    : [];

  if (!includedOrders.length && !includedStandalone.length) {
    const err = new Error('Is date tak koi order ya saved document nahi mila.');
    err.status = 404;
    throw err;
  }

  const out = await MergeDocument.create();
  const stats = {
    cutoff,
    orders: includedOrders.length,
    paymentSlips: 0,
    orderDocuments: 0,
    standaloneDocuments: includedStandalone.length,
    pages: 0
  };

  await appendPdf(out, await createCoverPdf({
    company,
    orders: includedOrders,
    cutoff
  }));

  for (const order of includedOrders) {
    const orderPayments = include.payments ? getOrderPayments(order, payments, cutoff) : [];
    stats.paymentSlips += orderPayments.length;

    await appendPdf(out, await createOrderSummaryPdf(order, orderPayments, company));
    await appendPdf(out, await generateOrderPdfBuffer(order, company));

    for (const type of ['gatePass', 'packingList', 'invoice']) {
      if (!include[type] || !isCreated(order, type) || !isOnOrBefore(documentDate(order, type), cutoff)) continue;
      let buffer;
      if (type === 'gatePass') {
        buffer = await generateGatePassFormPdfBuffer(order, company, { copies: 1, blank: false, compact: false });
      } else if (type === 'packingList') {
        buffer = await generatePackingListPdfBuffer(order, company);
      } else {
        buffer = await generateInvoicePdfBuffer(order, company, { copies: 1 });
      }
      await appendPdf(out, buffer);
      stats.orderDocuments += 1;
    }
  }

  if (includedStandalone.length) {
    await appendPdf(out, await createStandaloneIndexPdf(includedStandalone, company));
    for (const doc of includedStandalone) {
      let buffer;
      if (doc.standaloneType === 'gatePass') {
        buffer = await generateGatePassFormPdfBuffer(doc, company, { copies: 1, blank: false, compact: false });
      } else if (doc.standaloneType === 'packingList') {
        buffer = await generatePackingListPdfBuffer(doc, company);
      } else if (doc.standaloneType === 'invoice') {
        buffer = await generateInvoicePdfBuffer(doc, company, { copies: 1 });
      } else {
        continue;
      }
      await appendPdf(out, buffer);
    }
  }

  const font = await out.embedFont(StandardFonts.Helvetica);
  out.getPages().forEach((page, index) => {
    const { width } = page.getSize();
    page.drawText(`Combined report | ${index + 1}/${out.getPageCount()}`, {
      x: Math.max(20, width - 145),
      y: 10,
      size: 6.5,
      font,
      color: rgb(0.45, 0.45, 0.45)
    });
  });

  out.setTitle(`Butt Collection - All Orders & Slips till ${formatDate(cutoff)}`);
  out.setAuthor(company?.name || 'Butt Collection');
  out.setSubject(`Orders, payment slip references and saved documents up to ${cutoff}`);
  out.setCreator('Butt Collection Merchandiser Portal');
  out.setCreationDate(new Date());
  out.setModificationDate(new Date());

  stats.pages = out.getPageCount();
  return { buffer: Buffer.from(await out.save()), stats };
}

module.exports = {
  generateCombinedOrdersPdf,
  todayIso
};
