import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ApiClientError,
  changePassword,
  closeShift,
  completeSale,
  createPurchaseOrder,
  getBranches,
  getCurrentShift,
  getMovements,
  getOpenShifts,
  getPurchaseOrders,
  getProducts,
  getReturns,
  getRegisters,
  getSales,
  getSalesReport,
  getStaff,
  getStock,
  openShift,
  receivePurchaseOrder,
  recordDelivery,
  recordReturn,
  recordStockMovement,
  createStaff,
  saveProduct,
  setProductActive,
  updateStaff,
  type Branch,
  type LoginResponse,
  type Product,
  type PurchaseOrder,
  type Register,
  type ReturnRecord,
  type Sale,
  type SalesReport,
  type Shift,
  type StockItem,
  type StockMovement,
  type StaffMember,
} from "../../services/retailApi";
import {
  LivePurchaseOrdersPage,
  ManagerOverviewPage,
  type ReportPeriod,
} from "./ManagerWorkspacePages";
import "./live.css";

type Props = {
  session: LoginResponse;
  onSignOut: () => void;
};

type Page = "manager" | "checkout" | "products" | "inventory" | "orders" | "returns" | "reports" | "staff";
type CartLine = { productId: string; quantity: number };
type PendingSale = {
  key: string;
  command: {
    branchId: string;
    registerId: string;
    shiftId: string;
    cashReceivedCents: number;
    lines: CartLine[];
  };
};
type PendingReturn = {
  key: string;
  command: {
    branchId: string;
    saleId: string;
    processorShiftId: string;
    reason: string;
    cashRefunded: boolean;
    lines: Array<{
      saleLineId: string;
      quantity: number;
      disposition: "SELLABLE" | "QUARANTINE" | "SUPPLIER_RETURN" | "WRITE_OFF";
      condition: "SEALED" | "GOOD" | "DAMAGED" | "EXPIRED" | "UNKNOWN";
    }>;
  };
};
type PendingDelivery = {
  key: string;
  command: {
    branchId: string;
    supplierName: string;
    reference: string;
    lines: Array<{ productId: string; quantity: number; unit: string; unitCostCents: number }>;
  };
};
type PendingStockMovement = {
  key: string;
  command: {
    branchId: string;
    productId: string;
    movementType: "OPENING" | "COUNT_ADJUSTMENT" | "WASTE";
    quantity: number;
    unit: string;
    reason: string;
  };
};

function formatMoney(minorUnits: number, currency: string) {
  return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(minorUnits / 100);
}

function toMinorUnits(value: string) {
  if (!/^\d+(?:\.\d{1,2})?$/.test(value.trim())) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed * 100) : null;
}

function messageOf(error: unknown) {
  return error instanceof ApiClientError ? error.message : "The request failed. Try again.";
}

