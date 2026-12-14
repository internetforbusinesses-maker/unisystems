import { formatMoney } from "../../utils/money";
import { tenderMethodLabels, type SaleRecord } from "./types";

function formatQuantity(quantity: number) {
  return new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(quantity);
}

function formatReceiptDate(value: string) {
  return new Date(value).toLocaleString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function SaleReceipt({ sale }: { sale: SaleRecord }) {
  return (
    <article className="customer-receipt" aria-label={`Customer receipt ${sale.receiptNumber}`}>
      <header className="customer-receipt__header">
        <span className="customer-receipt__eyebrow">CUSTOMER COPY</span>
        <h3>{sale.merchant.businessName}</h3>
        {sale.merchant.locationName && <strong>{sale.merchant.locationName}</strong>}
        {sale.merchant.address && <span>{sale.merchant.address}</span>}
        {sale.merchant.contact && <span>{sale.merchant.contact}</span>}
        {sale.merchant.taxNumber && <span>Tax no. {sale.merchant.taxNumber}</span>}
      </header>

      <div className="customer-receipt__preview-mark">
        DEMO TRANSACTION · NOT PROOF OF PAYMENT OR A TAX INVOICE
      </div>

      <dl className="customer-receipt__metadata">
        <div><dt>Receipt</dt><dd>{sale.receiptNumber}</dd></div>
        <div><dt>Date</dt><dd>{formatReceiptDate(sale.completedAt)}</dd></div>
        <div><dt>Register</dt><dd>{sale.merchant.registerName}</dd></div>
        {sale.merchant.cashierName && <div><dt>Served by</dt><dd>{sale.merchant.cashierName}</dd></div>}
      </dl>

      <table className="customer-receipt__items">
        <thead>
          <tr><th>Qty</th><th>Item</th><th>Amount</th></tr>
        </thead>
        <tbody>
          {sale.items.map((item) => (
            <tr key={item.productId}>
              <td>{formatQuantity(item.quantity)} {item.unit}</td>
              <td>
                <strong>{item.name}</strong>
                <small>{item.sku} · {formatQuantity(item.quantity)} × {formatMoney(item.unitPriceCents)}</small>
              </td>
              <td>{formatMoney(item.lineTotalCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="customer-receipt__totals">
        <div><span>Subtotal</span><strong>{formatMoney(sale.subtotalCents)}</strong></div>
        {sale.discountCents > 0 && (
          <div><span>Discount</span><strong>−{formatMoney(sale.discountCents)}</strong></div>
        )}
        {sale.taxCents > 0
          ? <div><span>Tax</span><strong>{formatMoney(sale.taxCents)}</strong></div>
          : <div className="customer-receipt__tax-note"><span>Tax</span><span>Not configured</span></div>}
        <div className="customer-receipt__grand-total"><span>Total</span><strong>{formatMoney(sale.totalCents)}</strong></div>
      </div>

      <div className="customer-receipt__payments">
        <strong>Payment breakdown</strong>
        {sale.tenders.map((tender, index) => (
          <div key={`${tender.method}-${index}`}>
            <span>
              {tenderMethodLabels[tender.method]}
              {tender.reference && <small>Ref: {tender.reference}</small>}
            </span>
            <strong>{formatMoney(tender.amountCents)}</strong>
            {tender.method === "cash" && tender.cashReceivedCents !== undefined && (
              <small className="customer-receipt__cash-detail">
                Received {formatMoney(tender.cashReceivedCents)}
              </small>
            )}
          </div>
        ))}
        {sale.changeCents > 0 && (
          <div className="customer-receipt__change">
            <span>Change</span><strong>{formatMoney(sale.changeCents)}</strong>
          </div>
        )}
      </div>

      <footer className="customer-receipt__footer">
        <strong>Keep this receipt for returns or product concerns.</strong>
        <span>Quote the receipt number when asking the store for assistance. {sale.merchant.returnGuidance}</span>
      </footer>
    </article>
  );
}
