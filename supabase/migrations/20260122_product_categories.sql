-- Product Categories Table
CREATE TABLE IF NOT EXISTS product_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    color VARCHAR(20) DEFAULT '#3b82f6',
    sort_order INT DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add category_id to products table
ALTER TABLE products ADD COLUMN IF NOT EXISTS category_id UUID REFERENCES product_categories(id) ON DELETE SET NULL;

-- Enable RLS
ALTER TABLE product_categories ENABLE ROW LEVEL SECURITY;

-- RLS Policies for product_categories
CREATE POLICY "Authenticated users can read product_categories" ON product_categories
    FOR SELECT TO authenticated USING (true);

CREATE POLICY "Authenticated users can insert product_categories" ON product_categories
    FOR INSERT TO authenticated WITH CHECK (true);

CREATE POLICY "Authenticated users can update product_categories" ON product_categories
    FOR UPDATE TO authenticated USING (true);

CREATE POLICY "Authenticated users can delete product_categories" ON product_categories
    FOR DELETE TO authenticated USING (true);

-- Trigger to update updated_at
CREATE TRIGGER update_product_categories_updated_at
    BEFORE UPDATE ON product_categories
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Insert default categories
INSERT INTO product_categories (name, description, color, sort_order) VALUES
    ('Printing Services', 'All printing related services', '#3b82f6', 1),
    ('Design Services', 'Graphic design and artwork services', '#8b5cf6', 2),
    ('Packaging', 'Boxes, bags, and packaging materials', '#f59e0b', 3),
    ('Stationery', 'Business cards, letterheads, envelopes', '#10b981', 4),
    ('Signage', 'Banners, posters, and signs', '#ef4444', 5),
    ('Promotional Items', 'Branded merchandise and giveaways', '#ec4899', 6),
    ('Other', 'Miscellaneous products and services', '#6b7280', 99);
