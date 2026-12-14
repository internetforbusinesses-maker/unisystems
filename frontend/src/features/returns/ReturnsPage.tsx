import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import { formatMoney } from "../../utils/money";
import type { SaleRecord } from "../sales/types";
import { downloadCsv } from "../reports/reportUtils";
import { getReturnableSaleLines, getReturnLineValueCents } from "./returnUtils";
import type {
  ReturnCondition,
  ReturnDisposition,
  ReturnLineInput,
  ReturnOutcome,
  ReturnRecord,
} from "./types";

type ReturnsPageProps = {
  sales: SaleRecord[];
  returns: ReturnRecord[];
  onCreateReturn: (input: {
    saleId: string;
    reason: string;
    notes: string;
    outcome: ReturnOutcome;
    lines: ReturnLineInput[];
  }) => string | undefined;
};

type ReturnLineDraft = {
  quantity: string;
  condition: ReturnCondition;
  disposition: ReturnDisposition;
};

const returnReasons = [
  "Faulty or defective",
  "Damaged",
  "Wrong item",
  "Customer changed their mind",
  "Other",
];

const dispositionLabels: Record<ReturnDisposition, string> = {
  restock: "Restock as sellable",
  quarantine: "Quarantine for inspection",
  supplier: "Return to supplier",
  writeoff: "Write off",
};

const conditionLabels: Record<ReturnCondition, string> = {
  unopened: "Unopened",
  resellable: "Opened, resellable",
  damaged: "Damaged",
  faulty: "Faulty",
};

const outcomeLabels: Record<ReturnOutcome, string> = {
  "original-tender": "Original tender (record only)",
  "store-credit": "Store credit (record only)",
  exchange: "Exchange (replacement sale separately)",
};

