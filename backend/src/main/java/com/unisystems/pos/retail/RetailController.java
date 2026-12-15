package com.unisystems.pos.retail;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.PositiveOrZero;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
@Validated
public class RetailController {
    private final RetailService retailService;

    public RetailController(RetailService retailService) {
        this.retailService = retailService;
    }

    @GetMapping("/branches")
    public List<RetailService.BranchView> branches() {
        return retailService.branches();
    }

    @GetMapping("/registers")
    public List<RetailService.RegisterView> registers(@RequestParam UUID branchId) {
        return retailService.registers(branchId);
    }

    @PostMapping("/register-shifts")
    @ResponseStatus(HttpStatus.CREATED)
    public RetailService.ShiftView openShift(@Valid @RequestBody OpenShiftRequest request) {
        return retailService.openShift(new RetailService.OpenShiftCommand(
                request.branchId(), request.registerId(), request.openingCashCents()
        ));
    }

    @GetMapping("/register-shifts/current")
    public RetailService.ShiftView currentShift(
            @RequestParam UUID branchId,
            @RequestParam UUID registerId
    ) {
        return retailService.currentShift(branchId, registerId);
    }

    @GetMapping("/register-shifts/open")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<RetailService.ShiftView> openShifts(@RequestParam UUID branchId) {
        return retailService.openShifts(branchId);
    }

    @PostMapping("/register-shifts/{shiftId}/close")
    public RetailService.ShiftView closeShift(
            @PathVariable UUID shiftId,
            @Valid @RequestBody CloseShiftRequest request
    ) {
        return retailService.closeShift(shiftId, new RetailService.CloseShiftCommand(
                request.countedCashCents(), request.note()
        ));
    }

    @PostMapping("/sales")
    @ResponseStatus(HttpStatus.CREATED)
    public RetailService.SaleView completeSale(
            @RequestHeader("Idempotency-Key") @NotBlank @Size(max = 120) String idempotencyKey,
            @Valid @RequestBody CompleteSaleRequest request
    ) {
        return retailService.completeSale(idempotencyKey, new RetailService.CompleteSaleCommand(
                request.branchId(), request.registerId(), request.shiftId(), request.cashReceivedCents(),
                request.lines().stream()
                        .map(line -> new RetailService.SaleLineCommand(line.productId(), line.quantity()))
                        .toList()
        ));
    }

    @GetMapping("/sales")
    public List<RetailService.SaleView> sales(
            @RequestParam UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return retailService.sales(branchId, from, to);
    }

    @PostMapping("/returns")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public RetailService.ReturnView createReturn(
            @RequestHeader("Idempotency-Key") @NotBlank @Size(max = 120) String idempotencyKey,
            @Valid @RequestBody CreateReturnRequest request
    ) {
        return retailService.createReturn(idempotencyKey, new RetailService.ReturnCommand(
                request.branchId(), request.saleId(), request.processorShiftId(), request.reason(),
                request.cashRefunded(), request.lines().stream()
                        .map(line -> new RetailService.ReturnLineCommand(
                                line.saleLineId(), line.quantity(), line.disposition(), line.condition()
                        ))
                        .toList()
        ));
    }

    @GetMapping("/returns")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<RetailService.ReturnView> returns(@RequestParam UUID branchId) {
        return retailService.returns(branchId);
    }

    @GetMapping("/inventory/stock")
    public List<RetailService.StockView> stock(@RequestParam UUID branchId) {
        return retailService.stock(branchId);
    }

    @GetMapping("/inventory/movements")
    public List<RetailService.MovementView> movements(@RequestParam UUID branchId) {
        return retailService.movements(branchId);
    }

    @PostMapping("/inventory/movements")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public RetailService.StockView adjustStock(
            @RequestHeader("Idempotency-Key") @NotBlank @Size(max = 120) String idempotencyKey,
            @Valid @RequestBody StockMovementRequest request
    ) {
        return retailService.adjustStock(idempotencyKey, new RetailService.StockCommand(
                request.branchId(), request.productId(), request.movementType(), request.quantity(),
                request.unit(), request.reason()
        ));
    }

    @PostMapping("/deliveries")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public RetailService.DeliveryView recordDelivery(
            @RequestHeader("Idempotency-Key") @NotBlank @Size(max = 120) String idempotencyKey,
            @Valid @RequestBody DeliveryRequest request
    ) {
        return retailService.recordDelivery(idempotencyKey, new RetailService.DeliveryCommand(
                request.branchId(), request.supplierName(), request.reference(),
                request.lines().stream()
                        .map(line -> new RetailService.DeliveryLineCommand(
                                line.productId(), line.quantity(), line.unit(), line.unitCostCents()
                        ))
                        .toList()
        ));
    }

    @GetMapping("/purchase-orders")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public List<RetailService.PurchaseOrderView> purchaseOrders(@RequestParam UUID branchId) {
        return retailService.purchaseOrders(branchId);
    }

    @PostMapping("/purchase-orders")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public RetailService.PurchaseOrderView createPurchaseOrder(
            @RequestHeader("Idempotency-Key") @NotBlank @Size(max = 120) String idempotencyKey,
            @Valid @RequestBody CreatePurchaseOrderRequest request
    ) {
        return retailService.createPurchaseOrder(idempotencyKey, new RetailService.PurchaseOrderCommand(
                request.branchId(), request.supplierName(), request.lines().stream()
                .map(line -> new RetailService.PurchaseOrderLineCommand(
                        line.productId(), line.quantity(), line.unitCostCents()
                ))
                .toList()
        ));
    }