function dateInTimeZone(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(value);
  const part = (type: string) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function shiftCalendarDate(date: string, days: number) {
  const [year, month, day] = date.split("-").map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return `${shifted.getUTCFullYear()}-${String(shifted.getUTCMonth() + 1).padStart(2, "0")}-${String(shifted.getUTCDate()).padStart(2, "0")}`;
}

export function LiveRetailWorkspace({ session, onSignOut }: Props) {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState("");
  const [registers, setRegisters] = useState<Register[]>([]);
  const [registerId, setRegisterId] = useState("");
  const [shift, setShift] = useState<Shift | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [stock, setStock] = useState<StockItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [returns, setReturns] = useState<ReturnRecord[]>([]);
  const [activeShifts, setActiveShifts] = useState<Shift[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [report, setReport] = useState<SalesReport | null>(null);
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>("today");
  const [reportLoading, setReportLoading] = useState(false);
  const [page, setPage] = useState<Page>(session.role === "CASHIER" ? "checkout" : "manager");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pendingOrderOperation, setPendingOrderOperation] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [editingProductId, setEditingProductId] = useState<string | null>(null);
  const [productName, setProductName] = useState("");
  const [productSku, setProductSku] = useState("");
  const [productBarcode, setProductBarcode] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [sellingUnit, setSellingUnit] = useState("each");
  const [stockUnit, setStockUnit] = useState("each");
  const [sellingToStockFactor, setSellingToStockFactor] = useState("");
  const [quantityPrecision, setQuantityPrecision] = useState("0");
  const [productPrice, setProductPrice] = useState("");
  const [reorderLevel, setReorderLevel] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cashReceived, setCashReceived] = useState("");
  const [pendingSale, setPendingSale] = useState<PendingSale | null>(null);
  const [pendingReturn, setPendingReturn] = useState<PendingReturn | null>(null);
  const [pendingDelivery, setPendingDelivery] = useState<PendingDelivery | null>(null);
  const [pendingStockMovement, setPendingStockMovement] = useState<PendingStockMovement | null>(null);
  const [openingCash, setOpeningCash] = useState("");
  const [countedCash, setCountedCash] = useState("");
  const [closeNote, setCloseNote] = useState("");
  const [selectedSaleId, setSelectedSaleId] = useState("");
  const [returnLineId, setReturnLineId] = useState("");
  const [returnQuantity, setReturnQuantity] = useState("");
  const [returnReason, setReturnReason] = useState("");
  const [returnDisposition, setReturnDisposition] = useState<"SELLABLE" | "QUARANTINE" | "SUPPLIER_RETURN" | "WRITE_OFF">("SELLABLE");
  const [returnCondition, setReturnCondition] = useState<"SEALED" | "GOOD" | "DAMAGED" | "EXPIRED" | "UNKNOWN">("GOOD");
  const [cashRefunded, setCashRefunded] = useState(false);
  const [stockProductId, setStockProductId] = useState("");
  const [stockMovementType, setStockMovementType] = useState<"OPENING" | "COUNT_ADJUSTMENT" | "WASTE">("OPENING");
  const [stockQuantity, setStockQuantity] = useState("");
  const [stockReason, setStockReason] = useState("");
  const [deliverySupplier, setDeliverySupplier] = useState("");
  const [deliveryReference, setDeliveryReference] = useState("");
  const [deliveryProductId, setDeliveryProductId] = useState("");
  const [deliveryQuantity, setDeliveryQuantity] = useState("");
  const [deliveryUnitCost, setDeliveryUnitCost] = useState("");
  const [reloadCounter, setReloadCounter] = useState(0);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [staffEmail, setStaffEmail] = useState("");
  const [staffName, setStaffName] = useState("");
  const [staffPassword, setStaffPassword] = useState("");
  const [staffRole, setStaffRole] = useState<"ADMIN" | "MANAGER" | "CASHIER">("CASHIER");

  const branch = branches.find((item) => item.id === branchId) ?? null;
  const money = useCallback((amount: number) => formatMoney(amount, branch?.currency ?? "USD"), [branch?.currency]);
  const isManager = session.role === "ADMIN" || session.role === "MANAGER";
  const canEditStock = isManager;

  useEffect(() => {
    let active = true;
    setLoading(true);
    getBranches()
      .then((items) => {
        if (active) {
          setBranches(items);
          setBranchId((current) => current || items[0]?.id || "");
          setError(items.length ? "" : "No branch access is assigned to this account.");
        }
      })
      .catch((caught: unknown) => active && setError(messageOf(caught)))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!branchId) {
      setRegisters([]);
      setRegisterId("");
      setProducts([]);
      setStock([]);
      setSales([]);
      setReturns([]);
      setActiveShifts([]);
      setPurchaseOrders([]);
      setStaffMembers([]);
      setReport(null);
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    Promise.all([
      getRegisters(branchId),
      getProducts(),
      getStock(branchId),
      getMovements(branchId),
      getSales(branchId),
      isManager ? getOpenShifts(branchId) : Promise.resolve([]),
      isManager ? getPurchaseOrders(branchId) : Promise.resolve([]),
      isManager ? getReturns(branchId) : Promise.resolve([]),
      isManager ? getStaff(branchId) : Promise.resolve([]),
    ])
      .then(([nextRegisters, nextProducts, nextStock, nextMovements, nextSales, nextActiveShifts, nextOrders, nextReturns, nextStaff]) => {
        if (!active) return;
        setRegisters(nextRegisters);
        setRegisterId((current) => nextRegisters.some((item) => item.id === current)
          ? current
          : nextRegisters[0]?.id ?? "");
        setProducts(nextProducts);
        setStock(nextStock);
        setMovements(nextMovements);
        setSales(nextSales);
        setActiveShifts(nextActiveShifts);
        setPurchaseOrders(nextOrders);
        setReturns(nextReturns);
        setStaffMembers(nextStaff);
      })
      .catch((caught: unknown) => active && setError(messageOf(caught)))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [branchId, isManager, reloadCounter]);

  useEffect(() => {
    if (!branchId || !branch || !isManager) {
      setReport(null);
      setReportLoading(false);
      return;
    }
    let active = true;
    const to = dateInTimeZone(new Date(), branch.timezone || "UTC");
    const days = reportPeriod === "today" ? 0 : reportPeriod === "7-days" ? 6 : 29;
    const from = shiftCalendarDate(to, -days);
    setReportLoading(true);
    getSalesReport(branchId, from, to)
      .then((nextReport) => active && setReport(nextReport))
      .catch((caught: unknown) => active && setError(messageOf(caught)))
      .finally(() => active && setReportLoading(false));
    return () => { active = false; };
  }, [branchId, branch?.timezone, isManager, reportPeriod, reloadCounter]);

  useEffect(() => {
    if (!branchId || !registerId) {
      setShift(null);
      return;
    }
    let active = true;
    getCurrentShift(branchId, registerId)
      .then((current) => active && setShift(current))
      .catch((caught: unknown) => {
        if (!active) return;
        if (caught instanceof ApiClientError && caught.code === "OPEN_SHIFT_NOT_FOUND") {
          setShift(null);
        } else {
          setError(messageOf(caught));
        }
      });
    return () => { active = false; };
  }, [branchId, registerId, reloadCounter]);

  const visibleProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => product.active && (
      !term || product.name.toLowerCase().includes(term)
      || product.sku.toLowerCase().includes(term)
      || (product.barcode ?? "").toLowerCase() === term
    ));
  }, [products, search]);

  const selectedSale = sales.find((sale) => sale.id === selectedSaleId) ?? null;
  const selectedReturnLine = selectedSale?.lines.find((line) => line.id === returnLineId) ?? null;
  const cartTotalCents = cart.reduce((total, item) => {
    const product = products.find((candidate) => candidate.id === item.productId);
    return total + (product ? Math.round(product.priceCents * item.quantity) : 0);
  }, 0);

  const refresh = useCallback(() => setReloadCounter((value) => value + 1), []);

  function addToCart(product: Product) {
    if (pendingSale) return;
    setCart((current) => {
      const line = current.find((item) => item.productId === product.id);
      if (line) {
        return current.map((item) => item.productId === product.id
          ? { ...item, quantity: item.quantity + 1 }
          : item);
      }
      return [...current, { productId: product.id, quantity: 1 }];
    });
    setError("");
  }

  async function submitSale(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!branchId || !registerId || !shift || cart.length === 0) return;
    const cashCents = toMinorUnits(cashReceived);
    if (cashCents === null || cashCents < cartTotalCents) {
      setError("Cash received must cover the sale total.");
      return;
    }
    const command: PendingSale["command"] = {
      branchId,
      registerId,
      shiftId: shift.id,
      cashReceivedCents: cashCents,
      lines: cart.map((line) => ({ ...line })),
    };
    const pending = pendingSale ?? { key: crypto.randomUUID(), command };
    setPendingSale(pending);
    setError("");
    setBusy(true);
    try {
      const completed = await completeSale({ ...pending.command, idempotencyKey: pending.key });
      setNotice(`Sale ${completed.id.slice(0, 8)} completed. Receipt total: ${money(completed.totalCents)}.`);
      setCart([]);
      setCashReceived("");
      setPendingSale(null);
      refresh();
    } catch (caught) {
      const definiteRejection = caught instanceof ApiClientError
        && caught.status >= 400 && caught.status < 500
        && caught.code !== "IDEMPOTENCY_KEY_REUSED";
      if (definiteRejection) setPendingSale(null);
      setError(`${messageOf(caught)}${definiteRejection ? "" : " Retry without changing the basket to safely reuse the same request."}`);
    } finally {
      setBusy(false);
    }
  }

  async function openRegisterShift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!branchId || !registerId) return;
    const opening = toMinorUnits(openingCash);
    if (opening === null) {
      setError("Enter a valid opening cash amount.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await openShift(branchId, registerId, opening);
      setOpeningCash("");
      setNotice("Register shift opened.");
      refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function closeRegisterShift(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!shift) return;
    const counted = toMinorUnits(countedCash);
    if (counted === null) {
      setError("Enter a valid counted cash amount.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const closed = await closeShift(shift.id, counted, closeNote);
      setNotice(`Shift closed. Recorded cash variance: ${money(closed.varianceCents ?? 0)}.`);
      setCountedCash("");
      setCloseNote("");
      refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitStockMovement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const product = products.find((item) => item.id === stockProductId);
    const quantity = Number(stockQuantity);
    const isZeroCount = stockMovementType === "COUNT_ADJUSTMENT" && quantity === 0;
    if (!branchId || !product || !Number.isFinite(quantity) || quantity < 0 || (quantity === 0 && !isZeroCount)) {
      setError("Choose a product and enter a valid quantity. A stock count may be zero.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const command = pendingStockMovement?.command ?? {
        branchId,
        productId: product.id,
        movementType: stockMovementType,
        quantity,
        unit: product.stockUnit,
        reason: stockReason,
      };
      const pending = pendingStockMovement ?? { key: crypto.randomUUID(), command };
      setPendingStockMovement(pending);
      await recordStockMovement({ ...pending.command, idempotencyKey: pending.key });
      setPendingStockMovement(null);
      setStockQuantity("");
      setStockReason("");
      setNotice("Stock movement recorded.");
      refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitDelivery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const product = products.find((item) => item.id === deliveryProductId);
    const quantity = Number(deliveryQuantity);
    const costCents = toMinorUnits(deliveryUnitCost);
    if (!branchId || !product || !Number.isFinite(quantity) || quantity <= 0
        || !deliverySupplier.trim() || !deliveryReference.trim() || costCents === null) {
      setError("Enter supplier, delivery reference, product, positive quantity, and valid unit cost.");
      return;
    }
    const command: PendingDelivery["command"] = {
      branchId,
      supplierName: deliverySupplier.trim(),
      reference: deliveryReference.trim(),
      lines: [{
        productId: product.id,
        quantity,
        unit: product.stockUnit,
        unitCostCents: costCents,
      }],
    };
    const pending = pendingDelivery ?? { key: crypto.randomUUID(), command };
    setPendingDelivery(pending);
    setBusy(true);
    setError("");
    try {
      const delivery = await recordDelivery({
        ...pending.command,
        idempotencyKey: pending.key,
      });
      setNotice(`Delivery ${delivery.reference} posted; recorded cost ${money(delivery.totalCostCents)}.`);
      setPendingDelivery(null);
      setDeliverySupplier("");
      setDeliveryReference("");
      setDeliveryProductId("");
      setDeliveryQuantity("");
      setDeliveryUnitCost("");
      refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status >= 400 && caught.status < 500
          && caught.code !== "IDEMPOTENCY_KEY_REUSED") {
        setPendingDelivery(null);
      }
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function createManagerPurchaseOrder(command: {
    idempotencyKey: string;
    branchId: string;
    supplierName: string;
    lines: Array<{ productId: string; quantity: number; unitCostCents: number | null }>;
  }) {
    setBusy(true);
    try {
      const created = await createPurchaseOrder(command);
      setNotice(`Purchase order ${created.orderNumber} recorded for ${created.supplierName}.`);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function receiveManagerPurchaseOrder(command: {
    idempotencyKey: string;
    orderId: string;
    branchId: string;
    supplierReference: string;
    lines: Array<{ orderLineId: string; quantity: number; unitCostCents: number }>;
  }) {
    setBusy(true);
    try {
      const updated = await receivePurchaseOrder(command);
      setNotice(`Receipt posted. ${updated.orderNumber} is ${updated.status === "RECEIVED"
        ? "fully received" : "partially received"}; stock was updated.`);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  async function closeManagerShift(shiftId: string, countedCents: number, note: string) {
    setBusy(true);
    try {
      const closed = await closeShift(shiftId, countedCents, note);
      setNotice(`Shift closed. Recorded cash variance: ${money(closed.varianceCents ?? 0)}.`);
      refresh();
    } finally {
      setBusy(false);
    }
  }

  function editProduct(product: Product) {
    setEditingProductId(product.id);
    setProductName(product.name);
    setProductSku(product.sku);
    setProductBarcode(product.barcode ?? "");
    setProductCategory(product.category ?? "");
    setSellingUnit(product.sellingUnit);
    setStockUnit(product.stockUnit);
    setSellingToStockFactor(product.sellingToStockFactor?.toString() ?? "");
    setQuantityPrecision(String(product.quantityPrecision));
    setProductPrice((product.priceCents / 100).toFixed(2));
    setReorderLevel(product.reorderLevel?.toString() ?? "");
  }

  function resetProductDraft() {
    setEditingProductId(null);
    setProductName("");
    setProductSku("");
    setProductBarcode("");
    setProductCategory("");
    setSellingUnit("each");
    setStockUnit("each");
    setSellingToStockFactor("");
    setQuantityPrecision("0");
    setProductPrice("");
    setReorderLevel("");
  }

  async function submitProduct(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number(productPrice);
    const precision = Number(quantityPrecision);
    const factor = sellingToStockFactor.trim() ? Number(sellingToStockFactor) : null;
    const reorder = reorderLevel.trim() ? Number(reorderLevel) : null;
    if (!productName.trim() || !productSku.trim() || !Number.isFinite(price) || price < 0
        || !Number.isInteger(precision) || precision < 0 || precision > 6
        || (sellingUnit !== stockUnit && (!factor || !Number.isFinite(factor) || factor <= 0))) {
      setError("Enter valid product fields and an explicit positive conversion when selling and stock units differ.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await saveProduct(editingProductId, {
        name: productName.trim(),
        sku: productSku.trim(),
        barcode: productBarcode.trim() || null,
        category: productCategory.trim() || null,
        sellingUnit: sellingUnit.trim(),
        stockUnit: stockUnit.trim(),
        priceCents: Math.round(price * 100),
        sellingToStockFactor: factor,
        quantityPrecision: precision,
        taxCategory: null,
        reorderLevel: reorder,
      });
      setNotice(editingProductId ? "Product updated." : "Product created.");
      resetProductDraft();
      refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(product: Product) {
    setBusy(true);
    setError("");
    try {
      await setProductActive(product.id, !product.active);
      setNotice(product.active ? "Product deactivated." : "Product activated.");
      refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitStaff(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!branchId) return;
    setBusy(true);
    setError("");
    try {
      await createStaff({
        email: staffEmail.trim(),
        displayName: staffName.trim(),
        password: staffPassword,
        role: staffRole,
        branchIds: [branchId],
      });
      setStaffEmail("");
      setStaffName("");
      setStaffPassword("");
      setNotice("Staff account created. Share the initial password through a secure channel and have the user change it.");
      refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function toggleStaffActive(member: StaffMember) {
    setBusy(true);
    setError("");
    try {
      await updateStaff(member.id, {
        role: member.role,
        active: !member.active,
        branchIds: member.active ? [] : [branchId],
      });
      setNotice(member.active ? "Staff access disabled for this tenant." : "Staff access enabled for this branch.");
      refresh();
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitPasswordChange(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await changePassword(currentPassword, newPassword);
      setCurrentPassword("");
      setNewPassword("");
      setShowPasswordForm(false);
      setNotice("Password updated.");
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  async function submitReturn(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!branchId || !shift || !selectedSale || !selectedReturnLine) return;
    const quantity = Number(returnQuantity);
    if (!Number.isFinite(quantity) || quantity <= 0 || !returnReason.trim() || !cashRefunded) {
      setError("Enter a return quantity and reason, then confirm the cash refund was physically paid.");
      return;
    }
    const command: PendingReturn["command"] = {
      branchId,
      saleId: selectedSale.id,
      processorShiftId: shift.id,
      reason: returnReason.trim(),
      cashRefunded,
      lines: [{
        saleLineId: selectedReturnLine.id,
        quantity,
        disposition: returnDisposition,
        condition: returnCondition,
      }],
    };
    const pending = pendingReturn ?? { key: crypto.randomUUID(), command };
    setPendingReturn(pending);
    setBusy(true);
    setError("");
    try {
      const recorded = await recordReturn({
        ...pending.command,
        idempotencyKey: pending.key,
      });
      setNotice(`Cash refund of ${money(recorded.refundCents)} recorded against the original sale.`);
      setPendingReturn(null);
      setCashRefunded(false);
      setReturnQuantity("");
      setReturnReason("");
      setSelectedSaleId("");
      setReturnLineId("");
      refresh();
    } catch (caught) {
      if (caught instanceof ApiClientError && caught.status >= 400 && caught.status < 500
          && caught.code !== "IDEMPOTENCY_KEY_REUSED") {
        setPendingReturn(null);
      }
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="live-app">
      <header className="live-header">
        <div>
          <p className="live-eyebrow">UNISYSTEMS RETAIL</p>
          <h1>{branch?.name ?? "Retail workspace"}</h1>
          <p className="live-muted">{session.displayName} · {session.role} · {session.tenantSlug}</p>
        </div>
        <div className="live-header-controls">
          <label>
            Branch
            <select value={branchId} disabled={pendingOrderOperation} onChange={(event) => {
              setBranchId(event.target.value);
              setRegisterId("");
              setShift(null);
            }}>
              {branches.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            Register
            <select value={registerId} onChange={(event) => setRegisterId(event.target.value)}>
              {registers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <button type="button" className="live-secondary-button" onClick={() => setShowPasswordForm((value) => !value)}>
            Change password
          </button>
          <button type="button" className="live-secondary-button" onClick={onSignOut}
            disabled={pendingOrderOperation}>Sign out</button>
        </div>
      </header>

      <div className="live-notice" role="note">
        Pilot settings: cash only; electronic payments are disabled. Tax remains disabled pending owner approval.
        Amounts currently use two-decimal minor units; confirm the business currency before any live pilot.
      </div>
      {showPasswordForm && <form className="live-password-form" onSubmit={submitPasswordChange}>
        <label>Current password<input type="password" autoComplete="current-password" required
          value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} /></label>
        <label>New password<input type="password" autoComplete="new-password" minLength={12} required
          value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /></label>
        <button className="live-primary-button" type="submit" disabled={busy}>Update password</button>
      </form>}

      <nav className="live-nav" aria-label="Retail operations">
        {(isManager
          ? [
            { id: "manager" as const, label: "Manager overview" },
            { id: "checkout" as const, label: "Checkout" },
            { id: "products" as const, label: "Products" },
            { id: "inventory" as const, label: "Inventory" },
            { id: "orders" as const, label: "Supplier orders" },
            { id: "returns" as const, label: "Returns" },
            { id: "reports" as const, label: "Reports" },
            { id: "staff" as const, label: "Staff" },
          ]
          : [{ id: "checkout" as const, label: "Checkout" }])
          .map((item) => (
            <button key={item.id} type="button" className={page === item.id ? "is-active" : ""}
              disabled={pendingOrderOperation}
              onClick={() => setPage(item.id)}>{item.label}</button>
          ))}
      </nav>

      {error && <div className="live-error" role="alert">{error}</div>}
      {notice && <div className="live-success" role="status">{notice}</div>}
      {loading && <p className="live-muted" role="status">Loading branch records…</p>}
      {!loading && !registers.length && <p className="live-error">No active register is configured for this branch.</p>}

      {!loading && registers.length > 0 && !(isManager && page === "manager") && (
        <section className="live-shift-panel" aria-label="Register shift">
          {shift ? (
            <form className="live-inline-form" onSubmit={closeRegisterShift}>
              <p><strong>Shift open</strong> · opened {new Date(shift.openedAt).toLocaleString()} · opening cash {money(shift.openingCashCents)}</p>
              <label>Counted cash <input type="number" min="0" step="0.01" value={countedCash}
                onChange={(event) => setCountedCash(event.target.value)} required /></label>
              <label>Close note <input maxLength={500} value={closeNote}
                onChange={(event) => setCloseNote(event.target.value)} /></label>
              <button className="live-secondary-button" type="submit" disabled={busy}>Close and reconcile</button>
            </form>
          ) : (
            <form className="live-inline-form" onSubmit={openRegisterShift}>
              <p><strong>No open shift.</strong> Open a shift before checkout or returns.</p>
              <label>Opening cash <input type="number" min="0" step="0.01" value={openingCash}
                onChange={(event) => setOpeningCash(event.target.value)} required /></label>
              <button className="live-primary-button" type="submit" disabled={busy || !registerId}>Open shift</button>
            </form>
          )}
        </section>
      )}

      {!loading && page === "manager" && isManager && branch && (
        <ManagerOverviewPage
          branch={branch}
          report={report}
          reportPeriod={reportPeriod}
          onReportPeriodChange={setReportPeriod}
          reportLoading={reportLoading}
          activeShifts={activeShifts}
          registers={registers}
          staff={staffMembers}
          products={products}
          stock={stock}
          orders={purchaseOrders}
          returns={returns}
          money={money}
          busy={busy}
          onNavigate={setPage}
          onCloseShift={closeManagerShift}
        />
      )}

      {!loading && page === "checkout" && (
        <section className="live-columns">
          <div className="live-panel">
            <div className="live-panel-heading">
              <div><h2>Product lookup</h2><p className="live-muted">Search by name, SKU, or exact barcode.</p></div>
              <input aria-label="Search products" placeholder="Search catalogue" value={search}
                onChange={(event) => setSearch(event.target.value)} />
            </div>
            <div className="live-product-list">
              {visibleProducts.map((product) => {
                const onHand = stock.find((item) => item.productId === product.id)?.quantity ?? 0;
                return <article className="live-product-row" key={product.id}>
                  <div><strong>{product.name}</strong><span>{product.sku} · {product.sellingUnit} · stock {onHand} {product.stockUnit}</span></div>
                  <strong>{money(product.priceCents)}</strong>
                  <button type="button" className="live-secondary-button" disabled={!shift || Boolean(pendingSale)}
                    onClick={() => addToCart(product)}>Add</button>
                </article>;
              })}
              {!visibleProducts.length && <p className="live-muted">No active products match this search.</p>}
            </div>
          </div>

          <form className="live-panel" onSubmit={submitSale}>
            <div className="live-panel-heading"><div><h2>Cash checkout</h2><p className="live-muted">Price and stock are revalidated by the server.</p></div></div>
            {cart.length === 0 ? <p className="live-muted">Add products to start a sale.</p> : (
              <div className="live-cart-list">
                {cart.map((line) => {
                  const product = products.find((item) => item.id === line.productId);
                  if (!product) return null;
                  return <div className="live-cart-row" key={product.id}>
                    <span>{product.name}</span>
                    <label className="sr-only" htmlFor={`qty-${product.id}`}>Quantity for {product.name}</label>
                    <input id={`qty-${product.id}`} type="number" min="0.000001" step={10 ** -product.quantityPrecision}
                      value={line.quantity} disabled={Boolean(pendingSale)}
                      onChange={(event) => {
                        const next = Number(event.target.value);
                        setCart((current) => current.map((item) => item.productId === product.id
                          ? { ...item, quantity: next } : item));
                      }} />
                    <strong>{money(Math.round(product.priceCents * line.quantity))}</strong>
                    <button type="button" className="live-link-button" disabled={Boolean(pendingSale)}
                      onClick={() => setCart((current) => current.filter((item) => item.productId !== product.id))}>Remove</button>
                  </div>;
                })}
              </div>
            )}
            <div className="live-total-row"><span>Total</span><strong>{money(cartTotalCents)}</strong></div>
            <label>Cash received <input type="number" min="0" step="0.01" required value={cashReceived}
              disabled={!shift || Boolean(pendingSale)}
              onChange={(event) => setCashReceived(event.target.value)} /></label>
            {pendingSale && <p className="live-warning">A prior request has an unknown outcome. Retry this exact checkout; do not change its basket.</p>}
            <button className="live-primary-button" type="submit" disabled={!shift || busy || cart.length === 0}>
              {busy ? "Submitting…" : pendingSale ? "Retry same checkout" : "Complete cash sale"}
            </button>
          </form>
        </section>
      )}

      {!loading && page === "products" && isManager && (
        <section className="live-columns">
          <div className="live-panel">
            <div className="live-panel-heading"><div><h2>Product catalogue</h2>
              <p className="live-muted">Units are explicit; products with different units need a configured conversion.</p></div></div>
            <div className="live-product-list">
              {products.map((product) => <article className="live-product-row" key={product.id}>
                <div><strong>{product.name}</strong><span>{product.sku} · {product.sellingUnit} → {product.stockUnit} · {product.active ? "Active" : "Inactive"}</span></div>
                <strong>{money(product.priceCents)}</strong>
                <div className="live-product-actions">
                  <button type="button" className="live-secondary-button" onClick={() => editProduct(product)}>Edit</button>
                  <button type="button" className="live-link-button" disabled={busy}
                    onClick={() => void toggleActive(product)}>{product.active ? "Deactivate" : "Activate"}</button>
                </div>
              </article>)}
            </div>
          </div>
          <form className="live-panel live-form" onSubmit={submitProduct}>
            <h2>{editingProductId ? "Edit product" : "Add product"}</h2>
            <label>Name<input required maxLength={160} value={productName} onChange={(event) => setProductName(event.target.value)} /></label>
            <label>SKU<input required maxLength={80} value={productSku} onChange={(event) => setProductSku(event.target.value)} /></label>
            <label>Barcode<input maxLength={80} value={productBarcode} onChange={(event) => setProductBarcode(event.target.value)} /></label>
            <label>Category<input maxLength={80} value={productCategory} onChange={(event) => setProductCategory(event.target.value)} /></label>
            <label>Selling unit<input required maxLength={32} value={sellingUnit} onChange={(event) => setSellingUnit(event.target.value)} /></label>
            <label>Stock unit<input required maxLength={32} value={stockUnit} onChange={(event) => setStockUnit(event.target.value)} /></label>
            {sellingUnit !== stockUnit && <label>Selling-to-stock factor<input type="number" min="0.000001" step="0.000001"
              required value={sellingToStockFactor} onChange={(event) => setSellingToStockFactor(event.target.value)} /></label>}
            <label>Quantity decimal places<input type="number" min="0" max="6" step="1" required
              value={quantityPrecision} onChange={(event) => setQuantityPrecision(event.target.value)} /></label>
            <label>Price per selling unit<input type="number" min="0" step="0.01" required
              value={productPrice} onChange={(event) => setProductPrice(event.target.value)} /></label>
            <label>Reorder level (optional)<input type="number" min="0" step="0.001"
              value={reorderLevel} onChange={(event) => setReorderLevel(event.target.value)} /></label>
            <div className="live-product-actions">
              <button className="live-primary-button" type="submit" disabled={busy}>{busy ? "Saving…" : "Save product"}</button>
              {editingProductId && <button className="live-secondary-button" type="button" onClick={resetProductDraft}>Cancel</button>}
            </div>
          </form>
        </section>
      )}

      {!loading && page === "inventory" && (
        <section className="live-columns">
          <div className="live-panel">
            <div className="live-panel-heading"><div><h2>Stock on hand</h2><p className="live-muted">Branch-specific balance with recent movement history.</p></div></div>
            <div className="live-table-wrap"><table className="live-table">
              <thead><tr><th>Product</th><th>On hand</th><th>Unit</th></tr></thead>
              <tbody>{stock.map((item) => <tr key={item.productId}>
                <td>{item.productName}</td><td>{item.quantity}</td><td>{item.unit}</td>
              </tr>)}</tbody>
            </table></div>
            <h3>Recent stock activity</h3>
            <div className="live-activity-list">{movements.slice(0, 12).map((movement) => (
              <article key={movement.id}><strong>{movement.productName}</strong>
                <span>{movement.movementType} · Δ {movement.quantityDelta} {movement.unit} · {movement.actorName}</span>
                <small>{new Date(movement.createdAt).toLocaleString()} {movement.reason ? `· ${movement.reason}` : ""}</small>
              </article>
            ))}</div>
          </div>
          {canEditStock && <form className="live-panel" onSubmit={submitStockMovement}>
            <h2>Record stock movement</h2>
            <p className="live-muted">Opening stock, receipts, counts, and waste are audited by the server.</p>
            {pendingStockMovement && <p className="live-warning">The stock movement outcome is uncertain. Retry the exact request without changing its details.</p>}
            <fieldset disabled={busy || Boolean(pendingStockMovement)}>
            <label>Product<select required value={stockProductId} onChange={(event) => setStockProductId(event.target.value)}>
              <option value="">Select product</option>
              {products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
            <label>Movement<select value={stockMovementType} onChange={(event) => setStockMovementType(event.target.value as typeof stockMovementType)}>
              <option value="OPENING">Opening stock</option>
              <option value="COUNT_ADJUSTMENT">Stock count</option><option value="WASTE">Waste / loss</option>
            </select></label>
            <label>{stockMovementType === "COUNT_ADJUSTMENT" ? "Counted quantity" : "Quantity"}
              <input type="number" min={stockMovementType === "COUNT_ADJUSTMENT" ? "0" : "0.000001"}
                step={stockProductId ? 10 ** -((products.find((item) => item.id === stockProductId)?.quantityPrecision ?? 3)) : "0.001"}
                required value={stockQuantity}
                onChange={(event) => setStockQuantity(event.target.value)} />
            </label>
            <label>Reason <input required maxLength={240} value={stockReason}
              onChange={(event) => setStockReason(event.target.value)} /></label>
            </fieldset>
            <button className="live-primary-button" type="submit" disabled={busy}>
              {busy ? "Saving…" : pendingStockMovement ? "Retry same movement" : "Post stock movement"}
            </button>
          </form>}
          {canEditStock && <form className="live-panel live-form" onSubmit={submitDelivery}>
            <h2>Receive delivery</h2>
            <p className="live-muted">Delivery lines, cost snapshots, stock movements, and audit history post together.</p>
            <fieldset disabled={busy || Boolean(pendingDelivery)}>
              {pendingDelivery && <p className="live-warning">The delivery outcome is uncertain. Retry the same delivery without changing its details.</p>}
            <label>Supplier<input required maxLength={160} value={deliverySupplier}
              onChange={(event) => setDeliverySupplier(event.target.value)} /></label>
            <label>Delivery reference<input required maxLength={120} value={deliveryReference}
              onChange={(event) => setDeliveryReference(event.target.value)} /></label>
            <label>Product<select required value={deliveryProductId} onChange={(event) => setDeliveryProductId(event.target.value)}>
              <option value="">Select product</option>
              {products.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select></label>
            <label>Quantity<input type="number" min="0.000001"
              step={deliveryProductId ? 10 ** -((products.find((item) => item.id === deliveryProductId)?.quantityPrecision ?? 3)) : "0.001"}
              required value={deliveryQuantity} onChange={(event) => setDeliveryQuantity(event.target.value)} /></label>
            <label>Unit cost<input type="number" min="0" step="0.01" required value={deliveryUnitCost}
              onChange={(event) => setDeliveryUnitCost(event.target.value)} /></label>
            </fieldset>
            <button className="live-primary-button" type="submit" disabled={busy}>
              {busy ? "Submitting…" : pendingDelivery ? "Retry same delivery" : "Post delivery"}
            </button>
          </form>}
        </section>
      )}

      {!loading && page === "orders" && isManager && branch && (
        <LivePurchaseOrdersPage
          branchId={branch.id}
          currency={branch.currency}
          products={products}
          orders={purchaseOrders}
          busy={busy}
          onPendingChange={setPendingOrderOperation}
          money={money}
          onCreate={createManagerPurchaseOrder}
          onReceive={receiveManagerPurchaseOrder}
        />
      )}

      {!loading && page === "returns" && isManager && (
        <section className="live-columns">
          <div className="live-panel">
            <h2>Record sale return</h2>
            <p className="live-muted">Returns require an open shift and manager/administrator permission. Cash must be physically paid before posting.</p>
            <form className="live-form" onSubmit={submitReturn}>
              <fieldset disabled={busy || Boolean(pendingReturn)}>
                {pendingReturn && <p className="live-warning">The return result is uncertain. Retry the exact request without changing its details.</p>}
              <label>Original sale<select required value={selectedSaleId} onChange={(event) => {
                setSelectedSaleId(event.target.value);
                setReturnLineId("");
              }}>
                <option value="">Select a sale</option>
                {sales.filter((sale) => sale.status !== "RETURNED").map((sale) => (
                  <option key={sale.id} value={sale.id}>{new Date(sale.createdAt).toLocaleString()} · {sale.id.slice(0, 8)} · {money(sale.totalCents)}</option>
                ))}
              </select></label>
              <label>Sale line<select required value={returnLineId} onChange={(event) => setReturnLineId(event.target.value)}>
                <option value="">Select a sale line</option>
                {selectedSale?.lines.filter((line) => line.returnedQuantity < line.quantity).map((line) => (
                  <option key={line.id} value={line.id}>
                    {line.productName} · remaining {line.quantity - line.returnedQuantity} {line.sellingUnit}
                  </option>
                ))}
              </select></label>
              <label>Quantity<input type="number" min="0.000001" max={selectedReturnLine
                ? selectedReturnLine.quantity - selectedReturnLine.returnedQuantity : undefined}
                step="0.001" required value={returnQuantity} onChange={(event) => setReturnQuantity(event.target.value)} /></label>
              <label>Reason<input required maxLength={240} value={returnReason}
                onChange={(event) => setReturnReason(event.target.value)} /></label>
              <label>Condition<select value={returnCondition} onChange={(event) => setReturnCondition(event.target.value as typeof returnCondition)}>
                <option value="SEALED">Sealed</option><option value="GOOD">Good</option><option value="DAMAGED">Damaged</option>
                <option value="EXPIRED">Expired</option><option value="UNKNOWN">Unknown</option>
              </select></label>
              <label>Stock disposition<select value={returnDisposition}
                onChange={(event) => setReturnDisposition(event.target.value as typeof returnDisposition)}>
                <option value="SELLABLE">Restock as sellable</option><option value="QUARANTINE">Quarantine</option>
                <option value="SUPPLIER_RETURN">Return to supplier</option><option value="WRITE_OFF">Write off</option>
              </select></label>
              <label className="live-checkbox"><input type="checkbox" checked={cashRefunded}
                onChange={(event) => setCashRefunded(event.target.checked)} />
                I confirm the cash refund was physically paid</label>
              </fieldset>
              <button className="live-primary-button" type="submit" disabled={busy || !shift}>
                {busy ? "Submitting…" : pendingReturn ? "Retry same return" : "Record cash refund and return"}
              </button>
            </form>
          </div>
          <div className="live-panel">
            <h2>Return history</h2>
            <div className="live-activity-list">
              {returns.map((item) => <article key={item.id}>
                <strong>{money(item.refundCents)} cash return · {item.settlementStatus}</strong>
                <span>Original cashier: {item.originalCashierName} · processed by: {item.processorName}</span>
                <small>{new Date(item.createdAt).toLocaleString()} · {item.reason}</small>
              </article>)}
              {!returns.length && <p className="live-muted">No returns have been recorded for this branch.</p>}
            </div>
            <h2 style={{ marginTop: 22 }}>Return eligibility</h2>
            {selectedReturnLine ? <>
              <p><strong>{selectedReturnLine.productName}</strong></p>
              <p className="live-muted">Original value: {money(selectedReturnLine.lineTotalCents)} · already returned:
                {" "}{selectedReturnLine.returnedQuantity} {selectedReturnLine.sellingUnit}</p>
              <p className="live-muted">The server calculates the prorated refund and restocks only a sellable disposition.</p>
            </> : <p className="live-muted">Choose an eligible line from a completed sale.</p>}
          </div>
        </section>
      )}

      {!loading && page === "reports" && (
        <section className="live-panel">
          <div className="live-panel-heading">
            <div><h2>Sales and returns</h2><p className="live-muted">Server-calculated branch totals, attributed to the original sale cashier.</p></div>
            <label className="manager-period">Period
              <select value={reportPeriod} onChange={(event) => setReportPeriod(event.target.value as ReportPeriod)}>
                <option value="today">Today</option>
                <option value="7-days">Last 7 days</option>
                <option value="30-days">Last 30 days</option>
              </select>
            </label>
          </div>
          {reportLoading ? <p className="live-muted">Updating report…</p> : !report ? <p className="live-muted">No report data is available.</p> : <>
            <div className="live-kpi-grid">
              <article><span>Sales before returns</span><strong>{money(report.salesBeforeReturnsCents)}</strong></article>
              <article><span>Recorded returns</span><strong>{money(report.returnsCents)}</strong></article>
              <article><span>Net sales</span><strong>{money(report.netSalesCents)}</strong></article>
              <article><span>Completed sales</span><strong>{report.saleCount}</strong></article>
            </div>
            <div className="live-table-wrap"><table className="live-table">
              <thead><tr><th>Original sale cashier</th><th>Sales before returns</th><th>Returns</th><th>Net sales</th><th>Sale count</th></tr></thead>
              <tbody>{report.cashiers.map((cashier) => <tr key={cashier.cashierId}>
                <td>{cashier.cashierName}</td><td>{money(cashier.salesBeforeReturnsCents)}</td>
                <td>{money(cashier.returnsCents)}</td><td>{money(cashier.salesBeforeReturnsCents - cashier.returnsCents)}</td>
                <td>{cashier.saleCount}</td>
              </tr>)}</tbody>
            </table></div>
          </>}
        </section>
      )}
      {!loading && page === "staff" && isManager && (
        <section className="live-columns">
          <div className="live-panel">
            <h2>Staff access</h2>
            <p className="live-muted">Accounts and branch membership are enforced by the API.</p>
            <div className="live-table-wrap"><table className="live-table">
              <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Access</th>{session.role === "ADMIN" && <th>Action</th>}</tr></thead>
              <tbody>{staffMembers.map((member) => <tr key={member.id}>
                <td>{member.displayName}</td><td>{member.email}</td><td>{member.role}</td>
                <td>{member.active ? "Active" : "Disabled"}</td>
                {session.role === "ADMIN" && <td><button type="button" className="live-link-button" disabled={busy}
                  onClick={() => void toggleStaffActive(member)}>{member.active ? "Disable" : "Enable here"}</button></td>}
              </tr>)}</tbody>
            </table></div>
          </div>
          {session.role === "ADMIN" && <form className="live-panel live-form" onSubmit={submitStaff}>
            <h2>Create staff account</h2>
            <p className="live-muted">Initial password is hashed by the server. Share it out of band and ask the user to change it after signing in.</p>
            <label>Display name<input required maxLength={120} value={staffName}
              onChange={(event) => setStaffName(event.target.value)} /></label>
            <label>Email<input type="email" required maxLength={254} value={staffEmail}
              onChange={(event) => setStaffEmail(event.target.value)} /></label>
            <label>Initial password<input type="password" required minLength={12} maxLength={200}
              value={staffPassword} onChange={(event) => setStaffPassword(event.target.value)} /></label>
            <label>Role<select value={staffRole} onChange={(event) => setStaffRole(event.target.value as typeof staffRole)}>
              <option value="CASHIER">Cashier</option><option value="MANAGER">Manager</option><option value="ADMIN">Administrator</option>
            </select></label>
            <p className="live-small-note">This account is assigned to the selected branch only.</p>
            <button className="live-primary-button" type="submit" disabled={busy}>Create staff account</button>
          </form>}
        </section>
      )}
    </main>
  );
}
