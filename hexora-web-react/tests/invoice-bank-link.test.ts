import {describe,it,expect} from "vitest";
import {availableInvoiceIncome,parseInvoiceLinkSuggestions} from "../src/features/bank/invoice-link-contracts";
describe("invoice linking",()=>{
 it("only offers positive unlinked transactions, including legacy links",()=>{const row={_id:"e1",groupId:"g1",amount:100};expect(availableInvoiceIncome(row)).toBe(true);for(const extra of [{amount:0},{amount:-1},{invoiceIds:["i1"]},{invoice_id:"i1"},{invoice:"i1"},{invoice:{_id:"i1"}},{expenseDocumentIds:["x1"]}])expect(availableInvoiceIncome({...row,...extra})).toBe(false);});
 it("preserves invoice suggestion aliases and supported response envelopes",()=>{const row={targetInvoiceId:"i1",statementEntryId:"e1"};for(const raw of [[row],{suggestions:[row]},{items:[row]},{rows:[row]}])expect(parseInvoiceLinkSuggestions(raw)[0]).toMatchObject({invoiceId:"i1",entryId:"e1"});});
 it("does not invent identities for incomplete suggestions",()=>{expect(parseInvoiceLinkSuggestions([{invoiceId:"i1"}])).toEqual([]);expect(()=>parseInvoiceLinkSuggestions({items:"invalid"})).toThrow();});
});
