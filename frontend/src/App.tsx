import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrandLogo } from "./components/BrandLogo";
import { CheckoutPreviewDialog } from "./components/CheckoutPreviewDialog";
import { Icon } from "./components/Icon";
import { OrderPanel, type OrderLine } from "./components/OrderPanel";
import { ProductCard } from "./components/ProductCard";
import { products, type Product } from "./features/pos/products";
import { ProductsPage } from "./features/catalog/ProductsPage";
import {
  InventoryWorkspace,
  type InventorySection,
} from "./features/inventory/InventoryWorkspace";
import type { InventoryMovement, InventoryMovementInput } from "./features/inventory/InventoryPage";
import { SalesPage } from "./features/sales/SalesPage";
import { OverviewPage } from "./features/overview/OverviewPage";
import { ReportsPage } from "./features/reports/ReportsPage";
import { SettingsPage } from "./features/settings/SettingsPage";
import { OperatorPage } from "./features/operator/OperatorPage";
import { ReturnsPage } from "./features/returns/ReturnsPage";
import { getReturnableSaleLines, getReturnLineValueCents } from "./features/returns/returnUtils";
import type { ReturnLineInput, ReturnOutcome, ReturnRecord } from "./features/returns/types";
import type {
  CheckoutSubmission,
  MerchantReceiptProfile,
  SaleRecord,
} from "./features/sales/types";
import type {
  PurchaseOrder,
  PurchaseOrderLineInput,
  PurchaseOrderReceipt,
} from "./features/inventory/purchaseOrderTypes";
import { formatMoney } from "./utils/money";
import { LoginPage } from "./features/auth/LoginPage";
import { LiveRetailWorkspace } from "./features/retail/LiveRetailWorkspace";
import { clearAccessToken, type LoginResponse } from "./services/retailApi";

const categories = ["All items", "Vegetables", "Fruit", "Pantry"] as const;
const initialReceiptMerchant: MerchantReceiptProfile = {
  businessName: "UBUNTU JWA BATHO",
  registerName: "Register 01",
  returnGuidance: "For faulty, damaged, or incorrect items, bring this receipt and the product to the store. We will review the issue and assist in line with applicable law and the retailer's returns policy.",
};
function getStockQuantity(product: Product, sellingQuantity: number) {
  const stockQuantity = sellingQuantity * (product.conversionFactor ?? 1);
  return Math.round((stockQuantity + Number.EPSILON) * 1000) / 1000;
}

