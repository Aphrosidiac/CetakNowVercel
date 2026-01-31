-- Add transaction_item_id column to order_designs for product-specific designs
ALTER TABLE order_designs 
ADD COLUMN IF NOT EXISTS transaction_item_id UUID REFERENCES sales_transaction_items(id) ON DELETE CASCADE;

-- Index for faster lookups by transaction item
CREATE INDEX IF NOT EXISTS idx_order_designs_transaction_item ON order_designs(transaction_item_id);

-- Comment explaining the column
COMMENT ON COLUMN order_designs.transaction_item_id IS 'Links design to specific product in order. NULL means order-level design.';
