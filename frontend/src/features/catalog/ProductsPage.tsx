import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Icon } from "../../components/Icon";
import type { Product, ProductCategory } from "../pos/products";
import { formatMoney } from "../../utils/money";

type ProductsPageProps = {
  products: Product[];
  onSaveProduct: (product: Product) => void;
  onToggleProduct: (productId: string) => void;
};

type ProductDraft = {
  name: string;
  sku: string;
  barcode: string;
  category: ProductCategory;
  price: string;
  cost: string;
  taxCategory: string;
  sellingUnit: string;
  stockUnit: string;
  conversionFactor: string;
  quantityStep: string;
  reorderLevel: string;
};

type StatusFilter = "all" | "active" | "inactive";

const categories: ProductCategory[] = ["Vegetables", "Fruit", "Pantry"];

function createDraft(product?: Product): ProductDraft {
  return {
    name: product?.name ?? "",
    sku: product?.sku ?? "",
    barcode: product?.barcode ?? "",
    category: product?.category ?? "Vegetables",
    price: product ? (product.priceCents / 100).toFixed(2) : "",
    cost: product?.costCents === undefined ? "" : (product.costCents / 100).toFixed(2),
    taxCategory: product?.taxCategory ?? "Not configured",
    sellingUnit: product?.unit ?? "",
    stockUnit: product?.stockUnit ?? "",
    conversionFactor: String(product?.conversionFactor ?? 1),
    quantityStep: String(product?.step ?? 1),
    reorderLevel: product?.reorderLevel === undefined ? "" : String(product.reorderLevel),
  };
}

