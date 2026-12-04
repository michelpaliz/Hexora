import { AnimatedCollapse } from "@/components/motion/animated-collapse";
import type {ReactNode} from "react";
import {ChevronDown, ChevronUp} from "lucide-react";
import {Button} from "@/components/ui/button";
import {useLocale} from "@/i18n";
import {formatMoney} from "@/features/invoices/summary";
import type {EditorLine} from "./document-contracts";
import {invoiceLineAmounts} from "./invoice-draft-totals";

export function ReceiptLineEditor({line,index,currency,expanded,toggle,remove,children}: {line:EditorLine;index:number;currency:string;expanded:boolean;toggle:()=>void;remove:()=>void;children:ReactNode}) {
 const {t,locale}=useLocale();
 return <article className="invoice-line-card receipt-line-editor" data-expanded={expanded}>
  <header className="invoice-item-header" onClick={event=>{if(!(event.target as HTMLElement).closest('button'))toggle();}}>
   <div className="invoice-item-title"><strong>{line.description || `${t('docLine')} ${index+1}`}</strong><small>{line.quantity} {line.unitLabel || line.unit} × {formatMoney(line.price,currency,locale)}</small></div>
   <div className="invoice-item-total"><strong>{formatMoney(invoiceLineAmounts(line)?.total ?? null,currency,locale)}</strong></div>
   <Button type="button" variant="ghost" onClick={remove} aria-label={`${t('docRemove')} ${index+1}`}>{t('docRemove')}</Button>
   <Button type="button" variant="ghost" size="icon" aria-label={`${t('invoiceEditItem')} ${index+1}`} aria-expanded={expanded} aria-controls={`receipt-${line.key}`} onClick={toggle}>{expanded?<ChevronUp size={18}/>:<ChevronDown size={18}/>}</Button>
  </header>
  <AnimatedCollapse open={expanded} keepMounted><div id={`receipt-${line.key}`} className="invoice-item-editor">{children}</div></AnimatedCollapse>
 </article>;
}
