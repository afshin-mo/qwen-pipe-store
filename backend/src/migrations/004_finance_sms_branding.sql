-- 004: دسته‌بندی هزینه، برداشت مالک، پیامک (لاگ + کلید رمزنگاری‌شده)، لوگو، کلید یکتایی درخواست (صف آفلاین)، تلفن تأمین‌کننده
CREATE TABLE IF NOT EXISTS expense_categories (id TEXT NOT NULL, name TEXT NOT NULL, sort INT NOT NULL DEFAULT 0);
SELECT ty_enable_tenant_table('expense_categories');
ALTER TABLE expense_categories ADD PRIMARY KEY (tenant_id, id);
ALTER TABLE expense_categories ADD UNIQUE (tenant_id, name);

CREATE TABLE IF NOT EXISTS owner_draws (id TEXT NOT NULL, ts TIMESTAMP NOT NULL DEFAULT now(), amount BIGINT NOT NULL CHECK (amount > 0), note TEXT, user_id TEXT);
SELECT ty_enable_tenant_table('owner_draws');
ALTER TABLE owner_draws ADD PRIMARY KEY (tenant_id, id);

CREATE TABLE IF NOT EXISTS sms_log (id SERIAL PRIMARY KEY, ts TIMESTAMP NOT NULL DEFAULT now(), kind TEXT NOT NULL, recipient TEXT NOT NULL, body TEXT NOT NULL,
  status TEXT NOT NULL, provider TEXT, error TEXT, ref TEXT, user_id TEXT);
SELECT ty_enable_tenant_table('sms_log');
CREATE INDEX IF NOT EXISTS ix_sms_log_ts ON sms_log(tenant_id, ts DESC);

CREATE TABLE IF NOT EXISTS tenant_secrets (key TEXT NOT NULL, value TEXT NOT NULL, updated_at TIMESTAMP NOT NULL DEFAULT now());   -- مقدارها رمزنگاری‌شده‌اند؛ هرگز در پشتیبان/state نمی‌آیند
SELECT ty_enable_tenant_table('tenant_secrets');
ALTER TABLE tenant_secrets ADD PRIMARY KEY (tenant_id, key);

CREATE TABLE IF NOT EXISTS branding (id INT NOT NULL, mime TEXT NOT NULL, data TEXT NOT NULL, updated_at TIMESTAMP NOT NULL DEFAULT now());
SELECT ty_enable_tenant_table('branding');
ALTER TABLE branding ADD PRIMARY KEY (tenant_id, id);

CREATE TABLE IF NOT EXISTS idem_keys (key TEXT NOT NULL, ts TIMESTAMP NOT NULL DEFAULT now(), status INT NOT NULL, body TEXT NOT NULL);
SELECT ty_enable_tenant_table('idem_keys');
ALTER TABLE idem_keys ADD PRIMARY KEY (tenant_id, key);

ALTER TABLE suppliers ADD COLUMN IF NOT EXISTS phone TEXT;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO ty_app;

DO $$ DECLARE t RECORD; BEGIN
  FOR t IN SELECT id FROM tenants LOOP
    PERFORM set_config('app.tenant_id', t.id, true);
    INSERT INTO expense_categories(id, name, sort) SELECT 'xc-' || n, name, n FROM unnest(ARRAY['اجاره','حقوق','حمل و باربری','انرژی و قبوض','تعمیرات','سایر']) WITH ORDINALITY AS u(name, n);
  END LOOP;
END $$;
