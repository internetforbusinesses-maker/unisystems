import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import type { OrderLine } from "./OrderPanel";
import { formatMoney } from "../utils/money";
import { Icon } from "./Icon";
import { SaleReceipt } from "../features/sales/SaleReceipt";
import {
  type CompleteSaleResult,
  type SaleRecord,
  type TenderMethod,
} from "../features/sales/types";

type TenderDraft = {
  id: string;
  method: TenderMethod;
  amount: string;
  cashReceived: string;
  reference: string;
};

type CheckoutPreviewDialogProps = {
  open: boolean;
  lines: OrderLine[];
  subtotalCents: number;
  onClose: () => void;
  onComplete: (checkout: {
    discountCents: number;
    customerReference: string;
    tenders: {
      method: TenderMethod;
      amountCents: number;
      cashReceivedCents?: number;
      reference?: string;
    }[];
  }) => CompleteSaleResult;
};

function parseMoneyCents(value: string) {
  if (!value.trim()) return 0;
  const parsed = Number(value.trim().replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : null;
}

function formatInputMoney(cents: number) {
  return (cents / 100).toFixed(2);
}

function createTender(method: TenderMethod, amountCents: number): TenderDraft {
  return {
    id: crypto.randomUUID(),
    method,
    amount: formatInputMoney(amountCents),
    cashReceived: "",
    reference: "",
  };
}

export function CheckoutPreviewDialog({
  open,
  lines,
  subtotalCents,
  onClose,
  onComplete,
}: CheckoutPreviewDialogProps) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const [discountInput, setDiscountInput] = useState("0.00");
  const [customerReference, setCustomerReference] = useState("");
  const [tenders, setTenders] = useState<TenderDraft[]>([]);
  const [formError, setFormError] = useState("");
  const [completedSale, setCompletedSale] = useState<SaleRecord | null>(null);

  useEffect(() => {
    if (!open) return;

    setDiscountInput("0.00");
    setCustomerReference("");
    setTenders([createTender("cash", subtotalCents)]);
    setFormError("");
    setCompletedSale(null);
    closeButton.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose]);

  const parsedDiscount = parseMoneyCents(discountInput);
  const discountCents = parsedDiscount ?? 0;
  const totalCents = Math.max(0, subtotalCents - discountCents);
  const tenderValues = useMemo(
    () => tenders.map((tender) => ({
      tender,
      amountCents: parseMoneyCents(tender.amount),
      cashReceivedCents: tender.method === "cash" ? parseMoneyCents(tender.cashReceived) : undefined,
    })),
    [tenders],
  );
  const appliedCents = tenderValues.reduce((sum, tender) => sum + (tender.amountCents ?? 0), 0);
  const remainingCents = totalCents - appliedCents;
  const cashReceivedMissing = tenderValues.some((payment) =>
    payment.tender.method === "cash" &&
    (payment.amountCents === null ||
      payment.cashReceivedCents === null ||
      payment.cashReceivedCents === undefined ||
      payment.cashReceivedCents < payment.amountCents),
  );
  const paymentBalanced = remainingCents === 0 && !cashReceivedMissing;
  const cashChangeCents = tenderValues.reduce((sum, payment) => {
    if (
      payment.tender.method !== "cash" ||
      payment.amountCents === null ||
      payment.cashReceivedCents === null ||
      payment.cashReceivedCents === undefined
    ) {
      return sum;
    }
    return sum + Math.max(0, payment.cashReceivedCents - payment.amountCents);
  }, 0);

  function updateTender(id: string, key: keyof Omit<TenderDraft, "id">, value: string) {
    setTenders((current) => current.map((tender) => (
      tender.id === id ? { ...tender, [key]: value } : tender
    )));
    setFormError("");
  }

  function updateDiscountInput(value: string) {
    const currentDiscount = Math.min(subtotalCents, parseMoneyCents(discountInput) ?? 0);
    const nextDiscount = Math.min(subtotalCents, parseMoneyCents(value) ?? 0);
    const amountChange = currentDiscount - nextDiscount;
    setTenders((current) => {
      if (current.length === 0) return current;
      const lastTender = current[current.length - 1];
      const lastAmount = parseMoneyCents(lastTender.amount) ?? 0;
      return current.map((tender) => tender.id === lastTender.id
        ? { ...tender, amount: formatInputMoney(Math.max(0, lastAmount + amountChange)) }
        : tender);
    });
    setDiscountInput(value);
    setFormError("");
  }

  function addTender() {
    setTenders((current) => {
      const applied = current.reduce((sum, tender) => sum + (parseMoneyCents(tender.amount) ?? 0), 0);
      const remaining = totalCents - applied;
      if (remaining > 0) return [...current, createTender("card", remaining)];

      const lastTender = current[current.length - 1];
      if (!lastTender) return [createTender("card", totalCents)];
      const lastAmount = parseMoneyCents(lastTender.amount) ?? 0;
      const splitAmount = Math.floor(lastAmount / 2);
      if (splitAmount <= 0) return current;

      return [
        ...current.map((tender) => tender.id === lastTender.id
          ? { ...tender, amount: formatInputMoney(lastAmount - splitAmount) }
          : tender),
        createTender("card", splitAmount),
      ];
    });
  }

  function completeCheckout(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (parsedDiscount === null) {
      setFormError("Enter a valid discount amount.");
      return;
    }
    if (discountCents >= subtotalCents) {
      setFormError("Discount must be less than the sale subtotal.");
      return;
    }
    if (tenderValues.some((payment) => payment.amountCents === null || payment.amountCents <= 0)) {
      setFormError("Enter a valid amount for each tender.");
      return;
    }
    if (appliedCents !== totalCents) {
      setFormError(remainingCents > 0
        ? `Tender is short by ${formatMoney(remainingCents)}.`
        : `Tender exceeds the amount due by ${formatMoney(Math.abs(remainingCents))}.`);
      return;
    }
    const cashUnderpaid = tenderValues.find((payment) =>
      payment.tender.method === "cash" &&
      (payment.cashReceivedCents === null || payment.cashReceivedCents === undefined ||
        payment.cashReceivedCents < (payment.amountCents ?? 0)),
    );
    if (cashUnderpaid) {
      setFormError("Cash received must cover the amount allocated to cash.");
      return;
    }

    const result = onComplete({
      discountCents,
      customerReference: customerReference.trim(),
      tenders: tenderValues.map((payment) => ({
        method: payment.tender.method,
        amountCents: payment.amountCents ?? 0,
        cashReceivedCents: payment.cashReceivedCents ?? undefined,
        reference: payment.tender.reference.trim() || undefined,
      })),
    });
    if (!result.success) {
      setFormError(result.error);
      return;
    }
    setCompletedSale(result.sale);
  }

  if (!open) return null;

  if (completedSale) {
    return (
      <div className="dialog-backdrop" role="presentation">
        <section className="checkout-dialog checkout-dialog--complete" role="dialog" aria-modal="true" aria-labelledby="checkout-complete-title">
          <div className="checkout-success-mark"><Icon name="check" size={23} /></div>
          <span className="section-eyebrow">SALE RECORDED IN PREVIEW</span>
          <h2 id="checkout-complete-title">Sale complete</h2>
          <p className="dialog-description">
            Receipt {completedSale.receiptNumber} · {formatMoney(completedSale.totalCents)}
          </p>
          <SaleReceipt sale={completedSale} />
          <div className="checkout-complete-note">
            No payment terminal was contacted. This sample sale and its stock movement are stored only until refresh.
          </div>
          <div className="checkout-complete-actions">
            <button className="product-secondary-action" type="button" onClick={() => window.print()}>
              <Icon name="printer" size={17} /> Print customer receipt
            </button>
            <button className="dialog-primary" type="button" onClick={onClose}>Start new sale</button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div
      className="dialog-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="checkout-dialog checkout-dialog--payment"
        role="dialog"
        aria-modal="true"
        aria-labelledby="checkout-title"
        aria-describedby="checkout-description"
      >
        <div className="dialog-top">
          <div className="dialog-icon"><Icon name="bag" size={22} /></div>
          <button
            ref={closeButton}
            className="dialog-close"
            type="button"
            aria-label="Close checkout"
            onClick={onClose}
          >
            <Icon name="close" size={19} />
          </button>
        </div>
        <span className="section-eyebrow">REGISTER 01 · MAIN STORE</span>
        <h2 id="checkout-title">Checkout</h2>
        <p id="checkout-description" className="dialog-description">
          Review the sale, record the tender, and confirm the change before completing.
        </p>

        <form onSubmit={completeCheckout}>
          <div className="checkout-workspace">
            <section className="checkout-items" aria-label="Sale items">
              <div className="checkout-section-heading">
                <h3>Items</h3><span>{lines.length} {lines.length === 1 ? "line" : "lines"}</span>
              </div>
              <div className="dialog-items">
                {lines.map(({ product, quantity }) => (
                  <div className="sale-review-item" key={product.id}>
                    <span className="sale-review-quantity">{quantity}×</span>
                    <div className="sale-review-product">
                      <strong>{product.name}</strong>
                      <span>{formatMoney(product.priceCents)} / {product.unit}</span>
                    </div>
                    <strong className="sale-review-total">
                      {formatMoney(Math.round(product.priceCents * quantity))}
                    </strong>
                  </div>
                ))}
              </div>

              <label className="checkout-reference-field">
                <span>Customer / order reference <small>Optional</small></span>
                <input
                  type="text"
                  value={customerReference}
                  onChange={(event) => setCustomerReference(event.target.value)}
                  placeholder="Name, account, or order reference"
                  maxLength={80}
                />
              </label>

              <label className="checkout-reference-field checkout-discount-field">
                <span>Discount <small>R amount</small></span>
                <div className="checkout-money-input">
                  <span>R</span>
                  <input
                    type="number"
                    min="0"
                    max={(subtotalCents / 100).toFixed(2)}
                    step="0.01"
                    value={discountInput}
                    onChange={(event) => updateDiscountInput(event.target.value)}
                    aria-label="Discount amount in rand"
                  />
                </div>
              </label>
            </section>

            <section className="checkout-payment" aria-label="Payment tender">
              <div className="checkout-section-heading">
                <h3>Payment</h3>
                <button
                  className="checkout-add-tender"
                  type="button"
                  onClick={addTender}
                  disabled={tenders.length >= 4}
                >
                  <Icon name="plus" size={15} /> Split tender
                </button>
              </div>
              <div className="checkout-tenders">
                {tenders.map((tender, index) => (
                  <div className="checkout-tender" key={tender.id}>
                    <div className="checkout-tender__heading">
                      <strong>Tender {index + 1}</strong>
                      {tenders.length > 1 && (
                        <button
                          className="checkout-remove-tender"
                          type="button"
                          onClick={() => setTenders((current) => current.filter((item) => item.id !== tender.id))}
                          aria-label={`Remove tender ${index + 1}`}
                        >
                          <Icon name="close" size={15} />
                        </button>
                      )}
                    </div>
                    <div className="checkout-tender__fields">
                      <label className="checkout-field">
                        <span>Tender type</span>
                        <select
                          value={tender.method}
                          onChange={(event) => updateTender(tender.id, "method", event.target.value as TenderMethod)}
                        >
                          <option value="cash">Cash</option>
                          <option value="card">Card / terminal</option>
                          <option value="mobile">Mobile / QR</option>
                          <option value="voucher">Voucher</option>
                        </select>
                      </label>
                      <label className="checkout-field">
                        <span>Amount applied</span>
                        <div className="checkout-money-input">
                          <span>R</span>
                          <input
                            type="number"
                            min="0.01"
                            step="0.01"
                            value={tender.amount}
                            onChange={(event) => updateTender(tender.id, "amount", event.target.value)}
                            required
                          />
                        </div>
                      </label>
                      {tender.method === "cash" && (
                        <label className="checkout-field checkout-field--wide">
                          <span>Cash received from customer</span>
                          <div className="checkout-money-input">
                            <span>R</span>
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={tender.cashReceived}
                              onChange={(event) => updateTender(tender.id, "cashReceived", event.target.value)}
                              placeholder="Enter amount received"
                              required
                            />
                          </div>
                        </label>
                      )}
                      {tender.method !== "cash" && (
                        <label className="checkout-field checkout-field--wide">
                          <span>Payment reference <small>Optional · no card details</small></span>
                          <input
                            type="text"
                            value={tender.reference}
                            onChange={(event) => updateTender(tender.id, "reference", event.target.value)}
                            placeholder="Terminal receipt or transaction reference"
                            maxLength={80}
                          />
                        </label>
                      )}
                    </div>
                    {tender.method === "cash" && parseMoneyCents(tender.amount) !== null && (
                      <div className="checkout-cash-shortcuts">
                        <button type="button" onClick={() => updateTender(tender.id, "cashReceived", tender.amount)}>
                          Exact cash
                        </button>
                        {[500, 1000, 2000, 5000]
                          .map((step) => Math.ceil((parseMoneyCents(tender.amount) ?? 0) / step) * step)
                          .filter((amount, shortcutIndex, amounts) =>
                            amount > (parseMoneyCents(tender.amount) ?? 0) &&
                            amounts.indexOf(amount) === shortcutIndex,
                          )
                          .slice(0, 3)
                          .map((amount) => (
                            <button
                              type="button"
                              key={amount}
                              onClick={() => updateTender(tender.id, "cashReceived", formatInputMoney(amount))}
                            >
                              {formatMoney(amount)}
                            </button>
                          ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              <p className="checkout-provider-note">
                Tender entries are simulated in this preview. Card, mobile, and voucher payments need a connected provider before live use.
              </p>
            </section>
          </div>

          <div className="checkout-bottom">
            <div className="checkout-totals">
              <div className="sale-review-summary__row">
                <span>Subtotal</span><strong>{formatMoney(subtotalCents)}</strong>
              </div>
              {discountCents > 0 && (
                <div className="sale-review-summary__row">
                  <span>Discount</span><strong>−{formatMoney(discountCents)}</strong>
                </div>
              )}
              <div className="sale-review-summary__row sale-review-summary__row--muted">
                <span>Tax</span><span>Not configured</span>
              </div>
              <div className="sale-review-summary__total">
                <span>Amount due</span><strong>{formatMoney(totalCents)}</strong>
              </div>
            </div>
            <div className={`checkout-payment-status${paymentBalanced ? " checkout-payment-status--paid" : ""}`}>
              <span>
                {remainingCents > 0
                  ? "Remaining"
                  : remainingCents < 0
                    ? "Over allocated"
                    : cashReceivedMissing
                      ? "Cash received"
                      : "Tender balanced"}
              </span>
              <strong>{cashReceivedMissing && remainingCents === 0 ? "Required" : formatMoney(Math.abs(remainingCents))}</strong>
            </div>
            {cashChangeCents > 0 && (
              <div className="checkout-change">
                <span>Cash change due</span><strong>{formatMoney(cashChangeCents)}</strong>
              </div>
            )}
          </div>

          <div className="checkout-tax-warning">
            <Icon name="info" size={17} />
            <span>Tax is not configured. This preview total excludes tax; configure the store’s tax rules before live sales.</span>
          </div>
          {formError && <p className="product-form-error checkout-error" role="alert">{formError}</p>}
          <div className="checkout-actions">
            <button className="product-secondary-action" type="button" onClick={onClose}>Back to sale</button>
            <button className="dialog-primary" type="submit" disabled={lines.length === 0}>
              Complete sale · {formatMoney(totalCents)}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
