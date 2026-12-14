import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import type { Product, ProductCategory } from "../pos/products";

export type MovementKind = "receipt" | "return" | "quarantine" | "supplier-return" | "writeoff" | "count" | "waste" | "sale";

export type InventoryMovementInput = {
  kind: MovementKind;
  quantity: number;
  reason: string;
};

export type InventoryMovement = InventoryMovementInput & {
  id: string;
  productId: string;
  productName: string;
  sku: string;
  stockUnit: string;
  previousStock: number;
  newStock: number;
  createdAt: string;
};

type InventoryPageProps = {
  products: Product[];
  movements: InventoryMovement[];
  onRecordMovement: (productId: string, input: InventoryMovementInput) => boolean;
};

type StockFilter = "all" | "low" | "out" | "healthy" | "no-reorder";

const stockFilters: { value: StockFilter; label: string }[] = [
  { value: "all", label: "All stock" },
  { value: "low", label: "Low stock" },
  { value: "out", label: "Out of stock" },
  { value: "healthy", label: "Healthy" },
  { value: "no-reorder", label: "No reorder point" },
];

function formatQuantity(quantity: number) {
  return new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 3 }).format(quantity);
}

function getStockStatus(product: Product): StockFilter {
  if (product.stock <= 0) return "out";
  if (product.reorderLevel === undefined) return "no-reorder";
  return product.stock <= product.reorderLevel ? "low" : "healthy";
}

function getMovementLabel(movement: InventoryMovement) {
  if (movement.kind === "count") {
    const variance = movement.newStock - movement.previousStock;
    return `Counted ${formatQuantity(movement.quantity)} ${movement.stockUnit} (${variance > 0 ? "+" : ""}${formatQuantity(variance)})`;
  }
  if (movement.kind === "sale") {
    return `Sold −${formatQuantity(movement.quantity)} ${movement.stockUnit}`;
  }
  if (movement.kind === "return") {
    return `Restocked +${formatQuantity(movement.quantity)} ${movement.stockUnit}`;
  }
  if (movement.kind === "quarantine") {
    return `Quarantined ${formatQuantity(movement.quantity)} ${movement.stockUnit}`;
  }
  if (movement.kind === "supplier-return") {
    return `Returned to supplier ${formatQuantity(movement.quantity)} ${movement.stockUnit}`;
  }
  if (movement.kind === "writeoff") {
    return `Written off ${formatQuantity(movement.quantity)} ${movement.stockUnit}`;
  }
  return `Received +${formatQuantity(movement.quantity)} ${movement.stockUnit}`;
}

