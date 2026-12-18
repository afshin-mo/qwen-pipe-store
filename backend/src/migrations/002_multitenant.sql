-- 002: چندمستاجری (SaaS) — جداسازی داده‌ی فروشگاه‌ها با tenant_id + Row-Level Security
CREATE TABLE IF NOT EXISTS tenants (
  id TEXT PRIMARY KEY, slug TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',            -- active | suspended
  plan TEXT NOT NULL DEFAULT 'starter', features TEXT NOT NULL DEFAULT '{}',
  created_at TIMESTAMP NOT NULL DEFAULT now(), expires_at TIMESTAMP);
CREATE TABLE IF NOT EXISTS super_admins (id TEXT PRIMARY KEY, username TEXT UNIQUE NOT NULL, name TEXT NOT NULL, pass_hash TEXT NOT NULL, tv INT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS platform_audit (id SERIAL PRIMARY KEY, ts TIMESTAMP NOT NULL DEFAULT now(), actor TEXT, action TEXT NOT NULL, tenant_id TEXT, detail TEXT);

-- فروشگاه فعلی (قبل از SaaS) = فروشگاه پیش‌فرض با همهٔ قابلیت‌ها
INSERT INTO tenants(id, slug, name, plan, features)
VALUES ('t-default', 'default', COALESCE((SELECT data::json->>'storeName' FROM settings WHERE id = 1), 'فروشگاه'), 'business', '{"audit":true,"excel":true,"club":true,"sms":true,"branding":true,"reports_pro":true}')
ON CONFLICT (id) DO NOTHING;

-- نقش بدون‌امتیاز؛ برنامه در هر تراکنش SET LOCAL ROLE ty_app می‌کند تا RLS اعمال شود (superuser همیشه RLS را دور می‌زند)
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ty_app') THEN CREATE ROLE ty_app NOLOGIN; END IF; END $$;
DO $$ BEGIN EXECUTE format('GRANT ty_app TO %I', current_user); EXCEPTION WHEN others THEN NULL; END $$;
GRANT USAGE ON SCHEMA public TO ty_app;

-- تابع کمکی: هر جدول فروشگاهی جدید در مهاجرت‌های بعدی فقط SELECT ty_enable_tenant_table('نام') را صدا بزند
CREATE OR REPLACE FUNCTION ty_enable_tenant_table(t TEXT) RETURNS void AS $$
BEGIN
  EXECUTE format('ALTER TABLE %I ADD COLUMN IF NOT EXISTS tenant_id TEXT NOT NULL DEFAULT ''t-default''', t);
  EXECUTE format('ALTER TABLE %I ALTER COLUMN tenant_id SET DEFAULT NULLIF(current_setting(''app.tenant_id'', true), '''')', t);   -- بدون context مقدار NULL → خطای NOT NULL (پیش‌فرض بسته؛ مقدار خالیِ باقی‌مانده در اتصال هم NULL حساب می‌شود)
  EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  EXECUTE format('ALTER TABLE %I FORCE ROW LEVEL SECURITY', t);
  EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON %I', t);
  EXECUTE format('CREATE POLICY tenant_isolation ON %I USING (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), '''')) WITH CHECK (tenant_id = NULLIF(current_setting(''app.tenant_id'', true), ''''))', t);
  EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON %I TO ty_app', t);
  EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON %I(tenant_id)', 'ix_' || t || '_tenant', t);
END $$ LANGUAGE plpgsql;

SELECT ty_enable_tenant_table(t) FROM unnest(ARRAY['users','categories','settings','counters','customers','suppliers','products','invoices','invoice_lines','stock_movements','purchases','purchase_lines','checks','payments','expenses','audit_log']) t;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ty_app;

-- کلیدهای اصلی/یکتا per-tenant (شناسه‌ها را رابط می‌سازد؛ دو فروشگاه می‌توانند p-1 و کد کالای یکسان داشته باشند)
ALTER TABLE categories DROP CONSTRAINT categories_pkey CASCADE;   ALTER TABLE categories ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE users DROP CONSTRAINT users_pkey CASCADE;             ALTER TABLE users ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE customers DROP CONSTRAINT customers_pkey CASCADE;     ALTER TABLE customers ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE suppliers DROP CONSTRAINT suppliers_pkey CASCADE;     ALTER TABLE suppliers ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE products DROP CONSTRAINT products_pkey CASCADE;       ALTER TABLE products ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE invoices DROP CONSTRAINT invoices_pkey CASCADE;       ALTER TABLE invoices ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE purchases DROP CONSTRAINT purchases_pkey CASCADE;     ALTER TABLE purchases ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE checks DROP CONSTRAINT checks_pkey CASCADE;           ALTER TABLE checks ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE payments DROP CONSTRAINT payments_pkey CASCADE;       ALTER TABLE payments ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE expenses DROP CONSTRAINT expenses_pkey CASCADE;       ALTER TABLE expenses ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE settings DROP CONSTRAINT settings_pkey CASCADE;       ALTER TABLE settings ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE counters DROP CONSTRAINT counters_pkey CASCADE;       ALTER TABLE counters ADD PRIMARY KEY (tenant_id, name);
ALTER TABLE users DROP CONSTRAINT users_username_key;             ALTER TABLE users ADD UNIQUE (tenant_id, username);
ALTER TABLE products DROP CONSTRAINT products_code_key;           ALTER TABLE products ADD UNIQUE (tenant_id, code);
ALTER TABLE invoices DROP CONSTRAINT invoices_no_key;             ALTER TABLE invoices ADD UNIQUE (tenant_id, no);

-- کلید خارجی ترکیبی: ارجاع هرگز از مرز فروشگاه عبور نمی‌کند
ALTER TABLE products ADD FOREIGN KEY (tenant_id, cat_id) REFERENCES categories(tenant_id, id);
ALTER TABLE invoices ADD FOREIGN KEY (tenant_id, customer_id) REFERENCES customers(tenant_id, id);
ALTER TABLE invoices ADD FOREIGN KEY (tenant_id, user_id) REFERENCES users(tenant_id, id);
ALTER TABLE invoice_lines ADD FOREIGN KEY (tenant_id, invoice_id) REFERENCES invoices(tenant_id, id) ON DELETE CASCADE;
ALTER TABLE invoice_lines ADD FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, id);
ALTER TABLE stock_movements ADD FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, id);
ALTER TABLE purchases ADD FOREIGN KEY (tenant_id, supplier_id) REFERENCES suppliers(tenant_id, id);
ALTER TABLE purchase_lines ADD FOREIGN KEY (tenant_id, purchase_id) REFERENCES purchases(tenant_id, id) ON DELETE CASCADE;
ALTER TABLE purchase_lines ADD FOREIGN KEY (tenant_id, product_id) REFERENCES products(tenant_id, id);
ALTER TABLE users ADD COLUMN IF NOT EXISTS tv INT NOT NULL DEFAULT 0;
