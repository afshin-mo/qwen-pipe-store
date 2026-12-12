const { app, bcrypt } = require('./app'), { q, migrate } = require('./db');
if (process.env.NODE_ENV === 'production') {                 // جلوگیری از اجرای عمومی با رمزهای پیش‌فرض
  const bad = [];
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 24 || /change-me|dev-secret/.test(process.env.JWT_SECRET)) bad.push('JWT_SECRET (حداقل ۲۴ نویسهٔ تصادفی)');
  if (!process.env.ADMIN_PASS || process.env.ADMIN_PASS.length < 8 || process.env.ADMIN_PASS === '1234') bad.push('ADMIN_PASS (حداقل ۸ نویسه، نه 1234)');
  if (!process.env.DATABASE_URL) bad.push('DATABASE_URL');
  if (bad.length) { console.error('تنظیمات ناامن/ناقص برای production: ' + bad.join('، ')); process.exit(1); }
}
(async () => {
  await migrate();
  await q("INSERT INTO counters(name,val) VALUES('invoice',100) ON CONFLICT (name) DO NOTHING");
  if (!(await q('SELECT 1 FROM users LIMIT 1')).rowCount)               // اولین اجرا: کاربر مدیر؛ رمز را فوراً عوض کنید
    await q("INSERT INTO users(id,name,username,pass_hash,role) VALUES('u-admin','مدیر','admin',$1,'admin')", [bcrypt.hashSync(process.env.ADMIN_PASS || '1234', 10)]);
  app.listen(process.env.PORT || 3000, () => console.log('API on :' + (process.env.PORT || 3000)));
  require('./backup').schedule();
})().catch(e => { console.error(e); process.exit(1); });
