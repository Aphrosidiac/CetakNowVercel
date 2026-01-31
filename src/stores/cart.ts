import { defineStore } from "pinia";
import { usePosSettingsStore } from "./posSettings";

// Fallback UUID generator for browsers that don't support crypto.randomUUID
function generateUUID(): string {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
    }
    // Fallback for older browsers
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

export interface CartItemDesign {
    json: string;
    thumbnail: string;
    notes?: string;
}

export interface CartItem {
    id: string; // Unique cart item ID
    product_id: string;
    product_name: string;
    product_sku: string | null;
    quantity: number;
    unit_price: number;
    discount_type: "percentage" | "fixed";
    discount_value: number;
    discount_amount: number;
    line_total: number;
    designs?: CartItemDesign[]; // Product-specific designs/pages
}

export interface CartDiscount {
    type: "percentage" | "fixed";
    value: number;
    amount: number;
}

interface CartState {
    items: CartItem[];
    customer_id: string | null;
    customer_name: string | null;
    cashier_id: string | null;
    cashier_name: string | null;
    discount: CartDiscount;
    notes: string;
    held_carts: HeldCart[];
}

export interface HeldCart {
    id: string;
    name: string;
    items: CartItem[];
    customer_id: string | null;
    customer_name: string | null;
    discount: CartDiscount;
    notes: string;
    held_at: string;
}

const CASHIER_STORAGE_KEY = 'pos_cashier';

function loadCashierFromStorage(): { id: string | null; name: string | null } {
    try {
        const stored = localStorage.getItem(CASHIER_STORAGE_KEY);
        if (stored) {
            return JSON.parse(stored);
        }
    } catch (e) {
        console.error('Failed to load cashier from storage:', e);
    }
    return { id: null, name: null };
}

function saveCashierToStorage(id: string | null, name: string | null) {
    try {
        localStorage.setItem(CASHIER_STORAGE_KEY, JSON.stringify({ id, name }));
    } catch (e) {
        console.error('Failed to save cashier to storage:', e);
    }
}

