/* لوگوی هر فروشگاه: فقط PNG/JPEG/WebP (SVG به‌دلیل اسکریپت‌پذیری رد می‌شود)، حداکثر ۳۰۰ کیلوبایت، بررسی امضای فایل. نمایش از طریق dataURL در state */
module.exports = (app, { q, tx, can, feat, wrap, Err, express, audit }) => {
  const MAX = 300 * 1024;
  const SIG = { 'image/png': b => b.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])), 'image/jpeg': b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff, 'image/webp': b => b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP' };
  const get = async () => { const r = (await q('SELECT mime,data FROM branding WHERE id=1')).rows[0]; return r ? `data:${r.mime};base64,${r.data}` : null; };
  module.exports.get = get;
  app.put('/api/branding/logo', can('admin'), feat('branding'), express.json({ limit: '600kb' }), wrap(async (req, res) => {
    const m = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body.dataUrl || ''));
    if (!m) throw new Err('فقط تصویر PNG، JPEG یا WebP پذیرفته می‌شود.');
    const buf = Buffer.from(m[2], 'base64');
    if (buf.length > MAX) throw new Err('حجم لوگو بیشتر از ۳۰۰ کیلوبایت است.');
    if (!SIG[m[1]](buf)) throw new Err('محتوای فایل با نوع تصویر نمی‌خواند.');
    await tx(async c => {
      await c.query('INSERT INTO branding(id,mime,data) VALUES(1,$1,$2) ON CONFLICT (tenant_id,id) DO UPDATE SET mime=EXCLUDED.mime, data=EXCLUDED.data, updated_at=now()', [m[1], m[2]]);
      await audit(c, req.user, 'branding.logo', 'branding', null, { bytes: buf.length });
    });
    res.json({ ok: true });
  }));
  app.delete('/api/branding/logo', can('admin'), feat('branding'), wrap(async (req, res) => { await tx(async c => { await c.query('DELETE FROM branding WHERE id=1'); await audit(c, req.user, 'branding.logo_remove', 'branding', null); }); res.json({ ok: true }); }));
};
