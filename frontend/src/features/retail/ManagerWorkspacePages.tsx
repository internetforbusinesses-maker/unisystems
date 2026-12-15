import { useState, type FormEvent } from "react";
import {
  ApiClientError,
  type Branch,
  type Product,
  type PurchaseOrder,
  type ReturnRecord,
  type SalesReport,
  type Shift,
  type StaffMember,
  type StockItem,
  type Register,
} from "../../services/retailApi";

type ManagerPage = "checkout" | "products" | "inventory" | "returns" | "reports" | "staff" | "orders";
export type ReportPeriod = "today" | "7-days" | "30-days";

function messageOf(error: unknown) {
  return error instanceof ApiClientError ? error.message : "The request failed. Try again.";
}

function isDefiniteRejection(error: unknown) {
  return error instanceof ApiClientError
    && error.status >= 400 && error.status < 500
    && error.code !== "IDEMPOTENCY_KEY_REUSED";
}

function toMinorUnits(value: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : null;
}

function formatQuantity(value: number) {
  return new Intl.NumberFormat(undefined, { maximumFractionDigits: 6 }).format(value);
}

type ManagerOverviewProps = {
  branch: Branch;
  report: SalesReport | null;
  reportPeriod: ReportPeriod;
  onReportPeriodChange: (period: ReportPeriod) => void;
  reportLoading: boolean;
  activeShifts: Shift[];
  registers: Register[];
  staff: StaffMember[];
  products: Product[];
  stock: StockItem[];
  orders: PurchaseOrder[];
  returns: ReturnRecord[];
  money: (cents: number) => string;
  busy: boolean;
  onNavigate: (page: ManagerPage) => void;
  onCloseShift: (shiftId: string, countedCents: number, note: string) => Promise<void>;
};

function ActiveShiftCard({
  shift,
  registerName,
  cashierName,
  money,
  busy,
  onCloseShift,
}: {
  shift: Shift;
  registerName: string;
  cashierName: string;
  money: (cents: number) => string;
  busy: boolean;
  onCloseShift: ManagerOverviewProps["onCloseShift"];
}) {
  const [countedCash, setCountedCash] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const countedCents = toMinorUnits(countedCash);
    if (countedCents === null) {
      setError("Enter a valid counted cash amount.");
      return;
    }
    setError("");
    try {
      await onCloseShift(shift.id, countedCents, note);
      setCountedCash("");
      setNote("");
    } catch (caught) {
      setError(messageOf(caught));
    }
  }

  return (
    <article className="manager-shift-card">
      <header>
        <div>
          <strong>{registerName}</strong>
          <span>{cashierName} · opened {new Date(shift.openedAt).toLocaleString()}</span>
        </div>
        <span className="manager-status">Open</span>
      </header>
      <div className="manager-shift-cash">
        <span>Opening float <strong>{money(shift.openingCashCents)}</strong></span>
        <span>Expected cash to date <strong>{money(shift.expectedCashCents ?? shift.openingCashCents)}</strong></span>
      </div>
      <form className="manager-close-form" onSubmit={(event) => void submit(event)}>
        <label>Counted cash
          <input type="number" min="0" step="0.01" required value={countedCash}
            onChange={(event) => setCountedCash(event.target.value)} />
        </label>
        <label>Close note
          <input maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
        </label>
        <button className="live-secondary-button" type="submit" disabled={busy}>Close and reconcile</button>
      </form>
      {error && <p className="live-error" role="alert">{error}</p>}
    </article>
  );
}