    @PostMapping("/purchase-orders/{orderId}/receipts")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public RetailService.PurchaseOrderView receivePurchaseOrder(
            @PathVariable UUID orderId,
            @RequestHeader("Idempotency-Key") @NotBlank @Size(max = 120) String idempotencyKey,
            @Valid @RequestBody ReceivePurchaseOrderRequest request
    ) {
        return retailService.receivePurchaseOrder(orderId, idempotencyKey,
                new RetailService.PurchaseOrderReceiptCommand(
                        request.branchId(), request.supplierReference(), request.lines().stream()
                        .map(line -> new RetailService.PurchaseOrderReceiptLineCommand(
                                line.orderLineId(), line.quantity(), line.unitCostCents()
                        ))
                        .toList()
                ));
    }

    @GetMapping("/reports/sales")
    @PreAuthorize("hasAnyRole('ADMIN', 'MANAGER')")
    public RetailService.SalesReport salesReport(
            @RequestParam UUID branchId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate from,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate to
    ) {
        return retailService.salesReport(branchId, from, to);
    }

    public record OpenShiftRequest(
            @NotNull UUID branchId,
            @NotNull UUID registerId,
            @PositiveOrZero long openingCashCents
    ) {}

    public record CloseShiftRequest(
            @PositiveOrZero long countedCashCents,
            @Size(max = 500) String note
    ) {}

    public record SaleLineRequest(
            @NotNull UUID productId,
            @NotNull @DecimalMin("0.000001") @DecimalMax("1000000") @Digits(integer = 10, fraction = 6)
            BigDecimal quantity
    ) {}

    public record CompleteSaleRequest(
            @NotNull UUID branchId,
            @NotNull UUID registerId,
            @NotNull UUID shiftId,
            @PositiveOrZero long cashReceivedCents,
            @NotEmpty @Size(max = 100) List<@Valid SaleLineRequest> lines
    ) {}

    public record ReturnLineRequest(
            @NotNull UUID saleLineId,
            @NotNull @DecimalMin("0.000001") @DecimalMax("1000000") @Digits(integer = 10, fraction = 6)
            BigDecimal quantity,
            @NotBlank @Pattern(regexp = "SELLABLE|QUARANTINE|SUPPLIER_RETURN|WRITE_OFF") String disposition,
            @NotBlank @Pattern(regexp = "SEALED|GOOD|DAMAGED|EXPIRED|UNKNOWN") String condition
    ) {}

    public record CreateReturnRequest(
            @NotNull UUID branchId,
            @NotNull UUID saleId,
            @NotNull UUID processorShiftId,
            @NotBlank @Size(max = 240) String reason,
            boolean cashRefunded,
            @NotEmpty @Size(max = 100) List<@Valid ReturnLineRequest> lines
    ) {}

    public record StockMovementRequest(
            @NotNull UUID branchId,
            @NotNull UUID productId,
            @NotBlank @Pattern(regexp = "OPENING|COUNT_ADJUSTMENT|WASTE") String movementType,
            @NotNull @DecimalMin("0") @DecimalMax("1000000") @Digits(integer = 10, fraction = 6)
            BigDecimal quantity,
            @NotBlank @Size(max = 32) String unit,
            @NotBlank @Size(max = 240) String reason
    ) {}

    public record DeliveryLineRequest(
            @NotNull UUID productId,
            @NotNull @DecimalMin("0.000001") @DecimalMax("1000000") @Digits(integer = 10, fraction = 6)
            BigDecimal quantity,
            @NotBlank @Size(max = 32) String unit,
            @PositiveOrZero long unitCostCents
    ) {}

    public record DeliveryRequest(
            @NotNull UUID branchId,
            @NotBlank @Size(max = 160) String supplierName,
            @NotBlank @Size(max = 120) String reference,
            @NotEmpty @Size(max = 100) List<@Valid DeliveryLineRequest> lines
    ) {}

    public record PurchaseOrderLineRequest(
            @NotNull UUID productId,
            @NotNull @DecimalMin("0.000001") @DecimalMax("1000000") @Digits(integer = 10, fraction = 6)
            BigDecimal quantity,
            @PositiveOrZero Long unitCostCents
    ) {}

    public record CreatePurchaseOrderRequest(
            @NotNull UUID branchId,
            @NotBlank @Size(max = 160) String supplierName,
            @NotEmpty @Size(max = 100) List<@Valid PurchaseOrderLineRequest> lines
    ) {}

    public record PurchaseOrderReceiptLineRequest(
            @NotNull UUID orderLineId,
            @NotNull @DecimalMin("0.000001") @DecimalMax("1000000") @Digits(integer = 10, fraction = 6)
            BigDecimal quantity,
            @PositiveOrZero long unitCostCents
    ) {}

    public record ReceivePurchaseOrderRequest(
            @NotNull UUID branchId,
            @NotBlank @Size(max = 120) String supplierReference,
            @NotEmpty @Size(max = 100) List<@Valid PurchaseOrderReceiptLineRequest> lines
    ) {}
}
