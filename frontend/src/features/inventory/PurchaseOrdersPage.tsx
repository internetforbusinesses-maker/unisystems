import { useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import type { Product } from "../pos/products";
import { formatMoney } from "../../utils/money";
import {
  getPurchaseOrderStatus,
  type PurchaseOrder,
  type PurchaseOrderLineInput,
  type PurchaseOrderReceipt,
} from "./purchaseOrderTypes";

type PurchaseOrdersPageProps = {
  products: Product[];
  orders: PurchaseOrder[];
  onCreateOrder: (supplierName: string, lines: PurchaseOrderLineInput[]) => string | undefined;
  onReceiveOrder: (receipt: PurchaseOrderReceipt) => string | undefined;
};

function formatQuantity(quantity: number) {
  return new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(quantity);
}

function formatOrderDate(value: string) {
  return new Date(value).toLocaleString("en-ZA", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function PurchaseOrdersPage({
  products,
  orders,
  onCreateOrder,
  onReceiveOrder,
}: PurchaseOrdersPageProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [supplierName, setSupplierName] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");
  const [orderedQuantity, setOrderedQuantity] = useState("");
  const [unitCost, setUnitCost] = useState("");
  const [draftLines, setDraftLines] = useState<PurchaseOrderLineInput[]>([]);
  const [createError, setCreateError] = useState("");
  const [receivingOrder, setReceivingOrder] = useState<PurchaseOrder | null>(null);
  const [deliveryReference, setDeliveryReference] = useState("");
  const [receivedQuantities, setReceivedQuantities] = useState<Record<string, string>>({});
  const [receiveError, setReceiveError] = useState("");

  const openOrders = orders.filter((order) => getPurchaseOrderStatus(order) !== "Received");
  const partiallyReceivedOrders = orders.filter((order) => getPurchaseOrderStatus(order) === "Partially received");
  const receivedOrders = orders.filter((order) => getPurchaseOrderStatus(order) === "Received");
  const availableProducts = products.filter(
    (product) => product.active !== false && !draftLines.some((line) => line.productId === product.id),
  );

  function startCreateOrder() {
    setSupplierName("");
    setSelectedProductId("");
    setOrderedQuantity("");
    setUnitCost("");
    setDraftLines([]);
    setCreateError("");
    setCreateOpen(true);
  }

  function addDraftLine() {
    const quantity = Number(orderedQuantity);
    const cost = unitCost.trim() ? Number(unitCost) : undefined;
    if (!selectedProductId || !Number.isFinite(quantity) || quantity <= 0) {
      setCreateError("Choose a product and enter an ordered quantity greater than zero.");
      return;
    }
    if (cost !== undefined && (!Number.isFinite(cost) || cost < 0)) {
      setCreateError("Enter a valid non-negative unit cost, or leave it blank.");
      return;
    }
    setDraftLines((current) => [
      ...current,
      {
        productId: selectedProductId,
        quantity: Math.round((quantity + Number.EPSILON) * 1000) / 1000,
        unitCostCents: cost === undefined ? undefined : Math.round(cost * 100),
      },
    ]);
    setSelectedProductId("");
    setOrderedQuantity("");
    setUnitCost("");
    setCreateError("");
  }

  function submitNewOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const supplier = supplierName.trim();
    if (!supplier) {
      setCreateError("Enter the supplier name.");
      return;
    }
    if (draftLines.length === 0) {
      setCreateError("Add at least one product to the purchase order.");
      return;
    }
    const error = onCreateOrder(supplier, draftLines);
    if (error) {
      setCreateError(error);
      return;
    }
    setCreateOpen(false);
  }

  function startReceiving(order: PurchaseOrder) {
    setReceivingOrder(order);
    setDeliveryReference("");
    setReceivedQuantities({});
    setReceiveError("");
  }

  function submitReceipt(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!receivingOrder) return;
    const supplierReference = deliveryReference.trim();
    if (!supplierReference) {
      setReceiveError("Enter the supplier delivery note or reference.");
      return;
    }

    const lines = receivingOrder.lines
      .map((line) => ({
        productId: line.productId,
        quantity: Number(receivedQuantities[line.productId] ?? 0),
      }))
      .filter((line) => line.quantity > 0);
    if (lines.length === 0) {
      setReceiveError("Enter a quantity received for at least one product.");
      return;
    }

    const error = onReceiveOrder({
      orderId: receivingOrder.id,
      supplierReference,
      lines,
    });
    if (error) {
      setReceiveError(error);
      return;
    }
    setReceivingOrder(null);
  }

  return (
    <div className="products-page purchase-orders-page">
      <div className="page-heading products-page__heading">
        <div>
          <div className="section-eyebrow">INVENTORY · PROCUREMENT</div>
          <h1>Supplier orders</h1>
          <p>Track quantities ordered, partial deliveries, and what is still outstanding.</p>
        </div>
        <button className="product-primary-action" type="button" onClick={startCreateOrder}>
          <Icon name="plus" size={18} />
          Create purchase order
        </button>
      </div>

      <div className="products-preview-note" role="note">
        <Icon name="info" size={17} />
        <span>Purchase orders and receipts are preview data held in this browser session; they reset on refresh.</span>
      </div>

      <section className="product-metrics" aria-label="Purchase order summary">
        <article className="product-metric product-metric--attention">
          <span>Open orders</span>
          <strong>{openOrders.length}</strong>
          <small>Ordered or partially received</small>
        </article>
        <article className="product-metric">
          <span>Partially received</span>
          <strong>{partiallyReceivedOrders.length}</strong>
          <small>Some quantities outstanding</small>
        </article>
        <article className="product-metric">
          <span>Awaiting receipt</span>
          <strong>{openOrders.reduce(
            (sum, order) => sum + order.lines.filter((line) => line.receivedQuantity < line.orderedQuantity).length,
            0,
          )}</strong>
          <small>Product lines not fully received</small>
        </article>
        <article className="product-metric">
          <span>Received orders</span>
          <strong>{receivedOrders.length}</strong>
          <small>Fully received in this session</small>
        </article>
      </section>

      {orders.length > 0 ? (
        <section className="purchase-order-list" aria-label="Purchase orders">
          {orders.map((order) => {
            const status = getPurchaseOrderStatus(order);
            return (
              <article className="purchase-order-card" key={order.id}>
                <header className="purchase-order-card__header">
                  <div>
                    <span className="section-eyebrow">{order.orderNumber}</span>
                    <h2>{order.supplierName}</h2>
                    <time dateTime={order.createdAt}>{formatOrderDate(order.createdAt)}</time>
                  </div>
                  <span className={`purchase-order-status purchase-order-status--${status.toLowerCase().replace(" ", "-")}`}>
                    {status}
                  </span>
                </header>
                <div className="products-table-scroll">
                  <table className="products-table purchase-order-table">
                    <thead>
                      <tr>
                        <th scope="col">Product</th>
                        <th scope="col">Ordered</th>
                        <th scope="col">Received</th>
                        <th scope="col">Outstanding</th>
                        <th scope="col">Unit cost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.lines.map((line) => (
                        <tr key={line.productId}>
                          <td>
                            <strong>{line.productName}</strong>
                            <small>{line.sku}</small>
                          </td>
                          <td>{formatQuantity(line.orderedQuantity)} {line.stockUnit}</td>
                          <td>{formatQuantity(line.receivedQuantity)} {line.stockUnit}</td>
                          <td>
                            <strong>{formatQuantity(Math.max(0, line.orderedQuantity - line.receivedQuantity))} {line.stockUnit}</strong>
                          </td>
                          <td>{line.unitCostCents === undefined ? "Not set" : formatMoney(line.unitCostCents)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {status !== "Received" && (
                  <footer className="purchase-order-card__footer">
                    <span>Receiving updates on-hand inventory and records a stock movement.</span>
                    <button className="product-secondary-action" type="button" onClick={() => startReceiving(order)}>
                      <Icon name="inventory" size={16} />
                      Receive items
                    </button>
                  </footer>
                )}
              </article>
            );
          })}
        </section>
      ) : (
        <div className="products-empty-state purchase-orders-empty">
          <strong>No supplier orders yet</strong>
          <p>Create a purchase order to record expected quantities before stock arrives.</p>
          <button className="product-primary-action" type="button" onClick={startCreateOrder}>
            <Icon name="plus" size={17} />
            Create first order
          </button>
        </div>
      )}

      {createOpen && (
        <div className="product-editor-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setCreateOpen(false);
        }}>
          <section className="product-editor purchase-order-dialog" role="dialog" aria-modal="true" aria-labelledby="create-order-title">
            <header className="product-editor__header">
              <div>
                <div className="section-eyebrow">PROCUREMENT</div>
                <h2 id="create-order-title">Create purchase order</h2>
              </div>
              <button type="button" className="product-editor__close" onClick={() => setCreateOpen(false)} aria-label="Close dialog">
                <Icon name="close" size={19} />
              </button>
            </header>
            <form onSubmit={submitNewOrder}>
              <div className="product-editor__fields">
                <label className="product-form-field product-form-field--wide">
                  <span>Supplier name *</span>
                  <input value={supplierName} onChange={(event) => setSupplierName(event.target.value)} required maxLength={100} />
                </label>
                <label className="product-form-field product-form-field--wide">
                  <span>Product *</span>
                  <select value={selectedProductId} onChange={(event) => setSelectedProductId(event.target.value)}>
                    <option value="">Select a product</option>
                    {availableProducts.map((product) => (
                      <option key={product.id} value={product.id}>{product.name} · {product.stockUnit}</option>
                    ))}
                  </select>
                </label>
                <label className="product-form-field">
                  <span>Quantity ordered *</span>
                  <input type="number" min="0.001" step="0.001" value={orderedQuantity} onChange={(event) => setOrderedQuantity(event.target.value)} />
                </label>
                <label className="product-form-field">
                  <span>Unit cost (ZAR, optional)</span>
                  <input type="number" min="0" step="0.01" value={unitCost} onChange={(event) => setUnitCost(event.target.value)} />
                </label>
                <div className="purchase-order-add-line">
                  <button className="product-secondary-action" type="button" onClick={addDraftLine}>
                    <Icon name="plus" size={16} />
                    Add product to order
                  </button>
                </div>
              </div>
              {draftLines.length > 0 && (
                <div className="purchase-order-draft-lines">
                  <strong>Order lines</strong>
                  <ul>
                    {draftLines.map((line) => {
                      const product = products.find((item) => item.id === line.productId);
                      if (!product) return null;
                      return (
                        <li key={line.productId}>
                          <span>{product.name} · {formatQuantity(line.quantity)} {product.stockUnit}</span>
                          <small>{line.unitCostCents === undefined ? "Cost not set" : `${formatMoney(line.unitCostCents)} per ${product.stockUnit}`}</small>
                          <button
                            type="button"
                            onClick={() => setDraftLines((current) => current.filter((item) => item.productId !== line.productId))}
                            aria-label={`Remove ${product.name} from order`}
                          >
                            <Icon name="close" size={15} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {createError && <p className="product-form-error" role="alert">{createError}</p>}
              <footer className="product-editor__actions">
                <button className="product-secondary-action" type="button" onClick={() => setCreateOpen(false)}>Cancel</button>
                <button className="product-primary-action" type="submit">Place order</button>
              </footer>
            </form>
          </section>
        </div>
      )}

      {receivingOrder && (
        <div className="product-editor-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setReceivingOrder(null);
        }}>
          <section className="product-editor purchase-order-dialog" role="dialog" aria-modal="true" aria-labelledby="receive-order-title">
            <header className="product-editor__header">
              <div>
                <div className="section-eyebrow">{receivingOrder.orderNumber}</div>
                <h2 id="receive-order-title">Receive delivery</h2>
              </div>
              <button type="button" className="product-editor__close" onClick={() => setReceivingOrder(null)} aria-label="Close dialog">
                <Icon name="close" size={19} />
              </button>
            </header>
            <form onSubmit={submitReceipt}>
              <label className="product-form-field product-form-field--wide">
                <span>Delivery note / supplier reference *</span>
                <input value={deliveryReference} onChange={(event) => setDeliveryReference(event.target.value)} required maxLength={100} />
              </label>
              <div className="purchase-order-receive-lines">
                {receivingOrder.lines.map((line) => {
                  const outstanding = Math.max(0, line.orderedQuantity - line.receivedQuantity);
                  return (
                    <label className="purchase-order-receive-line" key={line.productId}>
                      <span>
                        <strong>{line.productName}</strong>
                        <small>{formatQuantity(outstanding)} {line.stockUnit} outstanding</small>
                      </span>
                      <input
                        type="number"
                        min="0"
                        max={outstanding}
                        step="0.001"
                        value={receivedQuantities[line.productId] ?? ""}
                        onChange={(event) => setReceivedQuantities((current) => ({
                          ...current,
                          [line.productId]: event.target.value,
                        }))}
                        aria-label={`Quantity received for ${line.productName}`}
                      />
                    </label>
                  );
                })}
              </div>
              {receiveError && <p className="product-form-error" role="alert">{receiveError}</p>}
              <footer className="product-editor__actions">
                <button className="product-secondary-action" type="button" onClick={() => setReceivingOrder(null)}>Cancel</button>
                <button className="product-primary-action" type="submit">Post received stock</button>
              </footer>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