export function ManagerOverviewPage(props: ManagerOverviewProps) {
  const {
    branch, report, reportPeriod, onReportPeriodChange, reportLoading, activeShifts,
    registers, staff, products, stock, orders, returns, money, busy, onNavigate, onCloseShift,
  } = props;
  const lowStock = products.flatMap((product) => {
    if (product.reorderLevel === null) return [];
    const item = stock.find((candidate) => candidate.productId === product.id);
    return item && item.quantity <= product.reorderLevel ? [{ product, item }] : [];
  });
  const openOrders = orders.filter((order) => order.status !== "RECEIVED").length;
  const registerNames = new Map(registers.map((register) => [register.id, register.name]));
  const staffNames = new Map(staff.map((member) => [member.id, member.displayName]));

  return (
    <div className="manager-workspace">
      <section className="manager-welcome live-panel">
        <div>
          <p className="live-eyebrow">STORE OPERATIONS</p>
          <h2>{branch.name} overview</h2>
          <p className="live-muted">Branch-scoped activity and actions, based on records confirmed by the service.</p>
        </div>
        <div className="manager-quick-actions" aria-label="Manager actions">
          <button className="live-primary-button" type="button" onClick={() => onNavigate("orders")}>Supplier orders</button>
          <button className="live-secondary-button" type="button" onClick={() => onNavigate("inventory")}>Inventory</button>
          <button className="live-secondary-button" type="button" onClick={() => onNavigate("reports")}>Branch reports</button>
          <button className="live-secondary-button" type="button" onClick={() => onNavigate("returns")}>Record return</button>
        </div>
      </section>

      <section className="live-kpi-grid manager-kpis" aria-label="Branch performance">
        <article><span>Net sales</span><strong>{report ? money(report.netSalesCents) : "—"}</strong>
          <small>{report?.saleCount ?? 0} completed sales</small></article>
        <article><span>Returns recorded</span><strong>{report ? money(report.returnsCents) : "—"}</strong>
          <small>Manager-authorized in this period</small></article>
        <article><span>Active shifts</span><strong>{activeShifts.length}</strong>
          <small>Across {registers.length} active registers</small></article>
        <article><span>Open supplier orders</span><strong>{openOrders}</strong>
          <small>Ordered or partially received</small></article>
      </section>

      <div className="manager-grid">
        <section className="live-panel manager-section">
          <div className="live-panel-heading">
            <div><h2>Active shifts</h2><p className="live-muted">Expected cash is calculated from completed cash tenders and recorded cash refunds.</p></div>
          </div>
          {activeShifts.length ? (
            <div className="manager-shift-list">
              {activeShifts.map((shift) => (
                <ActiveShiftCard key={shift.id} shift={shift}
                  registerName={registerNames.get(shift.registerId) ?? "Register"}
                  cashierName={staffNames.get(shift.cashierId) ?? "Cashier"}
                  money={money} busy={busy} onCloseShift={onCloseShift} />
              ))}
            </div>
          ) : <p className="live-muted">No open shifts are assigned to this branch.</p>}
        </section>

        <section className="live-panel manager-section">
          <div className="live-panel-heading">
            <div><h2>Financial summary</h2><p className="live-muted">Sales and recorded returns; not a general ledger or tax report.</p></div>
            <label className="manager-period">Period
              <select value={reportPeriod} onChange={(event) => onReportPeriodChange(event.target.value as ReportPeriod)}>
                <option value="today">Today</option>
                <option value="7-days">Last 7 days</option>
                <option value="30-days">Last 30 days</option>
              </select>
            </label>
          </div>
          {reportLoading ? <p className="live-muted">Updating report…</p> : report ? (
            <div className="manager-financial-summary">
              <div><span>Sales before returns</span><strong>{money(report.salesBeforeReturnsCents)}</strong></div>
              <div><span>Recorded returns</span><strong>{money(report.returnsCents)}</strong></div>
              <div><span>Net sales</span><strong>{money(report.netSalesCents)}</strong></div>
              <button type="button" className="live-link-button" onClick={() => onNavigate("reports")}>View cashier breakdown</button>
            </div>
          ) : <p className="live-muted">No report data is available.</p>}
        </section>

        <section className="live-panel manager-section">
          <div className="live-panel-heading">
            <div><h2>Inventory attention</h2><p className="live-muted">Only products with a configured reorder level are flagged.</p></div>
            <button type="button" className="live-link-button" onClick={() => onNavigate("inventory")}>Manage stock</button>
          </div>
          {lowStock.length ? <div className="manager-attention-list">
            {lowStock.slice(0, 6).map(({ product, item }) => (
              <div key={product.id}>
                <span><strong>{product.name}</strong><small>Reorder point {formatQuantity(product.reorderLevel ?? 0)} {item.unit}</small></span>
                <b>{formatQuantity(item.quantity)} {item.unit}</b>
              </div>
            ))}
          </div> : <p className="live-muted">No configured reorder points are currently at or below on-hand stock.</p>}
        </section>

        <section className="live-panel manager-section">
          <div className="live-panel-heading">
            <div><h2>Cashier activity</h2><p className="live-muted">Performance attributed to the cashier on the original sale.</p></div>
            <button type="button" className="live-link-button" onClick={() => onNavigate("staff")}>Staff</button>
          </div>
          {report?.cashiers.length ? <div className="live-table-wrap"><table className="live-table">
            <thead><tr><th>Cashier</th><th>Net sales</th><th>Sales</th><th>Returns</th></tr></thead>
            <tbody>{report.cashiers.map((cashier) => (
              <tr key={cashier.cashierId}>
                <td>{cashier.cashierName}</td>
                <td>{money(cashier.salesBeforeReturnsCents - cashier.returnsCents)}</td>
                <td>{cashier.saleCount}</td>
                <td>{money(cashier.returnsCents)}</td>
              </tr>
            ))}</tbody>
          </table></div> : <p className="live-muted">No cashier sales in the selected period.</p>}
        </section>

        <section className="live-panel manager-section">
          <div className="live-panel-heading">
            <div><h2>Recent returns</h2><p className="live-muted">Recorded return activity with processor and original cashier.</p></div>
            <button type="button" className="live-link-button" onClick={() => onNavigate("returns")}>View returns</button>
          </div>
          {returns.length ? <div className="live-activity-list">
            {returns.slice(0, 5).map((item) => (
              <article key={item.id}>
                <strong>{money(item.refundCents)} · {item.settlementStatus}</strong>
                <span>{item.originalCashierName} · processed by {item.processorName}</span>
                <small>{new Date(item.createdAt).toLocaleString()} · {item.reason}</small>
              </article>
            ))}
          </div> : <p className="live-muted">No returns have been recorded for this branch.</p>}
        </section>

        <section className="live-panel manager-section manager-deferred">
          <h2>Later-phase planning</h2>
          <p className="live-muted">Targets, goals, and forecasting are not active features. They need agreed measures and reliable historical data before they can guide store decisions.</p>
          <div><span>Targets &amp; goals</span><span>Forecasting</span><span>Advanced margin analysis</span></div>
        </section>
      </div>
    </div>
  );
}

