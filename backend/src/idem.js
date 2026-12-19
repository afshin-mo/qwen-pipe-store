/* کلید یکتایی درخواست (Idempotency-Key) برای صف آفلاین: اگر درخواست به سرور رسیده ولی پاسخ گم شده باشد، ارسال دوباره فاکتور تکراری نمی‌سازد.
   فقط درخواست‌های POST مالی؛ پاسخ موفق (و خطای قطعی ۴xx) ذخیره و عیناً برگردانده می‌شود. */
module.exports = (app, { q, wrap }) => {
  const key = req => { const k = req.headers['idempotency-key']; return k && /^[\w.-]{8,80}$/.test(k) ? k : null; };
  app.use('/api', (req, res, next) => {
    const k = req.method === 'POST' ? key(req) : null; if (!k) return next();
    q('SELECT status,body FROM idem_keys WHERE key=$1', [k]).then(r => {
      if (r.rows[0]) { res.setHeader('Idempotent-Replay', 'true'); return res.status(r.rows[0].status).type('json').send(r.rows[0].body); }
      const send = res.send.bind(res);
      res.send = body => {                                                              // پاسخ موفق و خطای قطعی ثبت شود؛ ۵۰۰ نه (قابل تلاش مجدد)
        if (res.statusCode < 500 && res.statusCode !== 401 && res.statusCode !== 429) q('INSERT INTO idem_keys(key,status,body) VALUES($1,$2,$3) ON CONFLICT DO NOTHING', [k, res.statusCode, typeof body === 'string' ? body : JSON.stringify(body)]).catch(() => {}).then(() => { if (Math.random() < 0.01) q("DELETE FROM idem_keys WHERE ts < now() - interval '7 days'").catch(() => {}); send(body); });
        else send(body);
        return res;
      };
      next();
    }).catch(next);
  });
};