export const useCartStore = defineStore("cart", {
    state: (): CartState => {
        const savedCashier = loadCashierFromStorage();
        return {
            items: [],
            customer_id: null,
            customer_name: null,
            cashier_id: savedCashier.id,
            cashier_name: savedCashier.name,
            discount: {
                type: "fixed",
                value: 0,
                amount: 0,
            },
            notes: "",
            held_carts: [],
        };
    },

    getters: {
        itemCount: (state) => state.items.reduce((sum, item) => sum + item.quantity, 0),
        
        subtotal: (state) => state.items.reduce((sum, item) => sum + item.line_total, 0),
        
        discountAmount(state): number {
            const subtotal = this.subtotal;
            if (state.discount.type === "percentage") {
                return subtotal * (state.discount.value / 100);
            }
            return Math.min(state.discount.value, subtotal);
        },
        
        subtotalAfterDiscount(): number {
            return this.subtotal - this.discountAmount;
        },
        
        taxAmount(): number {
            const posSettings = usePosSettingsStore();
            return posSettings.calculateTax(this.subtotalAfterDiscount);
        },
        
        total(): number {
            return this.subtotalAfterDiscount + this.taxAmount;
        },
        
        isEmpty: (state) => state.items.length === 0,
    },

    actions: {
        addItem(product: {
            id: string;
            name: string;
            sku: string | null;
            price: number;
        }, quantity: number = 1) {
            const existingItem = this.items.find(item => item.product_id === product.id);
            
            if (existingItem) {
                existingItem.quantity += quantity;
                this.recalculateItemTotal(existingItem);
            } else {
                const newItem: CartItem = {
                    id: generateUUID(),
                    product_id: product.id,
                    product_name: product.name,
                    product_sku: product.sku,
                    quantity,
                    unit_price: product.price,
                    discount_type: "fixed",
                    discount_value: 0,
                    discount_amount: 0,
                    line_total: product.price * quantity,
                };
                this.items.push(newItem);
            }
        },

        updateItemQuantity(itemId: string, quantity: number) {
            const item = this.items.find(i => i.id === itemId);
            if (item) {
                if (quantity <= 0) {
                    this.removeItem(itemId);
                } else {
                    item.quantity = quantity;
                    this.recalculateItemTotal(item);
                }
            }
        },

        removeItem(itemId: string) {
            const index = this.items.findIndex(i => i.id === itemId);
            if (index !== -1) {
                this.items.splice(index, 1);
            }
        },

        setItemDiscount(itemId: string, type: "percentage" | "fixed", value: number) {
            const item = this.items.find(i => i.id === itemId);
            if (item) {
                item.discount_type = type;
                item.discount_value = value;
                this.recalculateItemTotal(item);
            }
        },

        // Add a design/page to a specific cart item
        addItemDesign(itemId: string, design: CartItemDesign) {
            const item = this.items.find(i => i.id === itemId);
            if (item) {
                if (!item.designs) {
                    item.designs = [];
                }
                item.designs.push(design);
            }
        },

        // Update a design for a specific cart item
        updateItemDesign(itemId: string, designIndex: number, design: CartItemDesign) {
            const item = this.items.find(i => i.id === itemId);
            if (item && item.designs && item.designs[designIndex]) {
                item.designs[designIndex] = design;
            }
        },

        // Remove a design from a specific cart item
        removeItemDesign(itemId: string, designIndex: number) {
            const item = this.items.find(i => i.id === itemId);
            if (item && item.designs) {
                item.designs.splice(designIndex, 1);
            }
        },

        // Get total design count for an item
        getItemDesignCount(itemId: string): number {
            const item = this.items.find(i => i.id === itemId);
            return item?.designs?.length || 0;
        },

        recalculateItemTotal(item: CartItem) {
            const grossTotal = item.unit_price * item.quantity;
            if (item.discount_type === "percentage") {
                item.discount_amount = grossTotal * (item.discount_value / 100);
            } else {
                item.discount_amount = Math.min(item.discount_value, grossTotal);
            }
            item.line_total = grossTotal - item.discount_amount;
        },

        setCartDiscount(type: "percentage" | "fixed", value: number) {
            this.discount.type = type;
            this.discount.value = value;
            // Amount is calculated in getter
        },

        setCustomer(customerId: string | null, customerName: string | null) {
            this.customer_id = customerId;
            this.customer_name = customerName;
        },

        setCashier(cashierId: string | null, cashierName: string | null) {
            this.cashier_id = cashierId;
            this.cashier_name = cashierName;
            saveCashierToStorage(cashierId, cashierName);
        },

        setNotes(notes: string) {
            this.notes = notes;
        },

        clearCart() {
            this.items = [];
            this.customer_id = null;
            this.customer_name = null;
            this.discount = { type: "fixed", value: 0, amount: 0 };
            this.notes = "";
        },

        // Hold current cart for later
        holdCart(name: string) {
            if (this.items.length === 0) return;

            const heldCart: HeldCart = {
                id: generateUUID(),
                name: name || `Cart ${this.held_carts.length + 1}`,
                items: [...this.items],
                customer_id: this.customer_id,
                customer_name: this.customer_name,
                discount: { ...this.discount },
                notes: this.notes,
                held_at: new Date().toISOString(),
            };

            this.held_carts.push(heldCart);
            this.clearCart();
        },

        // Recall a held cart
        recallCart(cartId: string) {
            const index = this.held_carts.findIndex(c => c.id === cartId);
            if (index !== -1) {
                const cart = this.held_carts[index];
                
                // If current cart has items, hold it first
                if (this.items.length > 0) {
                    this.holdCart("Auto-held");
                }

                this.items = [...cart.items];
                this.customer_id = cart.customer_id;
                this.customer_name = cart.customer_name;
                this.discount = { ...cart.discount };
                this.notes = cart.notes;

                // Remove from held carts
                this.held_carts.splice(index, 1);
            }
        },

        // Delete a held cart without recalling
        deleteHeldCart(cartId: string) {
            const index = this.held_carts.findIndex(c => c.id === cartId);
            if (index !== -1) {
                this.held_carts.splice(index, 1);
            }
        },

        // Get cart data for transaction
        getCartData() {
            const posSettings = usePosSettingsStore();
            return {
                items: this.items,
                customer_id: this.customer_id,
                subtotal: this.subtotal,
                discount_type: this.discount.type,
                discount_value: this.discount.value,
                discount_amount: this.discountAmount,
                tax_rate: posSettings.taxEnabled ? posSettings.taxRate : 0,
                tax_amount: this.taxAmount,
                total_amount: this.total,
                notes: this.notes,
            };
        },
    },
});
