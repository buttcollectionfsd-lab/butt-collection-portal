import React from 'react';
import {
  buildPackingBlocks,
  getInvoiceDetails,
  formatPackingDate
} from '../utils/buyerFormats';

const SIZE_ORDER = ['2/3', '3/4', '4/5', '5/6', '7/8', '9/10', '11/12', '13', 'xs', 's', 'm', 'l', 'xl', 'xxl', '2xl', '3xl'];

const styleCodeOf = (style) => {
  const text = String(style || '').trim().toUpperCase();
  return text
    .replace(/\s+\d+\s*GSM$/i, '')
    .replace(/\s+(SET|SUIT|PCS)$/i, '')
    .trim() || text || 'STYLE';
};

const fmt = (value, digits = 2) => {
  const n = Number(value) || 0;
  if (!n) return '-';
  return n.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: digits });
};

/**
 * AQA Excel-style packing list: exporter/importer block, style +
 * composition strip, then a carton table with colour rows, size ratio,
 * per-carton net/gross weights, carton L/W/H and volume CBM.
 */
export default function AqaPackingListDocument({ order, company }) {
  const { blocks, totalCartons, totalPieces } = buildPackingBlocks(order);
  const details = getInvoiceDetails(order, company);
  const seller = details.seller;
  const items = Array.isArray(order?.items) ? order.items : [];

  const styles = [];
  blocks.forEach(block => {
    const code = styleCodeOf(block.style);
    if (code && !styles.includes(code)) styles.push(code);
  });
  const styleList = styles.length ? styles.join(' / ') : String(items[0]?.style || 'STYLE').trim().toUpperCase();
  const description = String(order?.invoiceProductDesc || '').trim() || styleList;
  const composition = details.composition || items[0]?.composition || '';

  const netPerCarton = Number(order?.packingNetWeight) || 0;
  const grossPerCarton = Number(order?.packingGrossWeight) || 0;
  const dimL = Number(order?.packingCartonLength) || 0;
  const dimW = Number(order?.packingCartonWidth) || 0;
  const dimH = Number(order?.packingCartonHeight) || 0;
  const cbmPerCarton = dimL && dimW && dimH ? (dimL * dimW * dimH) / 1000000 : 0;

  const union = new Set();
  blocks.forEach(block => (block.sizeKeys || []).forEach(key => union.add(key)));
  if (!union.size) ['xs', 's', 'm', 'l', 'xl'].forEach(key => union.add(key));
  const sizeKeys = [];
  SIZE_ORDER.forEach(key => { if (union.has(key)) sizeKeys.push(key); });
  union.forEach(key => { if (!sizeKeys.includes(key)) sizeKeys.push(key); });

  const cols = [34, 32, 64, ...sizeKeys.map(() => 24), 46, 34, 44, 34, 46, 20, 20, 20, 38];
  const total = cols.reduce((sum, value) => sum + value, 0);
  const pct = (value) => `${(value / total) * 100}%`;
  const cellCls = 'border border-slate-900 align-middle text-center px-[1px]';
 
  const metaRows = [
    ['Date:', formatPackingDate(order?.packingDate || order?.invoiceDate || new Date())],
    ['Invoice #:', details.invoiceNo || '-'],
    ['Contract #:', details.contractNo || '-'],
    ['PO #:', order?.orderNumber || '-'],
    ['Term of Delivery:', details.deliveryTerm || '-'],
    ['Term of Payment:', details.paymentTerms || '-']
  ];

  let grandCbm = 0;

  return (
    <div className="bg-white shadow-2xl rounded-sm border-2 border-slate-900 px-3 py-2 text-[8px] leading-tight text-slate-900">
      <h1 className="text-center text-[15px] font-extrabold tracking-[0.18em]">PACKING LIST</h1>

      <div className="flex items-start justify-between gap-3 mt-1.5">
        <div className="w-[46%]">
          <p className="font-bold text-[7px]">Exporter</p>
          <p className="font-extrabold text-[9px] mt-0.5">{seller.name}</p>
          <p className="text-[6.6px] mt-0.5">{seller.address}</p>
        </div>
        <table className="w-[52%] border-collapse">
          <tbody>
            {metaRows.map(([label, value]) => (
              <tr key={label}>
                <td className="py-[1px] pr-1 font-bold text-[6.8px] align-top whitespace-nowrap w-[34%]">{label}</td>
                <td className="py-[1px] text-[6.8px] align-top">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex items-start justify-between gap-3 mt-2">
        <div className="w-[46%]">
          <p className="font-bold text-[7px]">Importer</p>
          <p className="font-extrabold text-[8px] mt-0.5">{details.consignee || '-'}</p>
          <p className="text-[6.6px] mt-0.5">{details.consigneeAddress}</p>
        </div>
        <table className="w-[52%] border-collapse table-fixed">
          <colgroup>
            <col style={{ width: '24%' }} />
            <col style={{ width: '76%' }} />
          </colgroup>
          <tbody>
            {[
              ['Style #', styleList],
              ['Description', description],
              ['Composition', composition || '-']
            ].map(([label, value]) => (
              <tr key={label}>
                <td className="border border-slate-900 bg-slate-100 px-1 py-[2px] font-bold text-[6.4px] align-middle">{label}</td>
                <td className="border border-slate-900 px-1 py-[2px] text-[6.6px] align-middle">{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex mt-1.5">
        <div className="border border-slate-900 px-1 py-[2px] w-[26%]">
          <p className="font-bold text-[6.2px]">Marks & nos</p>
          <p className="text-[6.4px] mt-0.5">{order?.packingMarks || '-'}</p>
        </div>
        <div className="border border-slate-900 border-l-0 px-1 py-[2px] flex-1">
          <p className="font-bold text-[6.2px]">Description of goods:</p>
          <p className="text-[6.4px] mt-0.5">{description}{composition ? `  (${composition})` : ''}</p>
        </div>
      </div>

      {blocks.length === 0 && (
        <div className="border border-slate-900 border-t-0 text-center py-3 text-[8px]">
          No items — items add karein to table yahan bane gi.
        </div>
      )}

      {blocks.map((block, blockIndex) => {
        const sizeTotals = {};
        sizeKeys.forEach(key => { sizeTotals[key] = 0; });
        block.rows.forEach(row => {
          sizeKeys.forEach(key => { sizeTotals[key] += Number(row.sizes?.[key]) || 0; });
        });
        const cartons = block.cartons || 1;
        const blockCbm = cbmPerCarton * cartons;
        grandCbm += blockCbm;
        return (
          <div key={block.key || blockIndex} className="mt-1.5">
            <div className="border border-slate-900 bg-[#E8EDF5] px-1 py-[2px] font-bold text-[6.4px]">
              STYLE: {String(block.style || '').trim().toUpperCase()}
              {block.gsm ? ` • ${block.gsm} GSM` : ''} &nbsp;|&nbsp; {Number(block.qty || 0).toLocaleString()} SETS &nbsp;|&nbsp; {block.cartons} CARTONS
            </div>
            <table className="w-full border-collapse table-fixed text-[6.6px]">
              <colgroup>
                {cols.map((value, i) => <col key={i} style={{ width: pct(value) }} />)}
              </colgroup>
              <thead className="font-bold">
                <tr>
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.8px]`}>CARTON<br />#</th>
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.8px]`}>TOTAL<br />CARTONS</th>
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.8px]`}>COLOR/<br />RATIO</th>
                  {sizeKeys.map(size => (
                    <th key={size} className={`${cellCls} bg-slate-900 text-white py-[2px] text-[5.8px] uppercase`}>{size}</th>
                  ))}
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.6px]`}>TOTAL<br />QTY - SETS</th>
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.6px]`}>NET WT<br />- KGS</th>
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.6px]`}>TOTAL NET<br />WT - KGS</th>
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.6px]`}>GROSS WT<br />- KGS</th>
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.6px]`}>TOTAL G.WT<br />- KGS</th>
                  <th colSpan={3} className={`${cellCls} bg-slate-100 py-[1px] text-[5.6px]`}>CARTON SIZE (CMS)</th>
                  <th rowSpan={2} className={`${cellCls} bg-slate-100 py-[2px] text-[5.6px]`}>VOLUME<br />- CBM</th>
                </tr>
                <tr>
                  <th className={`${cellCls} bg-slate-100 text-[5.6px]`}>L</th>
                  <th className={`${cellCls} bg-slate-100 text-[5.6px]`}>W</th>
                  <th className={`${cellCls} bg-slate-100 text-[5.6px]`}>H</th>
                </tr>
              </thead>
              <tbody>
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {rowIndex === 0 && (
                      <>
                        <td rowSpan={block.rows.length} className={cellCls}>{block.range}</td>
                        <td rowSpan={block.rows.length} className={`${cellCls} font-bold`}>{block.cartons}</td>
                      </>
                    )}
                    <td className={`${cellCls} font-bold text-[5.6px]`}>{row.color}</td>
                    {sizeKeys.map(size => (
                      <td key={size} className={cellCls}>{Number(row.sizes?.[size]) || 0 ? row.sizes[size] : '-'}</td>
                    ))}
                    {rowIndex === 0 && <td rowSpan={block.rows.length} className={cellCls} />}
                    <td className={cellCls} />
                    <td className={cellCls} />
                    <td className={cellCls} />
                    <td className={cellCls} />
                    <td className={cellCls} />
                    <td className={cellCls} />
                    <td className={cellCls} />
                    <td className={cellCls} />
                  </tr>
                ))}
              </tbody>
              <tfoot className="font-bold">
                <tr className="bg-slate-50">
                  <td className={cellCls} />
                  <td className={cellCls} />
                  <td className={`${cellCls} text-[5.8px]`}>TOTAL</td>
                  {sizeKeys.map(size => (
                    <td key={size} className={cellCls}>{sizeTotals[size] || '-'}</td>
                  ))}
                  <td className={cellCls}>{fmt(block.perCartonTotal, 0)}</td>
                  <td className={cellCls}>{fmt(netPerCarton)}</td>
                  <td className={cellCls}>{fmt(netPerCarton * cartons)}</td>
                  <td className={cellCls}>{fmt(grossPerCarton)}</td>
                  <td className={cellCls}>{fmt(grossPerCarton * cartons)}</td>
                  <td className={cellCls}>{dimL || '-'}</td>
                  <td className={cellCls}>{dimW || '-'}</td>
                  <td className={cellCls}>{dimH || '-'}</td>
                  <td className={cellCls}>{blockCbm ? fmt(blockCbm, 4) : '-'}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        );
      })}

      {blocks.length > 0 && (
        <table className="w-full border-collapse table-fixed text-[7px] mt-0">
          <colgroup>
            {cols.map((value, i) => <col key={i} style={{ width: pct(value) }} />)}
          </colgroup>
          <tbody>
            <tr className="font-bold bg-[#DCE6F1]">
              <td className={cellCls}>TOTAL:</td>
              <td className={cellCls}>{totalCartons}</td>
              <td className={cellCls} />
              {sizeKeys.map(size => <td key={size} className={cellCls} />)}
              <td className={cellCls}>{totalPieces.toLocaleString()}</td>
              <td className={cellCls} />
              <td className={cellCls}>{fmt(netPerCarton * totalCartons)}</td>
              <td className={cellCls} />
              <td className={cellCls}>{fmt(grossPerCarton * totalCartons)}</td>
              <td colSpan={3} className={cellCls}>{dimL && dimW && dimH ? `${dimL} / ${dimW} / ${dimH}` : ''}</td>
              <td className={cellCls}>{grandCbm ? fmt(grandCbm, 4) : '-'}</td>
            </tr>
          </tbody>
        </table>
      )}

      <div className="flex justify-end mt-3">
        <div className="w-[34%] text-center">
          <p className="font-bold text-[8px]">FOR {seller.name}</p>
          <div className="border-t border-slate-900 mt-6" />
          <p className="font-bold text-[7px] mt-0.5">EXPORT MANAGER</p>
        </div>
      </div>
    </div>
  );
}