-- Order designs table for storing customer drawings/sketches
CREATE TABLE IF NOT EXISTS order_designs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES sales_transactions(id) ON DELETE CASCADE,
  design_data JSONB NOT NULL,
  thumbnail TEXT,
  notes TEXT,
  created_by UUID,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Index for faster lookups by transaction
CREATE INDEX IF NOT EXISTS idx_order_designs_transaction ON order_designs(transaction_id);

-- Enable RLS
ALTER TABLE order_designs ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Authenticated users can view order designs"
  ON order_designs FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create order designs"
  ON order_designs FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update order designs"
  ON order_designs FOR UPDATE
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can delete order designs"
  ON order_designs FOR DELETE
  TO authenticated
  USING (true);

-- Trigger for updated_at
CREATE OR REPLACE FUNCTION update_order_designs_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER order_designs_updated_at
  BEFORE UPDATE ON order_designs
  FOR EACH ROW
  EXECUTE FUNCTION update_order_designs_updated_at();