function formatReturnDate(value: string) {
  return new Date(value).toLocaleString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function ReturnsPage({ sales, returns, onCreateReturn }: ReturnsPageProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [saleQuery, setSaleQuery] = useState("");
  const [selectedSaleId, setSelectedSaleId] = useState("");
  const [lineDrafts, setLineDrafts] = useState<Record<number, ReturnLineDraft>>({});
  const [reason, setReason] = useState(returnReasons[0]);
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState<ReturnOutcome>("original-tender");
  const [formError, setFormError] = useState("");
  const [feedback, setFeedback] = useState("");

  const selectedSale = sales.find((sale) => sale.id === selectedSaleId);
  const selectedBalances = selectedSale ? getReturnableSaleLines(selectedSale, returns) : [];
  const filteredSales = useMemo(() => {
    const term = saleQuery.trim().toLowerCase();
    return [...sales]
      .sort((first, second) => new Date(second.completedAt).getTime() - new Date(first.completedAt).getTime())
      .filter((sale) => {
        const remaining = getReturnableSaleLines(sale, returns);
        const hasReturnableItems = remaining.some((line) => line.remainingQuantity > 0);
        const matchesQuery = !term ||
          sale.receiptNumber.toLowerCase().includes(term) ||
          sale.customerReference.toLowerCase().includes(term) ||
          sale.items.some((item) => item.name.toLowerCase().includes(term) || item.sku.toLowerCase().includes(term));
        return hasReturnableItems && matchesQuery;
      });
  }, [returns, saleQuery, sales]);

  useEffect(() => {
    if (!dialogOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDialogOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dialogOpen]);

  const totalRecordedCents = returns.reduce((sum, item) => sum + item.valueCents, 0);
  const returnedQuantities = returns.flatMap((item) => item.lines);
  const restockedLines = returnedQuantities.filter((line) => line.disposition === "restock").length;
  const quarantinedCount = returnedQuantities.filter((line) => line.disposition === "quarantine").length;
  const visibleReturns = [...returns].sort(
    (first, second) => new Date(second.createdAt).getTime() - new Date(first.createdAt).getTime(),
  );
  const previewValueCents = selectedSale
    ? Object.entries(lineDrafts).reduce((sum, [index, draft]) => {
        const quantity = Number(draft.quantity);
        const balance = selectedBalances[Number(index)];
        return sum + (balance ? getReturnLineValueCents(balance, quantity) : 0);
      }, 0)
    : 0;

  function startReturn() {
    setDialogOpen(true);
    setSelectedSaleId("");
    setSaleQuery("");
    setLineDrafts({});
    setReason(returnReasons[0]);
    setNotes("");
    setOutcome("original-tender");
    setFormError("");
    setFeedback("");
  }

  function selectSale(sale: SaleRecord) {
    setSelectedSaleId(sale.id);
    setLineDrafts({});
    setFormError("");
  }

  function updateLine(index: number, patch: Partial<ReturnLineDraft>) {
    setLineDrafts((current) => {
      const existing = current[index] ?? {
        quantity: "",
        condition: "resellable" as const,
        disposition: "restock" as const,
      };
      return { ...current, [index]: { ...existing, ...patch } };
    });
  }

  function submitReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedSale) {
      setFormError("Select the original sale before recording a return.");
      return;
    }

    const lines: ReturnLineInput[] = [];
    for (const [indexText, draft] of Object.entries(lineDrafts)) {
      const saleLineIndex = Number(indexText);
      const quantity = Number(draft.quantity);
      const balance = selectedBalances[saleLineIndex];
      if (!balance || !Number.isFinite(quantity) || quantity <= 0 || quantity > balance.remainingQuantity) {
        setFormError("Check each returned quantity against the remaining quantity on the original sale.");
        return;
      }
      lines.push({ saleLineIndex, quantity, condition: draft.condition, disposition: draft.disposition });
    }

    if (lines.length === 0) {
      setFormError("Select at least one item and quantity to return.");
      return;
    }

    const error = onCreateReturn({
      saleId: selectedSale.id,
      reason,
      notes: notes.trim(),
      outcome,
      lines,
    });
    if (error) {
      setFormError(error);
      return;
    }

    setDialogOpen(false);
    setFeedback("Return recorded. Refunds and store credit are not transferred or issued in this preview.");
  }

  function exportReturns() {
    downloadCsv("unisystems-returns.csv", [
      ["Return", "Original receipt", "Date", "Processed by", "Processor register", "Reason", "Item", "SKU", "Quantity", "Stock quantity", "Stock unit", "Condition", "Stock disposition", "Value ZAR", "Settlement"],
      ...visibleReturns.flatMap((record) => record.lines.map((line) => [
        record.returnNumber,
        record.originalReceiptNumber,
        record.createdAt,
        record.cashierName || "Unassigned cashier",
        record.processorRegisterName,
        record.reason,
        line.productName,
        line.sku,
        line.quantity,
        line.stockQuantity,
        line.stockUnit,
        conditionLabels[line.condition],
        dispositionLabels[line.disposition],
        (line.valueCents / 100).toFixed(2),
        outcomeLabels[record.outcome],
      ])),
    ]);
  }

  return (
    <div className="products-page returns-page">
      <div className="page-heading products-page__heading">
        <div>
          <div className="section-eyebrow">TRANSACTION MANAGEMENT</div>
          <h1>Returns &amp; refunds</h1>
          <p>Link returned items to the original sale, record the customer outcome, and control what happens to stock.</p>
        </div>
        <button className="product-primary-action" type="button" onClick={startReturn}>
          <Icon name="plus" size={18} />
          Start a return
        </button>
      </div>

      <div className="products-preview-note" role="note">
        <Icon name="info" size={17} />
        <span>Preview only: return records last for this browser session. Refund rules are not enforced; no payment, credit, or replacement sale is processed.</span>
      </div>
      {feedback && <div className="inventory-feedback" role="status">{feedback}</div>}

      <section className="product-metrics" aria-label="Returns summary">
        <article className="product-metric">
          <span>Returns recorded</span>
          <strong>{returns.length}</strong>
          <small>Linked to original receipts</small>
        </article>
        <article className="product-metric">
          <span>Value recorded</span>
          <strong>{formatMoney(totalRecordedCents)}</strong>
          <small>Refund, credit, or exchange value; not settled</small>
        </article>
        <article className="product-metric">
          <span>Restocked lines</span>
          <strong>{restockedLines}</strong>
          <small>Return lines added back to sellable stock</small>
        </article>
        <article className="product-metric product-metric--attention">
          <span>Quarantined lines</span>
          <strong>{quarantinedCount}</strong>
          <small>Awaiting inspection; excluded from sellable stock</small>
        </article>
      </section>

      <section className="products-table-card" aria-label="Return history">
        <div className="returns-history-heading">
          <div>
            <h2>Return history</h2>
            <p>Every record remains connected to its original receipt and stock decision.</p>
          </div>
          <button className="product-secondary-action" type="button" onClick={exportReturns} disabled={returns.length === 0}>
            Export CSV
          </button>
        </div>
        {visibleReturns.length > 0 ? (
          <div className="products-table-scroll">
            <table className="products-table returns-table">
              <thead>
                <tr>
                  <th scope="col">Return</th>
                  <th scope="col">Original receipt</th>
                  <th scope="col">Date</th>
                  <th scope="col">Processed by / register</th>
                  <th scope="col">Items</th>
                  <th scope="col">Reason</th>
                  <th scope="col">Outcome</th>
                  <th scope="col">Recorded value</th>
                  <th scope="col">Settlement</th>
                </tr>
              </thead>
              <tbody>
                {visibleReturns.map((record) => (
                  <tr key={record.id}>
                    <td><div className="product-table-codes"><strong>{record.returnNumber}</strong></div></td>
                    <td><div className="product-table-codes"><strong>{record.originalReceiptNumber}</strong></div></td>
                    <td><span className="sales-date">{formatReturnDate(record.createdAt)}</span></td>
                    <td>{record.cashierName}<small>{record.processorRegisterName}</small></td>
                    <td>{record.lines.map((line) => `${line.productName} × ${line.quantity}`).join(", ")}</td>
                    <td>{record.reason}</td>
                    <td>{[...new Set(record.lines.map((line) => dispositionLabels[line.disposition]))].join(", ")}</td>
                    <td><strong className="sales-total">{formatMoney(record.valueCents)}</strong></td>
                    <td><span className="product-status product-status--inactive">
                      {record.outcome === "original-tender" ? "Refund recorded" : record.outcome === "store-credit" ? "Credit recorded" : "Exchange recorded"} · not settled
                    </span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="products-empty-state">
            <strong>No returns recorded yet</strong>
            <p>Start a return from a completed sale to track refund value and returned stock.</p>
            <button className="product-secondary-action" type="button" onClick={startReturn} disabled={sales.length === 0}>
              {sales.length > 0 ? "Start a return" : "Complete a sale first"}
            </button>
          </div>
        )}
        {visibleReturns.length > 0 && (
          <div className="products-table-footer">
            <strong>{visibleReturns.length} {visibleReturns.length === 1 ? "return" : "returns"}</strong>
            <span>Refund and credit settlement, plus replacement-sale linking, are not connected in this preview.</span>
          </div>
        )}
      </section>

      {dialogOpen && (
        <div className="sale-detail-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setDialogOpen(false);
        }}>
          <section className="sale-detail-dialog return-dialog" role="dialog" aria-modal="true" aria-labelledby="return-dialog-title">
            <div className="product-editor__header">
              <div>
                <div className="section-eyebrow">RETURN WORKFLOW</div>
                <h2 id="return-dialog-title">Record a return</h2>
                <p>Choose the original sale, returned quantity, customer outcome, and stock disposition.</p>
              </div>
              <button className="product-editor__close" type="button" aria-label="Close return form" onClick={() => setDialogOpen(false)}>
                <Icon name="close" size={18} />
              </button>
            </div>

            <form className="return-form" onSubmit={submitReturn}>
              {!selectedSale ? (
                <div className="return-sale-picker">
                  <label className="product-form-field">
                    <span>Find original sale</span>
                    <div className="products-search">
                      <Icon name="search" size={18} />
                      <input
                        type="search"
                        autoFocus
                        value={saleQuery}
                        onChange={(event) => setSaleQuery(event.target.value)}
                        placeholder="Receipt, product, SKU, or customer reference"
                        aria-label="Search original sales"
                      />
                    </div>
                  </label>
                  <div className="return-sale-results">
                    {filteredSales.slice(0, 8).map((sale) => (
                      <button className="return-sale-option" type="button" key={sale.id} onClick={() => selectSale(sale)}>
                        <span><strong>{sale.receiptNumber}</strong><small>{formatReturnDate(sale.completedAt)} · {sale.items.length} lines</small></span>
                        <strong>{formatMoney(sale.totalCents)}</strong>
                      </button>
                    ))}
                    {filteredSales.length === 0 && (
                      <div className="return-sale-empty">
                        {sales.length === 0 ? "No completed sales are available." : "No unreturned sales match this search."}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="return-selected-sale">
                    <div><span>ORIGINAL RECEIPT</span><strong>{selectedSale.receiptNumber}</strong></div>
                    <div><span>SALE DATE</span><strong>{formatReturnDate(selectedSale.completedAt)}</strong></div>
                    <button className="sales-detail-action" type="button" onClick={() => {
                      setSelectedSaleId("");
                      setLineDrafts({});
                    }}>Change sale</button>
                  </div>

                  <div className="return-items-list">
                    {selectedSale.items.map((item, index) => {
                      const balance = selectedBalances[index];
                      const draft = lineDrafts[index];
                      const selectedQuantity = Number(draft?.quantity ?? 0);
                      return (
                        <article className="return-item-card" key={`${selectedSale.id}-${index}`}>
                          <div className="return-item-card__top">
                            <label className="return-item-select">
                              <input
                                type="checkbox"
                                checked={Boolean(draft)}
                                disabled={balance.remainingQuantity <= 0}
                                onChange={(event) => {
                                  if (event.target.checked) {
                                    updateLine(index, { quantity: String(Math.min(balance.remainingQuantity, 1)) });
                                  } else {
                                    setLineDrafts((current) => {
                                      const updated = { ...current };
                                      delete updated[index];
                                      return updated;
                                    });
                                  }
                                }}
                              />
                              <span><strong>{item.name}</strong><small>{item.sku} · Sold {item.quantity} {item.unit} · {formatMoney(item.unitPriceCents)} / {item.unit}</small></span>
                            </label>
                            <span className="return-item-remaining">
                              {balance.remainingQuantity > 0
                                ? `${balance.remainingQuantity} ${item.unit} returnable`
                                : "Fully returned"}
                            </span>
                          </div>
                          {draft && (
                            <div className="return-item-fields">
                              <label className="product-form-field">
                                <span>Quantity</span>
                                <input
                                  type="number"
                                  min="0.001"
                                  max={balance.remainingQuantity}
                                  step="0.001"
                                  value={draft.quantity}
                                  onChange={(event) => updateLine(index, { quantity: event.target.value })}
                                  required
                                />
                              </label>
                              <label className="product-form-field">
                                <span>Condition</span>
                                <select value={draft.condition} onChange={(event) => updateLine(index, { condition: event.target.value as ReturnCondition })}>
                                  {Object.entries(conditionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </select>
                              </label>
                              <label className="product-form-field">
                                <span>Stock disposition</span>
                                <select value={draft.disposition} onChange={(event) => updateLine(index, { disposition: event.target.value as ReturnDisposition })}>
                                  {Object.entries(dispositionLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                                </select>
                              </label>
                              <strong className="return-item-value">{formatMoney(getReturnLineValueCents(balance, selectedQuantity))}</strong>
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>

                  <div className="return-form-grid">
                    <label className="product-form-field">
                      <span>Return reason</span>
                      <select value={reason} onChange={(event) => setReason(event.target.value)}>
                        {returnReasons.map((item) => <option key={item}>{item}</option>)}
                      </select>
                    </label>
                    <label className="product-form-field">
                      <span>Customer outcome</span>
                      <select value={outcome} onChange={(event) => setOutcome(event.target.value as ReturnOutcome)}>
                        {Object.entries(outcomeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                      </select>
                    </label>
                    <label className="product-form-field return-notes-field">
                      <span>Notes (optional)</span>
                      <input value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Condition details or staff notes" />
                    </label>
                  </div>
                  <div className="return-total">
                    <span>Value to record <small>Discounts are allocated from the original sale</small></span>
                    <strong>{formatMoney(previewValueCents)}</strong>
                  </div>
                  <p className="return-settlement-note">
                    This records the intended customer outcome only. It will not transfer money, issue store credit, or link a replacement sale.
                  </p>
                </>
              )}

              {formError && <p className="product-form-error" role="alert">{formError}</p>}
              <div className="sale-detail-actions">
                <button className="product-secondary-action" type="button" onClick={() => setDialogOpen(false)}>Cancel</button>
                {selectedSale && <button className="product-primary-action" type="submit">Record return</button>}
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
