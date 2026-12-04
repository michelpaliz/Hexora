import { useLocale } from "@/i18n";
import type { DocumentForm, EditorLine } from "./document-contracts";
import { invoiceLineAmounts, invoiceDraftBreakdown } from "./invoice-draft-totals";
import { formatMoney } from "@/features/invoices/summary";

export function InvoiceProposalLines({lines, money, number}: {
  lines: EditorLine[]; money: (value: unknown) => string; number: (value: string) => string;
}) {
  const {t, locale} = useLocale();
  const labels = [locale === 'es' ? 'Concepto' : 'Concept', t('docQuantity'), locale === 'es' ? 'Unidad' : 'Unit', t('docPrice'), t('tax'), t('docDiscount'), t('total')];
  return <div className="invoice-proposal-table-wrap"><table className="invoice-proposal-table">
    <thead><tr>{labels.map(label => <th key={label} scope="col">{label}</th>)}</tr></thead>
    <tbody>{lines.map(line => {
      const type = String(line.raw.type || 'item');
      const concepts = Array.isArray(line.raw.conceptItems) ? line.raw.conceptItems.filter(item => typeof item === 'string' && item.trim()).join(' · ') : '';
      const title = concepts || String(line.raw.title || line.description || line.raw.text || '');
      const detail = line.description.trim() !== title.trim() ? line.description : '';
      const amounts = type === 'item' ? invoiceLineAmounts(line) : null;
      const content = <><strong>{title || '—'}</strong>{detail && <p>{detail}</p>}{!!line.raw.conceptTitle && <small>{String(line.raw.conceptTitle)}</small>}{!!line.raw.serviceDate && <small>{String(line.raw.serviceDate)}</small>}{type === 'checklist' && Array.isArray(line.raw.items) && <ul>{line.raw.items.map((item, i) => <li key={i}>{item.checked ? '✓' : '○'} {String(item.text || '')}</li>)}</ul>}</>;
      return <tr key={line.key} data-type={type} className="invoice-ai-proposed-line">{type !== 'item' ? <td colSpan={7}>{content}</td> : <>
        <td data-label={labels[0]}>{content}</td>
        <td data-label={labels[1]}>{number(line.quantity)}</td>
        <td data-label={labels[2]}>{line.unitLabel || ({unit: locale === 'es' ? 'Unidad' : 'Unit', hour: t('docHours'), day: t('docDays'), service: t('docServices'), item: t('docItems'), other: t('docOtherUnit')} as Record<string, string>)[line.unit] || line.unit || '—'}</td>
        <td data-label={labels[3]}>{money(line.price)}</td>
        <td data-label={labels[4]}>{number(line.tax)}%</td>
        <td data-label={labels[5]}>{Number(line.discount) > 0 ? `${number(line.discount)}%` : '—'}</td>
        <td data-label={labels[6]}>{money(amounts?.total)}</td>
      </>}</tr>;
    })}</tbody>
  </table></div>;
}

export function InvoiceProposalBreakdown({form}: {form: DocumentForm}) {
  const {locale} = useLocale();
  const amounts = invoiceDraftBreakdown(form);
  const money = (value: number) => formatMoney(String(value), form.currency || form.source?.currency || 'EUR', locale);
  if (!amounts) return null;
  return <div className="review-financial"><small>{locale === "es" ? "Importes estimados" : "Estimated amounts"}</small><span>{locale === "es" ? "Base imponible" : "Taxable base"}<b>{money(amounts.subtotal)}</b></span><dl className="invoice-proposal-breakdown">
    {amounts.discount > 0 && <div><dt>{locale === 'es' ? 'Descuento de factura' : 'Invoice discount'}</dt><dd>{money(amounts.discount)}</dd></div>}
    {amounts.buckets.map(bucket => <div key={bucket.rate}><dt>{locale === 'es' ? 'IVA' : 'VAT'} ({bucket.rate}%)</dt><dd>{money(bucket.tax)}</dd></div>)}
  </dl><span>{locale === "es" ? "Total" : "Total"}<strong>{money(amounts.total)}</strong></span></div>;
}
