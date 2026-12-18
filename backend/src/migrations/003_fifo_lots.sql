-- 003: لایه‌های موجودی (FIFO): هر ورود کالا یک لایه با بهای خودش؛ فروش از قدیمی‌ترین لایه کم می‌کند
CREATE TABLE IF NOT EXISTS stock_lots (
  id SERIAL PRIMARY KEY, product_id TEXT NOT NULL, source TEXT NOT NULL,            -- purchase | initial | adjust | return | import | migration | reconcile
  ref TEXT, ts TIMESTAMP NOT NULL DEFAULT now(),
  qty_in NUMERIC(12,3) NOT NULL, qty_left NUMERIC(12,3) NOT NULL CHECK (qty_left >= 0), unit_cost BIGINT NOT NULL DEFAULT 0);   -- unit_cost به ازای «واحد پایه»
CREATE TABLE IF NOT EXISTS lot_consumptions (                                        -- هر ردیف فاکتور از کدام لایه‌ها و با چه بهایی مصرف شد
  id SERIAL PRIMARY KEY, line_id INT NOT NULL REFERENCES invoice_lines(id) ON DELETE CASCADE, lot_id INT REFERENCES stock_lots(id),
  qty NUMERIC(12,3) NOT NULL, unit_cost BIGINT NOT NULL);
SELECT ty_enable_tenant_table('stock_lots');
SELECT ty_enable_tenant_table('lot_consumptions');
ALTER TABLE stock_lots ADD FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, id);
CREATE INDEX IF NOT EXISTS ix_lots_fifo ON stock_lots(tenant_id, product_id, ts, id) WHERE qty_left > 0;
CREATE INDEX IF NOT EXISTS ix_lotc_line ON lot_consumptions(line_id);
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ty_app;                      -- sequenceهای جدول‌های تازه
ALTER TABLE invoice_lines ADD COLUMN IF NOT EXISTS cogs BIGINT NOT NULL DEFAULT 0;   -- بهای تمام‌شدهٔ کل ردیف (جمع لایه‌های مصرف‌شده)
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS returned_amount BIGINT NOT NULL DEFAULT 0;   -- جمع استرداد مرجوعی‌های جزئی

-- داده‌ی موجود: هر کالای دارای موجودی یک لایه با بهای فعلی؛ cogs فاکتورهای قبلی = بها × تعداد (برای هر فروشگاه داخل context خودش؛ با RLS سازگار است)
DO $$ DECLARE t RECORD; BEGIN
  FOR t IN SELECT id FROM tenants LOOP
    PERFORM set_config('app.tenant_id', t.id, true);
    UPDATE invoice_lines SET cogs = ROUND(cost * base_qty) WHERE cogs = 0;
    INSERT INTO stock_lots(product_id, source, ref, qty_in, qty_left, unit_cost) SELECT id, 'migration', 'موجودی قبل از FIFO', stock, stock, cost FROM products WHERE stock > 0;
  END LOOP;
END $$;
