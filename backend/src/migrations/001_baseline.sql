-- مبالغ: تومان به‌صورت BIGINT | مقدار کالا: NUMERIC(12,3) بر حسب «واحد پایه» (شاخه، عدد، …)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, username TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'cashier', perms TEXT NOT NULL DEFAULT '', last_login TIMESTAMP);
CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT NOT NULL, tone INT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS settings (id INT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL, brand TEXT, size TEXT, cat_id TEXT REFERENCES categories(id),
  unit TEXT NOT NULL, branch NUMERIC(8,2) NOT NULL DEFAULT 0,         -- branch: متر در هر شاخه (۰ = بدون تبدیل)
  stock NUMERIC(12,3) NOT NULL DEFAULT 0 CHECK (stock >= 0), min_stock NUMERIC(12,3) NOT NULL DEFAULT 0,
  cost BIGINT NOT NULL DEFAULT 0, trade BIGINT NOT NULL DEFAULT 0, retail BIGINT NOT NULL DEFAULT 0, location TEXT, active BOOLEAN NOT NULL DEFAULT TRUE);
CREATE TABLE IF NOT EXISTS customers (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, trade TEXT, phone TEXT, disc_pct NUMERIC(5,2) NOT NULL DEFAULT 0,
  debt_limit BIGINT NOT NULL DEFAULT 0, debt BIGINT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS suppliers (id TEXT PRIMARY KEY, name TEXT NOT NULL, kind TEXT, total BIGINT NOT NULL DEFAULT 0, balance BIGINT NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS invoices (
  id TEXT PRIMARY KEY, no TEXT UNIQUE NOT NULL, ts TIMESTAMP NOT NULL DEFAULT now(), customer_id TEXT REFERENCES customers(id), customer_name TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'retail', payment TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'final',
  sub BIGINT NOT NULL, auto_disc BIGINT NOT NULL DEFAULT 0, disc BIGINT NOT NULL DEFAULT 0, vat BIGINT NOT NULL DEFAULT 0, total BIGINT NOT NULL,
  profit BIGINT NOT NULL DEFAULT 0, partial BOOLEAN NOT NULL DEFAULT FALSE, vat_rate NUMERIC(5,2) NOT NULL DEFAULT 0, prints INT NOT NULL DEFAULT 0, check_id TEXT, history TEXT, note TEXT, user_id TEXT REFERENCES users(id));
CREATE TABLE IF NOT EXISTS invoice_lines (
  id SERIAL PRIMARY KEY, invoice_id TEXT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE, product_id TEXT NOT NULL REFERENCES products(id),
  name TEXT NOT NULL, unit TEXT NOT NULL, qty NUMERIC(12,3) NOT NULL, base_qty NUMERIC(12,3) NOT NULL, price BIGINT NOT NULL, cost BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS stock_movements (
  id SERIAL PRIMARY KEY, ts TIMESTAMP NOT NULL DEFAULT now(), product_id TEXT NOT NULL REFERENCES products(id),
  type TEXT NOT NULL, qty NUMERIC(12,3) NOT NULL, ref TEXT, note TEXT, user_id TEXT);
CREATE TABLE IF NOT EXISTS purchases (
  id TEXT PRIMARY KEY, ts TIMESTAMP NOT NULL DEFAULT now(), supplier_id TEXT NOT NULL REFERENCES suppliers(id), pay TEXT NOT NULL, total BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS purchase_lines (
  id SERIAL PRIMARY KEY, purchase_id TEXT NOT NULL REFERENCES purchases(id) ON DELETE CASCADE, product_id TEXT NOT NULL REFERENCES products(id), qty NUMERIC(12,3) NOT NULL, cost BIGINT NOT NULL);
CREATE TABLE IF NOT EXISTS checks (
  id TEXT PRIMARY KEY, direction TEXT NOT NULL, party TEXT NOT NULL, customer_id TEXT, supplier_id TEXT, bank TEXT, sayadi TEXT, amount BIGINT NOT NULL,
  due BIGINT NOT NULL, status TEXT NOT NULL DEFAULT 'pending', invoice_no TEXT, note TEXT, history TEXT);
CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY, ts TIMESTAMP NOT NULL DEFAULT now(), kind TEXT NOT NULL, customer_id TEXT, supplier_id TEXT, amount BIGINT NOT NULL, note TEXT);
CREATE TABLE IF NOT EXISTS expenses (id TEXT PRIMARY KEY, ts TIMESTAMP NOT NULL DEFAULT now(), cat TEXT NOT NULL, amount BIGINT NOT NULL, note TEXT);
CREATE TABLE IF NOT EXISTS counters (name TEXT PRIMARY KEY, val INT NOT NULL);
CREATE INDEX IF NOT EXISTS ix_mov_prod ON stock_movements(product_id, ts);
CREATE INDEX IF NOT EXISTS ix_inv_ts ON invoices(ts);
CREATE INDEX IF NOT EXISTS ix_chk_due ON checks(due, status);

-- مهاجرت افزایشی: نسخهٔ توکن کاربر (با تغییر رمز بالا می‌رود و نشست‌های قبلی باطل می‌شوند)
ALTER TABLE users ADD COLUMN IF NOT EXISTS tv INT NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY, ts TIMESTAMP NOT NULL DEFAULT now(), user_id TEXT, user_name TEXT, action TEXT NOT NULL, entity TEXT, entity_id TEXT, detail TEXT);
CREATE INDEX IF NOT EXISTS ix_audit_ts ON audit_log(ts);