type DraftLine = {
  productId: string;
  quantity: number;
  unitCostCents: number | null;
};

type PendingCreate = {
  idempotencyKey: string;
  branchId: string;
  supplierName: string;
  lines: DraftLine[];
};

type PendingReceipt = {
  idempotencyKey: string;
  branchId: string;
  orderId: string;
  supplierReference: string;
  lines: Array<{ orderLineId: string; quantity: number; unitCostCents: number }>;
};

type PurchaseOrdersPageProps = {
  branchId: string;
  currency: string;
  products: Product[];
  orders: PurchaseOrder[];
  busy: boolean;
  money: (cents: number) => string;
  onPendingChange: (pending: boolean) => void;
  onCreate: (command: PendingCreate) => Promise<void>;
  onReceive: (command: PendingReceipt) => Promise<void>;
};

export function LivePurchaseOrdersPage({
  branchId, currency, products, orders, busy, money, onPendingChange, onCreate, onReceive,
}: PurchaseOrdersPageProps) {
  const [supplierName, setSupplierName] = useState("");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [draftLines, setDraftLines] = useState<DraftLine[]>([]);
  const [pendingCreate, setPendingCreate] = useState<PendingCreate | null>(null);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");
  const [receivingOrderId, setReceivingOrderId] = useState("");
  const [supplierReference, setSupplierReference] = useState("");
  const [receiptQuantities, setReceiptQuantities] = useState<Record<string, string>>({});
  const [receiptCosts, setReceiptCosts] = useState<Record<string, string>>({});
  const [pendingReceipt, setPendingReceipt] = useState<PendingReceipt | null>(null);
  const [receiving, setReceiving] = useState(false);
  const [receiveError, setReceiveError] = useState("");

  const openOrders = orders.filter((order) => order.status !== "RECEIVED");
  const partialOrders = orders.filter((order) => order.status === "PARTIALLY_RECEIVED");
  const receivedOrders = orders.filter((order) => order.status === "RECEIVED");
  const availableProducts = products.filter((product) => product.active
    && !draftLines.some((line) => line.productId === product.id));

  function addLine() {
    const selectedProduct = products.find((item) => item.id === productId);
    const parsedQuantity = Number(quantity);
    const costCents = unitCost.trim() ? toMinorUnits(unitCost) : null;
    if (!selectedProduct || !Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      setCreateError("Choose a product and enter an ordered quantity greater than zero.");
      return;
    }
    if (unitCost.trim() && costCents === null) {
      setCreateError("Enter a valid non-negative expected unit cost, or leave it blank.");
      return;
    }
    setDraftLines((current) => [...current, {
      productId: selectedProduct.id,
      quantity: parsedQuantity,
      unitCostCents: costCents,
    }]);
    setProductId("");
    setQuantity("");
    setUnitCost("");
    setCreateError("");
  }

  async function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingCreate) {
      await sendOrder(pendingCreate);
      return;
    }
    const supplier = supplierName.trim();
    if (!supplier || draftLines.length === 0) {
      setCreateError("Enter a supplier and add at least one product.");
      return;
    }
    const command: PendingCreate = {
      idempotencyKey: crypto.randomUUID(),
      branchId,
      supplierName: supplier,
      lines: draftLines.map((line) => ({ ...line })),
    };
    setPendingCreate(command);
    onPendingChange(true);
    await sendOrder(command);
  }

  async function sendOrder(command: PendingCreate) {
    setCreating(true);
    setCreateError("");
    try {
      await onCreate(command);
      setPendingCreate(null);
      onPendingChange(false);
      setSupplierName("");
      setDraftLines([]);
      setCreateError("");
    } catch (caught) {
      if (isDefiniteRejection(caught)) {
        setPendingCreate(null);
        onPendingChange(false);
      }
      setCreateError(`${messageOf(caught)}${isDefiniteRejection(caught)
        ? "" : " Retry the unchanged order to safely reuse its request key."}`);
    } finally {
      setCreating(false);
    }
  }

  function startReceiving(order: PurchaseOrder) {
    setReceivingOrderId(order.id);
    setSupplierReference("");
    setReceiptQuantities({});
    setReceiptCosts({});
    setPendingReceipt(null);
    setReceiveError("");
  }

  async function submitReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingReceipt) {
      await sendReceipt(pendingReceipt);
      return;
    }
    const order = orders.find((item) => item.id === receivingOrderId);
    const reference = supplierReference.trim();
    if (!order || !reference) {
      setReceiveError("Enter the supplier delivery note or reference.");
      return;
    }
    const lines: PendingReceipt["lines"] = [];
    for (const line of order.lines) {
      const outstanding = line.orderedQuantity - line.receivedQuantity;
      const received = Number(receiptQuantities[line.id] ?? 0);
      if (received === 0) continue;
      const costCents = toMinorUnits(receiptCosts[line.id] ?? "");
      if (!Number.isFinite(received) || received < 0 || received > outstanding || costCents === null) {
        setReceiveError("Use a valid quantity up to the outstanding amount and enter each received unit cost.");
        return;
      }
      lines.push({ orderLineId: line.id, quantity: received, unitCostCents: costCents });
    }
    if (!lines.length) {
      setReceiveError("Enter a received quantity for at least one outstanding line.");
      return;
    }
    const command: PendingReceipt = {
      idempotencyKey: crypto.randomUUID(),
      branchId,
      orderId: order.id,
      supplierReference: reference,
      lines,
    };
    setPendingReceipt(command);
    onPendingChange(true);
    await sendReceipt(command);
  }

  async function sendReceipt(command: PendingReceipt) {
    setReceiving(true);
    setReceiveError("");
    try {
      await onReceive(command);
      setPendingReceipt(null);
      onPendingChange(false);
      setReceivingOrderId("");
      setSupplierReference("");
      setReceiptQuantities({});
      setReceiptCosts({});
    } catch (caught) {
      if (isDefiniteRejection(caught)) {
        setPendingReceipt(null);
        onPendingChange(false);
      }
      setReceiveError(`${messageOf(caught)}${isDefiniteRejection(caught)
        ? "" : " Retry the unchanged receipt to safely reuse its request key."}`);
    } finally {
      setReceiving(false);
    }
  }

  return (
    <div className="manager-workspace">
      <section className="live-panel manager-section">
        <div className="live-panel-heading">
          <div><p className="live-eyebrow">INVENTORY · PROCUREMENT</p><h2>Supplier orders</h2>
            <p className="live-muted">Create durable purchase orders and post partial receipts to stock.</p></div>
        </div>
        <div className="live-kpi-grid manager-kpis" aria-label="Purchase order summary">
          <article><span>Open orders</span><strong>{openOrders.length}</strong><small>Ordered or partly received</small></article>
          <article><span>Partially received</span><strong>{partialOrders.length}</strong><small>Some quantities outstanding</small></article>
          <article><span>Lines awaiting receipt</span><strong>{openOrders.reduce((total, order) =>
            total + order.lines.filter((line) => line.receivedQuantity < line.orderedQuantity).length, 0)}</strong>
            <small>Across this branch</small></article>
          <article><span>Fully received</span><strong>{receivedOrders.length}</strong><small>Recent completed orders</small></article>
        </div>
      </section>

      <div className="manager-grid manager-orders-grid">
        <form className="live-panel live-form manager-section" onSubmit={(event) => void submitOrder(event)}>
          <h2>Create purchase order</h2>
          <p className="live-muted">This records an order for the selected branch; it does not send an order to a supplier.</p>
          {pendingCreate && <p className="live-warning">The result may be unknown. Retry this exact order without changing it.</p>}
          <fieldset disabled={busy || creating || Boolean(pendingCreate) || Boolean(pendingReceipt)}>
            <label>Supplier name<input required maxLength={160} value={supplierName}
              onChange={(event) => setSupplierName(event.target.value)} /></label>
            <label>Product<select value={productId} onChange={(event) => setProductId(event.target.value)}>
              <option value="">Select a product</option>
              {availableProducts.map((product) => <option key={product.id} value={product.id}>
                {product.name} · {product.stockUnit}
              </option>)}
            </select></label>
            <label>Quantity ordered<input type="number" min="0.000001"
              step={productId ? 10 ** -((products.find((item) => item.id === productId)?.quantityPrecision ?? 3)) : "0.001"}
              value={quantity} onChange={(event) => setQuantity(event.target.value)} /></label>
            <label>Expected unit cost ({currency}, optional)<input type="number" min="0" step="0.01"
              value={unitCost} onChange={(event) => setUnitCost(event.target.value)} /></label>
            <button type="button" className="live-secondary-button" onClick={addLine}>Add product to order</button>
          </fieldset>
          {draftLines.length > 0 && <div className="manager-draft-lines">
            <strong>Order lines</strong>
            {draftLines.map((line) => {
              const product = products.find((item) => item.id === line.productId);
              if (!product) return null;
              return <div key={line.productId}>
                <span>{product.name} · {formatQuantity(line.quantity)} {product.stockUnit}</span>
                <small>{line.unitCostCents === null ? "Expected cost not set" : `${money(line.unitCostCents)} per ${product.stockUnit}`}</small>
                {!pendingCreate && <button className="live-link-button" type="button" onClick={() =>
                  setDraftLines((current) => current.filter((item) => item.productId !== line.productId))}>Remove</button>}
              </div>;
            })}
          </div>}
          {createError && <p className="live-error" role="alert">{createError}</p>}
          <button className="live-primary-button" type="submit" disabled={busy || creating || Boolean(pendingReceipt) || (!pendingCreate && draftLines.length === 0)}>
            {creating ? "Saving…" : pendingCreate ? "Retry same order" : "Record purchase order"}
          </button>
        </form>

        <section className="manager-order-list">
          {orders.length ? orders.map((order) => (
            <article className="live-panel manager-order-card" key={order.id}>
              <header>
                <div><p className="live-eyebrow">{order.orderNumber}</p><h3>{order.supplierName}</h3>
                  <small>{new Date(order.createdAt).toLocaleString()}</small></div>
                <span className={`manager-status manager-status--${order.status.toLowerCase().replace("_", "-")}`}>
                  {order.status === "PARTIALLY_RECEIVED" ? "Partially received"
                    : order.status === "RECEIVED" ? "Received" : "Open"}
                </span>
              </header>
              <div className="live-table-wrap"><table className="live-table manager-order-table">
                <thead><tr><th>Product</th><th>Ordered</th><th>Received</th><th>Outstanding</th><th>Expected cost</th></tr></thead>
                <tbody>{order.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.productName}<small>{line.sku}</small></td>
                    <td>{formatQuantity(line.orderedQuantity)} {line.stockUnit}</td>
                    <td>{formatQuantity(line.receivedQuantity)} {line.stockUnit}</td>
                    <td>{formatQuantity(Math.max(0, line.orderedQuantity - line.receivedQuantity))} {line.stockUnit}</td>
                    <td>{line.unitCostCents === null ? "Not set" : money(line.unitCostCents)}</td>
                  </tr>
                ))}</tbody>
              </table></div>
              {order.status !== "RECEIVED" && <button className="live-secondary-button" type="button"
                disabled={busy || Boolean(pendingCreate) || Boolean(pendingReceipt)}
                onClick={() => startReceiving(order)}>Receive items</button>}
              {receivingOrderId === order.id && order.status !== "RECEIVED" && (
                <form className="manager-receipt-form" onSubmit={(event) => void submitReceipt(event)}>
                  <h4>Record supplier receipt</h4>
                  <p className="live-muted">A successful receipt updates stock, delivery history, and order quantities together.</p>
                  {pendingReceipt && <p className="live-warning">The result may be unknown. Retry the exact receipt without changing it.</p>}
                  <fieldset disabled={busy || receiving || Boolean(pendingReceipt) || Boolean(pendingCreate)}>
                    <label>Supplier delivery reference<input required maxLength={120} value={supplierReference}
                      onChange={(event) => setSupplierReference(event.target.value)} /></label>
                    {order.lines.filter((line) => line.receivedQuantity < line.orderedQuantity).map((line) => (
                      <div className="manager-receipt-line" key={line.id}>
                        <strong>{line.productName}<small>{formatQuantity(line.orderedQuantity - line.receivedQuantity)} {line.stockUnit} outstanding</small></strong>
                        <label>Received<input type="number" min="0"
                          max={line.orderedQuantity - line.receivedQuantity}
                          step={10 ** -((products.find((product) => product.id === line.productId)?.quantityPrecision ?? 3))}
                          value={receiptQuantities[line.id] ?? ""}
                          onChange={(event) => setReceiptQuantities((current) => ({ ...current, [line.id]: event.target.value }))} /></label>
                        <label>Actual unit cost ({currency})<input type="number" min="0" step="0.01"
                          value={receiptCosts[line.id] ?? ""}
                          onChange={(event) => setReceiptCosts((current) => ({ ...current, [line.id]: event.target.value }))} /></label>
                      </div>
                    ))}
                  </fieldset>
                  {receiveError && <p className="live-error" role="alert">{receiveError}</p>}
                  <div className="manager-receipt-actions">
                    <button className="live-primary-button" type="submit" disabled={busy || receiving || Boolean(pendingCreate)}>
                      {receiving ? "Posting…" : pendingReceipt ? "Retry same receipt" : "Post receipt"}
                    </button>
                    {!pendingReceipt && <button className="live-secondary-button" type="button"
                      onClick={() => setReceivingOrderId("")}>Cancel</button>}
                  </div>
                </form>
              )}
            </article>
          )) : <div className="live-panel"><h3>No supplier orders yet</h3>
            <p className="live-muted">Create an order to track what the branch expects before items arrive.</p></div>}
        </section>
      </div>
    </div>
  );
}