export default function App() {
  const [session, setSession] = useState<LoginResponse | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [activeWorkspace, setActiveWorkspace] = useState<"overview" | "pos" | "products" | "inventory" | "sales" | "returns" | "reports" | "settings" | "operator">("overview");
  const [receiptMerchant, setReceiptMerchant] = useState<MerchantReceiptProfile>(initialReceiptMerchant);
  const [catalogProducts, setCatalogProducts] = useState<Product[]>(products);
  const [inventoryMovements, setInventoryMovements] = useState<InventoryMovement[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [inventorySection, setInventorySection] = useState<InventorySection>("stock");
  const [sales, setSales] = useState<SaleRecord[]>([]);
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<(typeof categories)[number]>("All items");
  const [order, setOrder] = useState<OrderLine[]>([]);
  const [scanMessage, setScanMessage] = useState("");
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const closeCheckout = useCallback(() => setCheckoutOpen(false), []);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.key === "F2") {
        event.preventDefault();
        searchInput.current?.focus();
      }
    };

    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return catalogProducts
      .filter((product) => {
        const matchesCategory = category === "All items" || product.category === category;
        const matchesQuery =
          normalizedQuery.length === 0 ||
          product.name.toLowerCase().includes(normalizedQuery) ||
          product.sku.toLowerCase().includes(normalizedQuery) ||
          product.barcode.toLowerCase().includes(normalizedQuery);
        return product.active !== false && matchesCategory && matchesQuery;
      })
      .sort((first, second) => first.name.localeCompare(second.name));
  }, [catalogProducts, category, query]);

  const subtotalCents = order.reduce(
    (sum, line) => sum + Math.round(line.product.priceCents * line.quantity),
    0,
  );

  function navigateToWorkspace(workspace: "overview" | "pos" | "products" | "inventory" | "sales" | "returns" | "reports" | "settings" | "operator") {
    setActiveWorkspace(workspace);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function openPurchaseOrders() {
    setInventorySection("orders");
    navigateToWorkspace("inventory");
  }

  function openMobileSale() {
    if (order.length > 0) {
      setActiveWorkspace("pos");
      setCheckoutOpen(true);
      return;
    }

    if (activeWorkspace !== "pos") {
      navigateToWorkspace("pos");
      return;
    }

    searchInput.current?.focus();
  }

  function addProduct(product: Product) {
    const currentQuantity = order.find((line) => line.product.id === product.id)?.quantity ?? 0;
    const nextQuantity = currentQuantity + product.step;
    if (getStockQuantity(product, nextQuantity) > product.stock) {
      setScanMessage(
        `Insufficient sample stock for ${product.name}. Available: ${product.stock} ${product.stockUnit}.`,
      );
      return false;
    }

    setOrder((current) => {
      const existing = current.find((line) => line.product.id === product.id);
      if (existing) {
        return current.map((line) =>
          line.product.id === product.id
            ? { ...line, quantity: line.quantity + product.step }
            : line,
        );
      }
      return [...current, { product, quantity: product.step }];
    });
    setScanMessage("");
    return true;
  }

  function createPurchaseOrder(supplierName: string, lines: PurchaseOrderLineInput[]) {
    const trimmedSupplier = supplierName.trim();
    if (!trimmedSupplier) return "Enter the supplier name.";
    if (lines.length === 0) return "Add at least one product to the purchase order.";

    const seenProductIds = new Set<string>();
    const orderLines: PurchaseOrder["lines"] = [];
    for (const line of lines) {
      const product = catalogProducts.find((item) => item.id === line.productId);
      if (!product || product.active === false) return "One of the selected products is no longer available.";
      if (seenProductIds.has(line.productId)) return "Each product can appear only once on an order.";
      if (!Number.isFinite(line.quantity) || line.quantity <= 0) return `Enter a valid order quantity for ${product.name}.`;
      if (line.unitCostCents !== undefined && (!Number.isFinite(line.unitCostCents) || line.unitCostCents < 0)) {
        return `Enter a valid unit cost for ${product.name}, or leave it blank.`;
      }
      const quantity = Math.round((line.quantity + Number.EPSILON) * 1000) / 1000;
      if (quantity <= 0) return `Enter an order quantity of at least 0.001 for ${product.name}.`;

      seenProductIds.add(line.productId);
      orderLines.push({
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        stockUnit: product.stockUnit,
        orderedQuantity: quantity,
        receivedQuantity: 0,
        unitCostCents: line.unitCostCents,
      });
    }

    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    setPurchaseOrders((current) => [{
      id,
      orderNumber: `PO-${createdAt.slice(0, 10).replace(/-/g, "")}-${id.slice(0, 6).toUpperCase()}`,
      supplierName: trimmedSupplier,
      createdAt,
      lines: orderLines,
    }, ...current]);
    return undefined;
  }

  function receivePurchaseOrder(receipt: PurchaseOrderReceipt) {
    const order = purchaseOrders.find((item) => item.id === receipt.orderId);
    if (!order) return "This purchase order could not be found.";
    const supplierReference = receipt.supplierReference.trim();
    if (!supplierReference) return "Enter the supplier delivery note or reference.";
    if (receipt.lines.length === 0) return "Enter a quantity received for at least one product.";

    const orderLines = new Map(order.lines.map((line) => [line.productId, line]));
    const receivedByProduct = new Map<string, number>();
    const seenProductIds = new Set<string>();
    const stockUpdates: { product: Product; quantity: number; newStock: number }[] = [];
    for (const line of receipt.lines) {
      const orderLine = orderLines.get(line.productId);
      const product = catalogProducts.find((item) => item.id === line.productId);
      const quantity = Math.round((line.quantity + Number.EPSILON) * 1000) / 1000;
      if (!orderLine || !product) return "A product on this receipt is no longer available.";
      if (seenProductIds.has(line.productId)) return `Received quantity for ${orderLine.productName} was submitted more than once.`;
      if (!Number.isFinite(quantity) || quantity <= 0) return `Enter a valid received quantity for ${orderLine.productName}.`;
      const outstanding = orderLine.orderedQuantity - orderLine.receivedQuantity;
      if (quantity > outstanding + Number.EPSILON) {
        return `Received quantity for ${orderLine.productName} exceeds the ${outstanding} ${orderLine.stockUnit} outstanding.`;
      }

      seenProductIds.add(line.productId);
      const newStock = Math.round((product.stock + quantity + Number.EPSILON) * 1000) / 1000;
      if (!Number.isFinite(newStock)) return `The stock quantity for ${product.name} is invalid.`;
      receivedByProduct.set(line.productId, quantity);
      stockUpdates.push({ product, quantity, newStock });
    }

    const movements: InventoryMovement[] = stockUpdates.map((update) => ({
      id: crypto.randomUUID(),
      productId: update.product.id,
      productName: update.product.name,
      sku: update.product.sku,
      stockUnit: update.product.stockUnit,
      kind: "receipt",
      quantity: update.quantity,
      reason: `${order.orderNumber} · ${supplierReference}`,
      previousStock: update.product.stock,
      newStock: update.newStock,
      createdAt: new Date().toISOString(),
    }));
    const stockByProduct = new Map(stockUpdates.map((update) => [update.product.id, update.newStock]));

    setCatalogProducts((current) => current.map((product) => {
      const newStock = stockByProduct.get(product.id);
      return newStock === undefined ? product : { ...product, stock: newStock };
    }));
    setInventoryMovements((current) => [...movements, ...current]);
    setPurchaseOrders((current) => current.map((currentOrder) => currentOrder.id !== order.id
      ? currentOrder
      : {
          ...currentOrder,
          lines: currentOrder.lines.map((line) => ({
            ...line,
            receivedQuantity: line.receivedQuantity + (receivedByProduct.get(line.productId) ?? 0),
          })),
        }));
    return undefined;
  }

  function changeQuantity(productId: string, quantity: number) {
    const line = order.find((item) => item.product.id === productId);
    const currentProduct = catalogProducts.find((product) => product.id === productId) ?? line?.product;
    if (currentProduct && getStockQuantity(currentProduct, quantity) > currentProduct.stock) {
      setScanMessage(
        `Insufficient sample stock for ${currentProduct.name}. Available: ${currentProduct.stock} ${currentProduct.stockUnit}.`,
      );
      return;
    }

    setOrder((current) => {
      if (quantity <= 0) return current.filter((line) => line.product.id !== productId);
      return current.map((line) =>
        line.product.id === productId ? { ...line, quantity } : line,
      );
    });
    setScanMessage("");
  }

  function recordInventoryMovement(productId: string, input: InventoryMovementInput) {
    const product = catalogProducts.find((item) => item.id === productId);
    if (!product) return false;

    const nextStock = input.kind === "receipt"
      ? product.stock + input.quantity
      : input.kind === "count"
        ? input.quantity
        : product.stock - input.quantity;
    const roundedStock = Math.round((nextStock + Number.EPSILON) * 1000) / 1000;
    if (!Number.isFinite(roundedStock) || roundedStock < 0) return false;

    const movement: InventoryMovement = {
      ...input,
      id: crypto.randomUUID(),
      productId,
      productName: product.name,
      sku: product.sku,
      stockUnit: product.stockUnit,
      previousStock: product.stock,
      newStock: roundedStock,
      createdAt: new Date().toISOString(),
    };

    setCatalogProducts((current) =>
      current.map((item) => item.id === productId ? { ...item, stock: roundedStock } : item),
    );
    setInventoryMovements((current) => [movement, ...current]);
    return true;
  }

  function completeSale(checkout: CheckoutSubmission) {
    if (order.length === 0) {
      return { success: false as const, error: "Add at least one product before completing a sale." };
    }

    const saleSubtotalCents = order.reduce(
      (sum, line) => sum + Math.round(line.product.priceCents * line.quantity),
      0,
    );
    if (
      checkout.discountCents < 0 ||
      checkout.discountCents >= saleSubtotalCents
    ) {
      return { success: false as const, error: "The discount must be less than the sale subtotal." };
    }
    const totalCents = saleSubtotalCents - checkout.discountCents;
    const appliedCents = checkout.tenders.reduce((sum, tender) => sum + tender.amountCents, 0);
    if (checkout.tenders.length === 0 || appliedCents !== totalCents) {
      return { success: false as const, error: "Tender amounts must exactly match the sale total." };
    }
    if (checkout.tenders.some((tender) =>
      tender.amountCents <= 0 ||
      (tender.method === "cash" && (tender.cashReceivedCents ?? -1) < tender.amountCents),
    )) {
      return { success: false as const, error: "Check each tender amount and cash received." };
    }

    const stockUpdates: { product: Product; quantity: number; newStock: number }[] = [];
    for (const line of order) {
      const currentProduct = catalogProducts.find((product) => product.id === line.product.id);
      if (!currentProduct || currentProduct.active === false) {
        return { success: false as const, error: `${line.product.name} is no longer available for sale.` };
      }
      const stockQuantity = getStockQuantity(currentProduct, line.quantity);
      if (stockQuantity > currentProduct.stock) {
        return { success: false as const, error: `Insufficient stock for ${currentProduct.name}. Available: ${currentProduct.stock} ${currentProduct.stockUnit}.` };
      }
      stockUpdates.push({
        product: currentProduct,
        quantity: stockQuantity,
        newStock: Math.round((currentProduct.stock - stockQuantity + Number.EPSILON) * 1000) / 1000,
      });
    }

    const saleId = crypto.randomUUID();
    const completedAt = new Date().toISOString();
    const receiptNumber = `RCPT-${completedAt.slice(0, 10).replace(/-/g, "")}-${saleId.slice(0, 6).toUpperCase()}`;
    const changeCents = checkout.tenders.reduce(
      (sum, tender) => sum + (tender.method === "cash"
        ? Math.max(0, (tender.cashReceivedCents ?? tender.amountCents) - tender.amountCents)
        : 0),
      0,
    );
    const sale: SaleRecord = {
      id: saleId,
      receiptNumber,
      merchant: { ...receiptMerchant },
      items: order.map(({ product, quantity }) => ({
        productId: product.id,
        name: product.name,
        sku: product.sku,
        quantity,
        unit: product.unit,
        stockQuantity: getStockQuantity(product, quantity),
        stockUnit: product.stockUnit,
        unitPriceCents: product.priceCents,
        lineTotalCents: Math.round(product.priceCents * quantity),
      })),
      subtotalCents: saleSubtotalCents,
      discountCents: checkout.discountCents,
      taxCents: 0,
      totalCents,
      tenders: checkout.tenders,
      changeCents,
      customerReference: checkout.customerReference,
      completedAt,
    };
    const saleMovements: InventoryMovement[] = stockUpdates.map((update) => ({
        id: crypto.randomUUID(),
        productId: update.product.id,
        productName: update.product.name,
        sku: update.product.sku,
        stockUnit: update.product.stockUnit,
        kind: "sale",
        quantity: update.quantity,
        reason: receiptNumber,
        previousStock: update.product.stock,
        newStock: update.newStock,
        createdAt: sale.completedAt,
      }));

    setCatalogProducts((current) =>
      current.map((product) => {
        const update = stockUpdates.find((item) => item.product.id === product.id);
        return update ? { ...product, stock: update.newStock } : product;
      }),
    );
    setInventoryMovements((current) => [...saleMovements, ...current]);
    setSales((current) => [sale, ...current]);
    setOrder([]);
    return { success: true as const, sale };
  }

  function createReturn(input: {
    saleId: string;
    reason: string;
    notes: string;
    outcome: ReturnOutcome;
    lines: ReturnLineInput[];
  }) {
    const sale = sales.find((item) => item.id === input.saleId);
    if (!sale) return "The original sale could not be found.";
    if (!input.reason.trim()) return "Choose a reason for the return.";
    if (input.lines.length === 0) return "Select at least one item to return.";

    const balances = getReturnableSaleLines(sale, returns);
    const seenLines = new Set<number>();
    const returnId = crypto.randomUUID();
    const createdAt = new Date().toISOString();
    const returnNumber = `RET-${createdAt.slice(0, 10).replace(/-/g, "")}-${returnId.slice(0, 6).toUpperCase()}`;
    const returnLines: ReturnRecord["lines"] = [];
    const stockUpdates = new Map<string, { product: Product; quantity: number }>();

    for (const line of input.lines) {
      const saleItem = sale.items[line.saleLineIndex];
      const balance = balances[line.saleLineIndex];
      if (!saleItem || !balance || seenLines.has(line.saleLineIndex)) {
        return "A selected sale item is invalid or was included more than once.";
      }
      if (!Number.isFinite(line.quantity) || line.quantity <= 0 || line.quantity > balance.remainingQuantity) {
        return `Return quantity for ${saleItem.name} exceeds the quantity still available to return.`;
      }
      seenLines.add(line.saleLineIndex);
      const valueCents = getReturnLineValueCents(balance, line.quantity);
      const product = catalogProducts.find((item) => item.id === saleItem.productId);
      if (!product) return `The product for ${saleItem.name} is no longer in the catalogue.`;
      if (line.disposition === "restock" && product.stockUnit !== saleItem.stockUnit) {
        return `Cannot restock ${saleItem.name}: its current stock unit differs from the original sale. Review the product's unit before processing this return.`;
      }
      const stockQuantity = saleItem.quantity > 0
        ? saleItem.stockQuantity * line.quantity / saleItem.quantity
        : 0;
      if (!Number.isFinite(stockQuantity) || stockQuantity <= 0) {
        return `The stock conversion for ${saleItem.name} is invalid.`;
      }
      returnLines.push({
        ...line,
        productId: saleItem.productId,
        productName: saleItem.name,
        sku: saleItem.sku,
        unit: saleItem.unit,
        stockQuantity: Math.round((stockQuantity + Number.EPSILON) * 1000) / 1000,
        stockUnit: saleItem.stockUnit,
        valueCents,
      });

      if (line.disposition === "restock") {
        const current = stockUpdates.get(product.id);
        stockUpdates.set(product.id, {
          product,
          quantity: Math.round(((current?.quantity ?? 0) + stockQuantity + Number.EPSILON) * 1000) / 1000,
        });
      }
    }

    const movementStockByProduct = new Map<string, number>();
    const movements: InventoryMovement[] = returnLines.map((line) => {
      const product = catalogProducts.find((item) => item.id === line.productId);
      if (!product) throw new Error(`The product for ${line.productName} disappeared while recording the return.`);
      const previousStock = movementStockByProduct.get(product.id) ?? product.stock;
      const newStock = line.disposition === "restock"
        ? Math.round((previousStock + line.stockQuantity + Number.EPSILON) * 1000) / 1000
        : previousStock;
      movementStockByProduct.set(product.id, newStock);
      const movementKind = line.disposition === "restock"
        ? "return"
        : line.disposition === "quarantine"
          ? "quarantine"
          : line.disposition === "supplier"
            ? "supplier-return"
            : "writeoff";
      return {
        id: crypto.randomUUID(),
        productId: product.id,
        productName: product.name,
        sku: product.sku,
        stockUnit: line.stockUnit,
        kind: movementKind,
        quantity: line.stockQuantity,
        reason: `${returnNumber} · ${sale.receiptNumber}`,
        previousStock,
        newStock,
        createdAt,
      };
    });
    const recordedReturn: ReturnRecord = {
      id: returnId,
      returnNumber,
      originalSaleId: sale.id,
      originalReceiptNumber: sale.receiptNumber,
      createdAt,
      cashierName: receiptMerchant.cashierName?.trim() || "Unassigned cashier",
      processorRegisterName: receiptMerchant.registerName,
      reason: input.reason.trim(),
      notes: input.notes.trim(),
      outcome: input.outcome,
      valueCents: returnLines.reduce((sum, line) => sum + line.valueCents, 0),
      lines: returnLines,
    };

    if (stockUpdates.size > 0) {
      setCatalogProducts((current) => current.map((product) => {
        const update = stockUpdates.get(product.id);
        return update ? { ...product, stock: update.product.stock + update.quantity } : product;
      }));
    }
    setInventoryMovements((current) => [...movements, ...current]);
    setReturns((current) => [recordedReturn, ...current]);
    return undefined;
  }

  function addScannedProduct() {
    const term = query.trim().toLowerCase();
    if (!term) {
      searchInput.current?.focus();
      return;
    }

    const exactMatch = catalogProducts.find(
      (product) => product.sku.toLowerCase() === term || product.barcode.toLowerCase() === term,
    );
    if (exactMatch && exactMatch.active !== false) {
      if (addProduct(exactMatch)) {
        setQuery("");
        setCategory("All items");
      }
      return;
    }

    setScanMessage("No exact active barcode or SKU match. Select an active product from the search results.");
  }

  function saveCatalogProduct(product: Product) {
    setCatalogProducts((current) => {
      const exists = current.some((item) => item.id === product.id);
      return exists
        ? current.map((item) => (item.id === product.id ? product : item))
        : [...current, product];
    });
  }

  function toggleCatalogProduct(productId: string) {
    setCatalogProducts((current) =>
      current.map((product) =>
        product.id === productId
          ? { ...product, active: product.active === false }
          : product,
      ),
    );
  }

  if (session) {
    return <LiveRetailWorkspace
      session={session}
      onSignOut={() => {
        clearAccessToken();
        setSession(null);
        setPreviewMode(false);
      }}
    />;
  }

  if (!previewMode) {
    return <LoginPage onAuthenticated={setSession} onOpenPreview={() => setPreviewMode(true)} />;
  }

  return (
    <div className="app-shell app-shell--preview">
      <div className="preview-banner">
        <span>Demo preview only — records are in-memory and tender is simulated.</span>
        <button type="button" onClick={() => setPreviewMode(false)}>Return to sign in</button>
      </div>
      <aside className="sidebar">
        <div className="sidebar-brand">
          <BrandLogo />
          <span className="platform-label">SMART POS. STRONGER BUSINESS</span>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-mark">{receiptMerchant.businessName.charAt(0)}</div>
          <div className="workspace-copy">
            <span>WORKSPACE</span>
            <strong>{receiptMerchant.businessName}</strong>
          </div>
          <Icon name="chevron" size={17} />
        </div>

        <nav className="main-navigation" aria-label="Main navigation">
          <span className="navigation-label">WORKSPACE</span>
          <button
            className={`navigation-item${activeWorkspace === "overview" ? " navigation-item--active" : ""}`}
            type="button"
            aria-current={activeWorkspace === "overview" ? "page" : undefined}
            onClick={() => navigateToWorkspace("overview")}
          >
            <Icon name="overview" />
            <span>Overview</span>
          </button>
          <button
            className={`navigation-item${activeWorkspace === "pos" ? " navigation-item--active" : ""}`}
            type="button"
            aria-current={activeWorkspace === "pos" ? "page" : undefined}
            onClick={() => navigateToWorkspace("pos")}
          >
            <Icon name="checkout" />
            <span>Point of sale</span>
            <span className="navigation-shortcut">F2</span>
          </button>
          <button
            className={`navigation-item${activeWorkspace === "products" ? " navigation-item--active" : ""}`}
            type="button"
            aria-current={activeWorkspace === "products" ? "page" : undefined}
            onClick={() => navigateToWorkspace("products")}
          >
            <Icon name="products" />
            <span>Products</span>
          </button>
          <button
            className={`navigation-item${activeWorkspace === "inventory" ? " navigation-item--active" : ""}`}
            type="button"
            aria-current={activeWorkspace === "inventory" ? "page" : undefined}
            onClick={() => navigateToWorkspace("inventory")}
          >
            <Icon name="inventory" />
            <span>Inventory</span>
          </button>
          <button
            className={`navigation-item${activeWorkspace === "sales" ? " navigation-item--active" : ""}`}
            type="button"
            aria-current={activeWorkspace === "sales" ? "page" : undefined}
            onClick={() => navigateToWorkspace("sales")}
          >
            <Icon name="sales" />
            <span>Sales</span>
          </button>
          <button
            className={`navigation-item${activeWorkspace === "returns" ? " navigation-item--active" : ""}`}
            type="button"
            aria-current={activeWorkspace === "returns" ? "page" : undefined}
            onClick={() => navigateToWorkspace("returns")}
          >
            <Icon name="returns" />
            <span>Returns &amp; refunds</span>
          </button>
          <button
            className={`navigation-item${activeWorkspace === "reports" ? " navigation-item--active" : ""}`}
            type="button"
            aria-current={activeWorkspace === "reports" ? "page" : undefined}
            onClick={() => navigateToWorkspace("reports")}
          >
            <Icon name="reports" />
            <span>Reports</span>
          </button>
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`navigation-item${activeWorkspace === "settings" ? " navigation-item--active" : ""}`}
            type="button"
            aria-current={activeWorkspace === "settings" ? "page" : undefined}
            onClick={() => navigateToWorkspace("settings")}
          >
            <Icon name="settings" />
            <span>Settings</span>
          </button>
          <div className="help-card">
            <div className="help-card__icon"><Icon name="info" size={18} /></div>
            <strong>Design preview</strong>
            <p>Checkout and stock controls are illustrative; connect the API before using live.</p>
          </div>
          <button
            type="button"
            className="sidebar-user sidebar-user--button"
            aria-label="Open preview cashier profile"
            aria-current={activeWorkspace === "operator" ? "page" : undefined}
            onClick={() => navigateToWorkspace("operator")}
          >
            <div className="avatar">{receiptMerchant.cashierName?.trim().slice(0, 2).toUpperCase() || "—"}</div>
            <div className="sidebar-user__copy">
              <strong>{receiptMerchant.cashierName?.trim() || "Cashier not assigned"}</strong>
              <span>{receiptMerchant.registerName} · preview</span>
            </div>
            <span className="user-menu" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="branch-select" aria-label="Selected branch">
            <span className="branch-icon"><Icon name="store" size={18} /></span>
            <span className="branch-copy">
              <small>LOCATION</small>
              <strong>{receiptMerchant.locationName || "Main store"}</strong>
            </span>
            <Icon name="chevron" size={16} className="muted-icon" />
          </div>
          <div className="topbar-right">
            <span className="preview-pill"><span />Preview mode</span>
            <span className="topbar-divider" />
            <div className="topbar-date"><Icon name="clock" size={16} /> {receiptMerchant.registerName}</div>
          </div>
        </header>

        <main className="page-content">
          {activeWorkspace === "overview" ? (
            <OverviewPage
              products={catalogProducts}
              sales={sales}
              returns={returns}
              movements={inventoryMovements}
              purchaseOrders={purchaseOrders}
              onNavigate={navigateToWorkspace}
              onOpenPurchaseOrders={openPurchaseOrders}
            />
          ) : activeWorkspace === "products" ? (
            <ProductsPage
              products={catalogProducts}
              onSaveProduct={saveCatalogProduct}
              onToggleProduct={toggleCatalogProduct}
            />
          ) : activeWorkspace === "inventory" ? (
            <InventoryWorkspace
              activeSection={inventorySection}
              onSectionChange={setInventorySection}
              products={catalogProducts}
              movements={inventoryMovements}
              orders={purchaseOrders}
              onRecordMovement={recordInventoryMovement}
              onCreateOrder={createPurchaseOrder}
              onReceiveOrder={receivePurchaseOrder}
            />
          ) : activeWorkspace === "sales" ? (
            <SalesPage
              sales={sales}
              onStartSale={() => navigateToWorkspace("pos")}
            />
          ) : activeWorkspace === "returns" ? (
            <ReturnsPage
              sales={sales}
              returns={returns}
              onCreateReturn={createReturn}
            />
          ) : activeWorkspace === "reports" ? (
            <ReportsPage
              products={catalogProducts}
              sales={sales}
              returns={returns}
              movements={inventoryMovements}
              purchaseOrders={purchaseOrders}
            />
          ) : activeWorkspace === "settings" ? (
            <SettingsPage
              merchant={receiptMerchant}
              onSave={setReceiptMerchant}
              onNavigate={navigateToWorkspace}
            />
          ) : activeWorkspace === "operator" ? (
            <OperatorPage
              merchant={receiptMerchant}
              sales={sales}
              returns={returns}
              onNavigate={navigateToWorkspace}
            />
          ) : (
            <>
          <div className="page-heading">
            <div>
              <div className="section-eyebrow">SALES WORKSPACE</div>
              <h1>Point of Sale</h1>
              <p>Build an order quickly and keep every item clear.</p>
            </div>
            <div className="register-open">
              <span className="register-dot" />
              <span><strong>Register preview</strong><small>No live shift data</small></span>
            </div>
          </div>

          <div className="preview-banner" role="status">
            <span className="preview-banner__icon"><Icon name="info" size={18} /></span>
            <p><strong>Design preview.</strong> Sales and stock movements stay in this browser session; tax and payment processing are not connected.</p>
            <span className="currency-tag">ZAR · SAMPLE</span>
          </div>

          <section className="pos-workspace" aria-label="Point of sale">
            <div className="catalog-panel">
              <div className="catalog-heading">
                <div>
                  <h2>Products</h2>
                  <p>Search by name or scan a product code.</p>
                </div>
                <span className="catalog-count">{catalogProducts.filter((product) => product.active !== false).length} items</span>
              </div>

              <div className="catalog-controls">
                <label className="product-search">
                  <Icon name="search" size={19} />
                  <input
                    ref={searchInput}
                    type="search"
                    value={query}
                    onChange={(event) => {
                      setQuery(event.target.value);
                      setScanMessage("");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addScannedProduct();
                      }
                    }}
                    placeholder="Search by name, SKU, or scan barcode..."
                    aria-label="Search by product name, SKU, or barcode"
                  />
                  <kbd>ENTER</kbd>
                </label>
                <button
                  className="scan-button"
                  type="button"
                  onClick={() => searchInput.current?.focus()}
                  aria-label="Focus barcode input"
                >
                  <Icon name="scan" size={19} />
                  <span>Scan</span>
                </button>
              </div>
              {scanMessage && <p className="scan-feedback" role="status">{scanMessage}</p>}

              <div className="category-row" role="tablist" aria-label="Product categories">
                {categories.map((item) => (
                  <button
                    className={`category-tab${category === item ? " category-tab--active" : ""}`}
                    type="button"
                    role="tab"
                    aria-selected={category === item}
                    key={item}
                    onClick={() => {
                      setCategory(item);
                      setScanMessage("");
                    }}
                  >
                    {item}
                  </button>
                ))}
              </div>

              <div className="product-results-header">
                <span>{visibleProducts.length} {visibleProducts.length === 1 ? "product" : "products"}</span>
                <span className="unit-hint">Barcodes, prices, and stock are sample data</span>
              </div>

              {visibleProducts.length > 0 ? (
                <div className="product-grid">
                  {visibleProducts.map((product) => (
                    <ProductCard key={product.id} product={product} onAdd={addProduct} />
                  ))}
                </div>
              ) : (
                <div className="empty-search">
                  <div className="empty-search__icon"><Icon name="search" size={23} /></div>
                  <strong>No products found</strong>
                  <p>Try a different product name, SKU, or category.</p>
                  <button type="button" onClick={() => { setQuery(""); setCategory("All items"); }}>
                    Clear filters
                  </button>
                </div>
              )}
            </div>

            <OrderPanel
              lines={order}
              onChangeQuantity={changeQuantity}
              onClear={() => setOrder([])}
              onPreview={() => setCheckoutOpen(true)}
            />
          </section>
            </>
          )}
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Mobile workspace navigation">
        <button
          type="button"
          className={activeWorkspace === "overview" ? "mobile-bottom-nav__item mobile-bottom-nav__item--active" : "mobile-bottom-nav__item"}
          aria-current={activeWorkspace === "overview" ? "page" : undefined}
          onClick={() => navigateToWorkspace("overview")}
        >
          <Icon name="overview" size={19} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={activeWorkspace === "products" ? "mobile-bottom-nav__item mobile-bottom-nav__item--active" : "mobile-bottom-nav__item"}
          aria-current={activeWorkspace === "products" ? "page" : undefined}
          onClick={() => navigateToWorkspace("products")}
        >
          <Icon name="products" size={19} />
          <span>Products</span>
        </button>
        <button
          type="button"
          className={activeWorkspace === "inventory" ? "mobile-bottom-nav__item mobile-bottom-nav__item--active" : "mobile-bottom-nav__item"}
          aria-current={activeWorkspace === "inventory" ? "page" : undefined}
          onClick={() => navigateToWorkspace("inventory")}
        >
          <Icon name="inventory" size={19} />
          <span>Inventory</span>
        </button>
        <button
          type="button"
          className={activeWorkspace === "sales" ? "mobile-bottom-nav__item mobile-bottom-nav__item--active" : "mobile-bottom-nav__item"}
          aria-current={activeWorkspace === "sales" ? "page" : undefined}
          onClick={() => navigateToWorkspace("sales")}
        >
          <Icon name="sales" size={19} />
          <span>Sales</span>
        </button>
        <button
          type="button"
          className={activeWorkspace === "returns" ? "mobile-bottom-nav__item mobile-bottom-nav__item--active" : "mobile-bottom-nav__item"}
          aria-current={activeWorkspace === "returns" ? "page" : undefined}
          onClick={() => navigateToWorkspace("returns")}
        >
          <Icon name="returns" size={19} />
          <span>Returns</span>
        </button>
        <button
          type="button"
          className={`mobile-bottom-nav__sale${activeWorkspace === "pos" ? " mobile-bottom-nav__sale--active" : ""}`}
          aria-current={activeWorkspace === "pos" ? "page" : undefined}
          aria-label={order.length > 0
            ? `Open current sale, ${order.length} product lines, estimated total ${formatMoney(subtotalCents)}`
            : "Open point of sale"}
          onClick={openMobileSale}
        >
          <img className="mobile-bottom-nav__brand" src="/favicon.svg" alt="" aria-hidden="true" />
          <span>POS</span>
          <strong>{order.length > 0 ? formatMoney(subtotalCents) : "Start sale"}</strong>
        </button>
      </nav>

      <CheckoutPreviewDialog
        open={checkoutOpen}
        lines={order}
        subtotalCents={subtotalCents}
        onClose={closeCheckout}
        onComplete={completeSale}
      />
    </div>
  );
}