export function InventoryPage({
  products,
  movements,
  onRecordMovement,
}: InventoryPageProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ProductCategory>("all");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [movementDialogOpen, setMovementDialogOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [movementKind, setMovementKind] = useState<MovementKind>("receipt");
  const [quantity, setQuantity] = useState("");
  const [reason, setReason] = useState("");
  const [formError, setFormError] = useState("");
  const [feedback, setFeedback] = useState("");
  const productSelect = useRef<HTMLSelectElement>(null);
  const quantityInput = useRef<HTMLInputElement>(null);

  const selectedProduct = products.find((product) => product.id === selectedProductId);

  useEffect(() => {
    if (!movementDialogOpen) return;

    if (selectedProductId) quantityInput.current?.focus();
    else productSelect.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMovementDialogOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [movementDialogOpen, selectedProductId]);

  const visibleProducts = useMemo(() => {
    const term = query.trim().toLowerCase();
    return products
      .filter((product) => {
        const matchesQuery =
          !term ||
          product.name.toLowerCase().includes(term) ||
          product.sku.toLowerCase().includes(term) ||
          product.barcode.toLowerCase().includes(term);
        const matchesCategory = categoryFilter === "all" || product.category === categoryFilter;
        const matchesStock = stockFilter === "all" || getStockStatus(product) === stockFilter;
        return matchesQuery && matchesCategory && matchesStock;
      })
      .sort((first, second) => first.name.localeCompare(second.name));
  }, [categoryFilter, products, query, stockFilter]);

  const lowStockCount = products.filter(
    (product) =>
      product.stock > 0 &&
      product.reorderLevel !== undefined &&
      product.stock <= product.reorderLevel,
  ).length;
  const outOfStockCount = products.filter((product) => product.stock <= 0).length;
  const latestMovementByProduct = useMemo(() => {
    const latest = new Map<string, InventoryMovement>();
    for (const movement of movements) {
      if (!latest.has(movement.productId)) latest.set(movement.productId, movement);
    }
    return latest;
  }, [movements]);

  function openMovement(productId = "") {
    setSelectedProductId(productId);
    setMovementKind("receipt");
    setQuantity("");
    setReason("");
    setFormError("");
    setFeedback("");
    setMovementDialogOpen(true);
  }

  function saveMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(quantity);
    const trimmedReason = reason.trim();

    if (!selectedProduct) {
      setFormError("Choose a product to update.");
      return;
    }
    if (!Number.isFinite(amount) || amount < 0 || (movementKind !== "count" && amount === 0)) {
      setFormError(movementKind === "count"
        ? "Enter a valid counted quantity of zero or more."
        : "Enter a quantity greater than zero.");
      return;
    }
    if (!trimmedReason) {
      setFormError("Add a reason or reference for this stock movement.");
      return;
    }
    if (movementKind === "waste" && amount > selectedProduct.stock) {
      setFormError(`Quantity cannot exceed the ${formatQuantity(selectedProduct.stock)} ${selectedProduct.stockUnit} currently on hand.`);
      return;
    }

    const saved = onRecordMovement(selectedProduct.id, {
      kind: movementKind,
      quantity: amount,
      reason: trimmedReason,
    });
    if (!saved) {
      setFormError("This product could not be updated. Refresh the inventory and try again.");
      return;
    }

    const action = movementKind === "receipt"
      ? "Received"
      : movementKind === "count"
        ? "Counted"
        : "Recorded waste for";
    setFeedback(`${action} ${selectedProduct.name}; on-hand stock has been updated.`);
    setMovementDialogOpen(false);
  }

  const enteredQuantity = Number(quantity);
  const projectedStock = selectedProduct && Number.isFinite(enteredQuantity) && enteredQuantity >= 0
    ? movementKind === "receipt"
      ? selectedProduct.stock + enteredQuantity
      : movementKind === "count"
        ? enteredQuantity
        : selectedProduct.stock - enteredQuantity
    : undefined;

  return (
    <div className="products-page inventory-page">
      <div className="page-heading products-page__heading">
        <div>
          <div className="section-eyebrow">STOCK CONTROL</div>
          <h1>Inventory</h1>
          <p>Track on-hand quantities, watch reorder levels, and record stock movements.</p>
        </div>
        <button className="product-primary-action" type="button" onClick={() => openMovement()}>
          <Icon name="plus" size={18} />
          Record stock movement
        </button>
      </div>

      <div className="products-preview-note" role="note">
        <Icon name="info" size={17} />
        <span>Sample stock only. Receipts, counts, and waste are temporary and reset when this preview refreshes.</span>
      </div>
      {feedback && <p className="inventory-feedback" role="status">{feedback}</p>}

      <section className="product-metrics" aria-label="Inventory summary">
        <article className="product-metric">
          <span>Products tracked</span>
          <strong>{products.length}</strong>
          <small>Active and inactive catalog items</small>
        </article>
        <article className="product-metric product-metric--attention">
          <span>Low stock</span>
          <strong>{lowStockCount}</strong>
          <small>At or below reorder point</small>
        </article>
        <article className="product-metric product-metric--critical">
          <span>Out of stock</span>
          <strong>{outOfStockCount}</strong>
          <small>Unavailable until replenished</small>
        </article>
        <article className="product-metric">
          <span>Recorded movements</span>
          <strong>{movements.length}</strong>
          <small>Receipts, counts, waste, and sales</small>
        </article>
      </section>

      <section className="products-table-card" aria-label="Inventory by product">
        <div className="products-toolbar inventory-toolbar">
          <label className="products-search">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, SKU, or barcode"
              aria-label="Search inventory by product name, SKU, or barcode"
            />
          </label>
          <label className="products-filter">
            <span>Category</span>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value as "all" | ProductCategory)}
            >
              <option value="all">All categories</option>
              <option value="Vegetables">Vegetables</option>
              <option value="Fruit">Fruit</option>
              <option value="Pantry">Pantry</option>
            </select>
          </label>
          <label className="products-filter">
            <span>Stock status</span>
            <select value={stockFilter} onChange={(event) => setStockFilter(event.target.value as StockFilter)}>
              {stockFilters.map((filter) => (
                <option key={filter.value} value={filter.value}>{filter.label}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="products-table-scroll">
          <table className="products-table inventory-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">SKU</th>
                <th scope="col">On hand</th>
                <th scope="col">Reorder point</th>
                <th scope="col">Stock status</th>
                <th scope="col">Last movement</th>
                <th scope="col"><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visibleProducts.map((product) => {
                const status = getStockStatus(product);
                const latestMovement = latestMovementByProduct.get(product.id);
                return (
                  <tr key={product.id}>
                    <td>
                      <div className="product-table-identity">
                        <div className="product-table-image" aria-hidden="true">
                          {product.image ? (
                            <img src={product.image} alt="" loading="lazy" decoding="async" />
                          ) : (
                            <span>{product.symbol}</span>
                          )}
                        </div>
                        <div className="product-table-name">
                          <strong>{product.name}</strong>
                          <span>{product.unit}</span>
                        </div>
                      </div>
                    </td>
                    <td><div className="product-table-codes"><strong>{product.sku}</strong></div></td>
                    <td>
                      <div className="product-table-stock">
                        <strong>{formatQuantity(product.stock)} {product.stockUnit}</strong>
                        {product.active === false && <span>Inactive product</span>}
                      </div>
                    </td>
                    <td>
                      <span className={status === "low" || status === "out" ? "product-reorder--low" : ""}>
                        {product.reorderLevel === undefined
                          ? "Not set"
                          : `${formatQuantity(product.reorderLevel)} ${product.stockUnit}`}
                      </span>
                    </td>
                    <td>
                      <span className={`inventory-status inventory-status--${status}`}>
                        {status === "out"
                          ? "Out of stock"
                          : status === "low"
                            ? "Low stock"
                            : status === "healthy"
                              ? "Healthy"
                              : "No reorder point"}
                      </span>
                    </td>
                    <td>
                      {latestMovement ? (
                        <div className="inventory-last-movement">
                          <strong>{getMovementLabel(latestMovement)}</strong>
                          <span>{new Date(latestMovement.createdAt).toLocaleString("en-ZA", {
                            day: "2-digit",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}</span>
                        </div>
                      ) : <span className="inventory-no-movement">No activity</span>}
                    </td>
                    <td>
                      <button
                        className="inventory-row-action"
                        type="button"
                        onClick={() => openMovement(product.id)}
                        aria-label={`Record stock movement for ${product.name}`}
                      >
                        <Icon name="plus" size={14} />
                        Update
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visibleProducts.length === 0 && (
            <div className="products-empty-state">
              <strong>No matching stock items</strong>
              <p>Change your search or filters to see inventory.</p>
            </div>
          )}
        </div>
        <div className="products-table-footer">
          <strong>{visibleProducts.length} of {products.length} products</strong>
          <span>Stock levels are recorded in each product&apos;s stock unit.</span>
        </div>
      </section>

      <section className="inventory-activity" aria-labelledby="inventory-activity-title">
        <div className="inventory-section-heading">
          <div>
            <h2 id="inventory-activity-title">Recent stock activity</h2>
            <p>A traceable preview of receipts, returns, counts, and waste.</p>
          </div>
        </div>
        {movements.length > 0 ? (
          <div className="inventory-activity-list">
            {movements.slice(0, 6).map((movement) => {
              const product = products.find((item) => item.id === movement.productId);
              return (
                <article className="inventory-activity-item" key={movement.id}>
                  <div className="inventory-activity-image" aria-hidden="true">
                    {product?.image
                      ? <img src={product.image} alt="" loading="lazy" decoding="async" />
                      : <span>{product?.symbol ?? movement.productName.charAt(0)}</span>}
                  </div>
                  <span className={`inventory-activity-icon inventory-activity-icon--${movement.kind}`}>
                    <Icon name={movement.kind === "receipt" || movement.kind === "return" ? "plus" : movement.kind === "count" ? "inventory" : "minus"} size={17} />
                  </span>
                  <div className="inventory-activity-copy">
                    <strong>{movement.productName}</strong>
                    <span>{getMovementLabel(movement)} · {movement.reason}</span>
                  </div>
                  <time dateTime={movement.createdAt}>{new Date(movement.createdAt).toLocaleString("en-ZA", {
                    day: "2-digit",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}</time>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="inventory-activity-empty">
            <span className="inventory-activity-icon"><Icon name="inventory" size={18} /></span>
            <div>
              <strong>No stock movements recorded</strong>
              <p>Receiving deliveries, counting stock, or recording waste will appear here.</p>
            </div>
          </div>
        )}
      </section>

      {movementDialogOpen && (
        <div className="inventory-dialog-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) setMovementDialogOpen(false);
        }}>
          <section className="inventory-dialog" role="dialog" aria-modal="true" aria-labelledby="inventory-dialog-title">
            <div className="product-editor__header">
              <div>
                <div className="section-eyebrow">INVENTORY MOVEMENT</div>
                <h2 id="inventory-dialog-title">Update stock</h2>
                <p>Record a delivery, physical count, or waste entry.</p>
              </div>
              <button
                className="product-editor__close"
                type="button"
                aria-label="Close stock movement"
                onClick={() => setMovementDialogOpen(false)}
              >
                <Icon name="close" size={18} />
              </button>
            </div>

            <div className="inventory-movement-tabs" role="group" aria-label="Movement type">
              {([
                ["receipt", "Receive stock"],
                ["count", "Stock count"],
                ["waste", "Record waste"],
              ] as const).map(([kind, label]) => (
                <button
                  type="button"
                  className={movementKind === kind ? "inventory-movement-tab inventory-movement-tab--active" : "inventory-movement-tab"}
                  aria-pressed={movementKind === kind}
                  key={kind}
                  onClick={() => {
                    setMovementKind(kind);
                    setQuantity("");
                    setFormError("");
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <form onSubmit={saveMovement}>
              <div className="product-editor__fields inventory-dialog__fields">
                <label className="product-form-field product-form-field--wide">
                  <span>Product <b>*</b></span>
                  <select
                    ref={productSelect}
                    value={selectedProductId}
                    onChange={(event) => {
                      setSelectedProductId(event.target.value);
                      setQuantity("");
                      setFormError("");
                    }}
                    required
                  >
                    <option value="">Choose a product</option>
                    {products.map((product) => (
                      <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>
                    ))}
                  </select>
                </label>
                <label className="product-form-field">
                  <span>
                    {movementKind === "receipt"
                      ? "Quantity received"
                      : movementKind === "count"
                        ? "Counted quantity"
                        : "Quantity wasted"} <b>*</b>
                  </span>
                  <input
                    ref={quantityInput}
                    type="number"
                    min="0"
                    step="any"
                    value={quantity}
                    onChange={(event) => {
                      setQuantity(event.target.value);
                      setFormError("");
                    }}
                    disabled={!selectedProduct}
                    placeholder={selectedProduct ? `In ${selectedProduct.stockUnit}` : "Choose a product first"}
                    required
                  />
                </label>
                <label className="product-form-field">
                  <span>Reason or reference <b>*</b></span>
                  <input
                    type="text"
                    value={reason}
                    onChange={(event) => {
                      setReason(event.target.value);
                      setFormError("");
                    }}
                    placeholder={movementKind === "receipt" ? "Supplier / delivery reference" : movementKind === "count" ? "Cycle count / recount" : "Spoiled / damaged / expired"}
                    maxLength={100}
                    required
                  />
                </label>
              </div>

              {selectedProduct && (
                <div className="inventory-stock-preview" aria-live="polite">
                  <span>On hand: <strong>{formatQuantity(selectedProduct.stock)} {selectedProduct.stockUnit}</strong></span>
                  {projectedStock !== undefined && (
                    <span>After update: <strong>{formatQuantity(projectedStock)} {selectedProduct.stockUnit}</strong></span>
                  )}
                </div>
              )}
              <p className="product-form-guidance inventory-dialog__guidance">
                This preview keeps a local activity history. Production stock movements need an authorized, auditable API.
              </p>
              {formError && <p className="product-form-error" role="alert">{formError}</p>}
              <div className="product-editor__actions">
                <button className="product-secondary-action" type="button" onClick={() => setMovementDialogOpen(false)}>
                  Cancel
                </button>
                <button className="product-primary-action" type="submit">
                  Record movement
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
