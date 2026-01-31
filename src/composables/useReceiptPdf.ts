import { usePosSettingsStore } from "@/stores/posSettings";
import type { SalesTransaction } from "@/stores/sales";

export function useReceiptPdf() {
    const posSettings = usePosSettingsStore();

    const generateReceiptHtml = (transaction: SalesTransaction): string => {
        const items = transaction.items || [];
        const payments = transaction.payments || [];

        const itemsHtml = items.map(item => `
            <tr>
                <td style="padding: 4px 0; text-align: left;">
                    ${item.product_name}
                    ${item.quantity > 1 ? `<br><small style="color: #666;">@ ${posSettings.formatCurrency(item.unit_price)} x ${item.quantity}</small>` : ''}
                </td>
                <td style="padding: 4px 0; text-align: right; white-space: nowrap;">
                    ${posSettings.formatCurrency(item.line_total)}
                </td>
            </tr>
        `).join('');

        const paymentsHtml = payments.length > 1 ? payments.map(p => `
            <tr>
                <td style="padding: 2px 0; color: #666;">${p.payment_method.charAt(0).toUpperCase() + p.payment_method.slice(1)}</td>
                <td style="padding: 2px 0; text-align: right;">${posSettings.formatCurrency(p.amount)}</td>
            </tr>
        `).join('') : '';

        const statusBadge = transaction.transaction_status === 'refunded' 
            ? '<div style="text-align: center; padding: 8px; background: #fef3c7; color: #92400e; font-weight: bold; margin: 10px 0;">*** REFUNDED ***</div>'
            : transaction.transaction_status === 'cancelled'
            ? '<div style="text-align: center; padding: 8px; background: #fee2e2; color: #991b1b; font-weight: bold; margin: 10px 0;">*** CANCELLED ***</div>'
            : '';

        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <title>Receipt - ${transaction.transaction_number}</title>
    <style>
        @media print {
            body { margin: 0; padding: 0; }
            .no-print { display: none !important; }
        }
        body {
            font-family: 'Courier New', monospace;
            font-size: 12px;
            line-height: 1.4;
            max-width: 300px;
            margin: 0 auto;
            padding: 20px;
            background: #fff;
        }
        .header {
            text-align: center;
            border-bottom: 1px dashed #000;
            padding-bottom: 10px;
            margin-bottom: 10px;
        }
        .header h1 {
            font-size: 16px;
            margin: 0 0 5px 0;
        }
        .header p {
            margin: 2px 0;
            font-size: 11px;
            color: #333;
        }
        .info {
            margin-bottom: 10px;
            font-size: 11px;
        }
        .info-row {
            display: flex;
            justify-content: space-between;
        }
        table {
            width: 100%;
            border-collapse: collapse;
        }
        .items {
            border-top: 1px dashed #000;
            border-bottom: 1px dashed #000;
            padding: 10px 0;
        }
        .totals {
            padding: 10px 0;
        }
        .totals tr td {
            padding: 3px 0;
        }
        .total-row {
            font-weight: bold;
            font-size: 14px;
            border-top: 1px solid #000;
        }
        .total-row td {
            padding-top: 8px !important;
        }
        .payment-section {
            border-top: 1px dashed #000;
            padding-top: 10px;
            margin-top: 10px;
        }
        .footer {
            text-align: center;
            margin-top: 20px;
            padding-top: 10px;
            border-top: 1px dashed #000;
            font-size: 11px;
        }
        .footer p {
            margin: 5px 0;
        }
        .print-btn {
            display: block;
            width: 100%;
            padding: 10px;
            margin: 20px 0;
            background: #3b82f6;
            color: white;
            border: none;
            border-radius: 5px;
            cursor: pointer;
            font-size: 14px;
        }
        .print-btn:hover {
            background: #2563eb;
        }
    </style>
</head>
<body>
    <button class="print-btn no-print" onclick="window.print()">Print Receipt</button>
    
    <div class="header">
        <h1>${posSettings.receiptHeader}</h1>
        ${posSettings.receiptAddress ? `<p>${posSettings.receiptAddress.replace(/\n/g, '<br>')}</p>` : ''}
        ${posSettings.receiptPhone ? `<p>Tel: ${posSettings.receiptPhone}</p>` : ''}
    </div>

    ${statusBadge}

    <div class="info">
        <div class="info-row">
            <span>Receipt #:</span>
            <span>${transaction.transaction_number}</span>
        </div>
        <div class="info-row">
            <span>Date:</span>
            <span>${new Date(transaction.created_at).toLocaleDateString('en-MY')}</span>
        </div>
        <div class="info-row">
            <span>Time:</span>
            <span>${new Date(transaction.created_at).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit' })}</span>
        </div>
        ${transaction.customer ? `
        <div class="info-row">
            <span>Customer:</span>
            <span>${transaction.customer.company_name}</span>
        </div>
        ` : ''}
        ${transaction.cashier ? `
        <div class="info-row">
            <span>Cashier:</span>
            <span>${transaction.cashier.first_name}</span>
        </div>
        ` : ''}
    </div>

    <div class="items">
        <table>
            <tbody>
                ${itemsHtml}
            </tbody>
        </table>
    </div>

    <div class="totals">
        <table>
            <tbody>
                <tr>
                    <td>Subtotal</td>
                    <td style="text-align: right;">${posSettings.formatCurrency(transaction.subtotal)}</td>
                </tr>
                ${transaction.discount_amount > 0 ? `
                <tr>
                    <td>Discount</td>
                    <td style="text-align: right; color: #dc2626;">-${posSettings.formatCurrency(transaction.discount_amount)}</td>
                </tr>
                ` : ''}
                ${transaction.tax_amount > 0 ? `
                <tr>
                    <td>${posSettings.taxName} (${transaction.tax_rate}%)</td>
                    <td style="text-align: right;">${posSettings.formatCurrency(transaction.tax_amount)}</td>
                </tr>
                ` : ''}
                <tr class="total-row">
                    <td>TOTAL</td>
                    <td style="text-align: right;">${posSettings.formatCurrency(transaction.total_amount)}</td>
                </tr>
            </tbody>
        </table>
    </div>

    <div class="payment-section">
        <table>
            <tbody>
                <tr>
                    <td style="font-weight: bold;">Payment Method</td>
                    <td style="text-align: right; font-weight: bold;">${transaction.payment_method.charAt(0).toUpperCase() + transaction.payment_method.slice(1)}</td>
                </tr>
                ${paymentsHtml}
                <tr>
                    <td>Amount Paid</td>
                    <td style="text-align: right;">${posSettings.formatCurrency(transaction.amount_paid)}</td>
                </tr>
                ${transaction.change_amount > 0 ? `
                <tr>
                    <td>Change</td>
                    <td style="text-align: right;">${posSettings.formatCurrency(transaction.change_amount)}</td>
                </tr>
                ` : ''}
            </tbody>
        </table>
    </div>

    <div class="footer">
        <p>${posSettings.receiptFooter}</p>
        <p style="margin-top: 15px; font-size: 10px; color: #666;">
            ${transaction.transaction_number}
        </p>
    </div>

    <button class="print-btn no-print" onclick="window.close()">Close</button>
</body>
</html>
        `;
    };

    const openReceiptWindow = (transaction: SalesTransaction) => {
        const html = generateReceiptHtml(transaction);
        const printWindow = window.open('', '_blank', 'width=400,height=600');
        if (printWindow) {
            printWindow.document.write(html);
            printWindow.document.close();
        }
    };

    const downloadReceiptPdf = async (transaction: SalesTransaction) => {
        // For PDF generation, we'll use the browser's print-to-PDF functionality
        // This opens the receipt in a new window where user can print or save as PDF
        openReceiptWindow(transaction);
    };

    return {
        generateReceiptHtml,
        openReceiptWindow,
        downloadReceiptPdf,
    };
}
