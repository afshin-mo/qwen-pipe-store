/* رمزنگاری کلیدهای API (AES-256-GCM). کلید از SECRETS_KEY (یا JWT_SECRET) و شناسهٔ فروشگاه مشتق می‌شود تا کلید یک فروشگاه برای دیگری بی‌معنی باشد. */
const crypto = require('crypto');
const master = () => process.env.SECRETS_KEY || process.env.JWT_SECRET || 'dev-secret';
const keyFor = tid => crypto.scryptSync(master(), 'ty-secret|' + tid, 32);
const seal = (tid, text) => { const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', keyFor(tid), iv), enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]); return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), enc.toString('base64')].join('.'); };
const open = (tid, blob) => { try { const [v, iv, tag, enc] = String(blob).split('.'); if (v !== 'v1') return null; const d = crypto.createDecipheriv('aes-256-gcm', keyFor(tid), Buffer.from(iv, 'base64')); d.setAuthTag(Buffer.from(tag, 'base64')); return Buffer.concat([d.update(Buffer.from(enc, 'base64')), d.final()]).toString('utf8'); } catch { return null; } };
module.exports = { seal, open };