export function ProductsPage({
  products,
  onSaveProduct,
  onToggleProduct,
}: ProductsPageProps) {
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<"all" | ProductCategory>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [draft, setDraft] = useState<ProductDraft>(() => createDraft());
  const [formError, setFormError] = useState("");
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!editorOpen) return;

    nameInput.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setEditorOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [editorOpen]);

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
        const isActive = product.active !== false;
        const matchesStatus =
          statusFilter === "all" ||
          (statusFilter === "active" && isActive) ||
          (statusFilter === "inactive" && !isActive);
        return matchesQuery && matchesCategory && matchesStatus;
      })
      .sort((first, second) => first.name.localeCompare(second.name));
  }, [categoryFilter, products, query, statusFilter]);

  const activeCount = products.filter((product) => product.active !== false).length;
  const lowStockCount = products.filter(
    (product) =>
      product.active !== false &&
      product.reorderLevel !== undefined &&
      product.stock <= product.reorderLevel,
  ).length;
  const inactiveCount = products.length - activeCount;

  function openCreateForm() {
    setEditingProduct(null);
    setDraft(createDraft());
    setFormError("");
    setEditorOpen(true);
  }

  function openEditForm(product: Product) {
    setEditingProduct(product);
    setDraft(createDraft(product));
    setFormError("");
    setEditorOpen(true);
  }

  function updateDraft<Key extends keyof ProductDraft>(key: Key, value: ProductDraft[Key]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function saveProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = draft.name.trim();
    const sku = draft.sku.trim();
    const barcode = draft.barcode.trim();
    const sellingUnit = draft.sellingUnit.trim();
    const stockUnit = draft.stockUnit.trim();
    const price = Number(draft.price);
    const cost = draft.cost.trim() ? Number(draft.cost) : undefined;
    const conversionFactor = Number(draft.conversionFactor);
    const quantityStep = Number(draft.quantityStep);
    const reorderLevel = draft.reorderLevel.trim() ? Number(draft.reorderLevel) : undefined;

    if (!name || !sku || !sellingUnit || !stockUnit) {
      setFormError("Complete the product name, SKU, selling unit, and stock unit.");
      return;
    }
    if (!Number.isFinite(price) || price <= 0) {
      setFormError("Enter a valid selling price greater than zero.");
      return;
    }
    if (cost !== undefined && (!Number.isFinite(cost) || cost < 0)) {
      setFormError("Enter a valid non-negative cost, or leave cost blank.");
      return;
    }
    if (!Number.isFinite(conversionFactor) || conversionFactor <= 0) {
      setFormError("The stock-to-selling unit conversion must be greater than zero.");
      return;
    }
    if (!Number.isFinite(quantityStep) || quantityStep <= 0) {
      setFormError("Enter a valid quantity step greater than zero.");
      return;
    }
    if (reorderLevel !== undefined && (!Number.isFinite(reorderLevel) || reorderLevel < 0)) {
      setFormError("Reorder level must be zero or greater, or left blank.");
      return;
    }

    const duplicateSku = products.some(
      (product) =>
        product.id !== editingProduct?.id && product.sku.trim().toLowerCase() === sku.toLowerCase(),
    );
    const duplicateBarcode =
      barcode.length > 0 &&
      products.some(
        (product) =>
          product.id !== editingProduct?.id &&
          product.barcode.trim().toLowerCase() === barcode.toLowerCase(),
      );
    if (duplicateSku || duplicateBarcode) {
      setFormError(duplicateSku ? "That SKU is already in use." : "That barcode is already in use.");
      return;
    }

    const product: Product = {
      id: editingProduct?.id ?? crypto.randomUUID(),
      name,
      sku,
      barcode,
      category: draft.category,
      priceCents: Math.round(price * 100),
      costCents: cost === undefined ? undefined : Math.round(cost * 100),
      taxCategory: draft.taxCategory.trim() || "Not configured",
      unit: sellingUnit,
      stock: editingProduct?.stock ?? 0,
      stockUnit,
      conversionFactor,
      reorderLevel,
      step: quantityStep,
      image: editingProduct?.image,
      art: editingProduct?.art ?? "leafy",
      symbol: editingProduct?.symbol ?? name.charAt(0).toUpperCase(),
      active: editingProduct?.active !== false,
    };

    onSaveProduct(product);
    setEditorOpen(false);
  }

  return (
    <div className="products-page">
      <div className="page-heading products-page__heading">
        <div>
          <div className="section-eyebrow">CATALOG MANAGEMENT</div>
          <h1>Products</h1>
          <p>Manage product details, pricing, units, and availability for this store.</p>
        </div>
        <button className="product-primary-action" type="button" onClick={openCreateForm}>
          <Icon name="plus" size={18} />
          Add product
        </button>
      </div>

      <div className="products-preview-note" role="status">
        <Icon name="info" size={17} />
        <span>Changes are temporary in this preview and reset when the page is refreshed.</span>
      </div>

      <section className="product-metrics" aria-label="Product catalog summary">
        <article className="product-metric">
          <span>Total products</span>
          <strong>{products.length}</strong>
          <small>In this catalog</small>
        </article>
        <article className="product-metric">
          <span>Active</span>
          <strong>{activeCount}</strong>
          <small>Available for sale</small>
        </article>
        <article className="product-metric product-metric--attention">
          <span>Below reorder level</span>
          <strong>{lowStockCount}</strong>
          <small>Review stock availability</small>
        </article>
        <article className="product-metric">
          <span>Inactive</span>
          <strong>{inactiveCount}</strong>
          <small>Not available for sale</small>
        </article>
      </section>

      <section className="products-table-card" aria-label="Product catalog">
        <div className="products-toolbar">
          <label className="products-search">
            <Icon name="search" size={18} />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search name, SKU, or barcode"
              aria-label="Search products by name, SKU, or barcode"
            />
          </label>
          <label className="products-filter">
            <span>Category</span>
            <select
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value as "all" | ProductCategory)}
            >
              <option value="all">All categories</option>
              {categories.map((category) => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="products-filter">
            <span>Status</span>
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as StatusFilter)}>
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>

        <div className="products-table-scroll">
          <table className="products-table">
            <thead>
              <tr>
                <th scope="col">Product</th>
                <th scope="col">SKU / barcode</th>
                <th scope="col">Category</th>
                <th scope="col">Price / cost</th>
                <th scope="col">Tax category</th>
                <th scope="col">Stock on hand</th>
                <th scope="col">Status</th>
                <th scope="col"><span className="visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              {visibleProducts.map((product) => {
                const isActive = product.active !== false;
                const isLowStock =
                  product.reorderLevel !== undefined && product.stock <= product.reorderLevel;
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
                    <td>
                      <div className="product-table-codes">
                        <strong>{product.sku}</strong>
                        <span>{product.barcode || "No barcode"}</span>
                      </div>
                    </td>
                    <td><span className="product-category-tag">{product.category}</span></td>
                    <td>
                      <div className="product-table-price">
                        <strong>{formatMoney(product.priceCents)}</strong>
                        <span>{product.costCents === undefined ? "Cost not set" : `Cost ${formatMoney(product.costCents)}`}</span>
                      </div>
                    </td>
                    <td><span className="product-tax-category">{product.taxCategory ?? "Not configured"}</span></td>
                    <td>
                      <div className="product-table-stock">
                        <strong>{product.stock} {product.stockUnit}</strong>
                        {product.reorderLevel !== undefined && (
                          <span className={isLowStock ? "product-reorder product-reorder--low" : "product-reorder"}>
                            Reorder at {product.reorderLevel}
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <span className={`product-status${isActive ? " product-status--active" : " product-status--inactive"}`}>
                        {isActive ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td>
                      <div className="product-row-actions">
                        <button type="button" onClick={() => openEditForm(product)}>Edit</button>
                        <button
                          type="button"
                          className={isActive ? "product-deactivate" : "product-activate"}
                          onClick={() => onToggleProduct(product.id)}
                        >
                          {isActive ? "Deactivate" : "Activate"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {visibleProducts.length === 0 && (
            <div className="products-empty-state">
              <div className="empty-search__icon"><Icon name="search" size={22} /></div>
              <strong>No products match these filters</strong>
              <p>Try a different search or category, or add a new product.</p>
            </div>
          )}
        </div>
        <div className="products-table-footer">
          Showing <strong>{visibleProducts.length}</strong> of <strong>{products.length}</strong> products
          <span>Stock quantities are read-only here; use Inventory to record stock movements.</span>
        </div>
      </section>

      {editorOpen && (
        <div
          className="product-editor-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditorOpen(false);
          }}
        >
          <section
            className="product-editor"
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-editor-title"
          >
            <div className="product-editor__header">
              <div>
                <div className="section-eyebrow">{editingProduct ? "PRODUCT DETAILS" : "NEW CATALOG ITEM"}</div>
                <h2 id="product-editor-title">{editingProduct ? "Edit product" : "Add product"}</h2>
                <p>Maintain the selling details used at checkout.</p>
              </div>
              <button type="button" className="dialog-close" aria-label="Close product form" onClick={() => setEditorOpen(false)}>
                <Icon name="close" size={19} />
              </button>
            </div>

            <form onSubmit={saveProduct}>
              <div className="product-editor__fields">
                <label className="product-form-field product-form-field--wide">
                  <span>Product name <b>*</b></span>
                  <input ref={nameInput} value={draft.name} onChange={(event) => updateDraft("name", event.target.value)} required />
                </label>
                <label className="product-form-field">
                  <span>SKU <b>*</b></span>
                  <input value={draft.sku} onChange={(event) => updateDraft("sku", event.target.value)} required />
                </label>
                <label className="product-form-field">
                  <span>Barcode</span>
                  <input value={draft.barcode} onChange={(event) => updateDraft("barcode", event.target.value)} />
                </label>
                <label className="product-form-field">
                  <span>Category <b>*</b></span>
                  <select value={draft.category} onChange={(event) => updateDraft("category", event.target.value as ProductCategory)}>
                    {categories.map((category) => <option key={category}>{category}</option>)}
                  </select>
                </label>
                <label className="product-form-field">
                  <span>Selling price (ZAR) <b>*</b></span>
                  <input type="number" min="0.01" step="0.01" value={draft.price} onChange={(event) => updateDraft("price", event.target.value)} required />
                </label>
                <label className="product-form-field">
                  <span>Cost price (optional)</span>
                  <input type="number" min="0" step="0.01" value={draft.cost} onChange={(event) => updateDraft("cost", event.target.value)} />
                </label>
                <label className="product-form-field">
                  <span>Tax category</span>
                  <input value={draft.taxCategory} onChange={(event) => updateDraft("taxCategory", event.target.value)} />
                </label>
                <label className="product-form-field">
                  <span>Selling unit <b>*</b></span>
                  <input placeholder="e.g. kg, each, 250 g punnet" value={draft.sellingUnit} onChange={(event) => updateDraft("sellingUnit", event.target.value)} required />
                </label>
                <label className="product-form-field">
                  <span>Stock unit <b>*</b></span>
                  <input placeholder="e.g. kg, each, punnets" value={draft.stockUnit} onChange={(event) => updateDraft("stockUnit", event.target.value)} required />
                </label>
                <label className="product-form-field">
                  <span>Stock units per selling unit <b>*</b></span>
                  <input type="number" min="0.0001" step="any" value={draft.conversionFactor} onChange={(event) => updateDraft("conversionFactor", event.target.value)} required />
                </label>
                <label className="product-form-field">
                  <span>Quantity step <b>*</b></span>
                  <input type="number" min="0.0001" step="any" value={draft.quantityStep} onChange={(event) => updateDraft("quantityStep", event.target.value)} required />
                </label>
                <label className="product-form-field">
                  <span>Reorder level (optional)</span>
                  <input type="number" min="0" step="any" value={draft.reorderLevel} onChange={(event) => updateDraft("reorderLevel", event.target.value)} />
                </label>
              </div>

              <p className="product-form-guidance">
                Stock on hand is not edited here. Record deliveries, counts, and adjustments through Inventory for an auditable stock history.
              </p>
              {formError && <p className="product-form-error" role="alert">{formError}</p>}
              <div className="product-editor__actions">
                <button type="button" className="product-secondary-action" onClick={() => setEditorOpen(false)}>Cancel</button>
                <button type="submit" className="product-primary-action">{editingProduct ? "Save changes" : "Add product"}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
