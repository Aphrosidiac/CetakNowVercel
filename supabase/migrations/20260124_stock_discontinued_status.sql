-- Add 'discontinued' to stock_items status CHECK constraint
ALTER TABLE stock_items DROP CONSTRAINT IF EXISTS stock_items_status_check;
ALTER TABLE stock_items ADD CONSTRAINT stock_items_status_check 
  CHECK (status = ANY (ARRAY['available'::text, 'reserved'::text, 'low_stock'::text, 'out_of_stock'::text, 'discontinued'::text]));
