"""کمک‌تابع تست‌ها: برای هر سرور تست یک دیتابیس PostgreSQL تازه می‌سازد (pg-mem دیگر پشتیبانی نمی‌شود: RLS لازم است).
پیش‌نیاز: PostgreSQL در دسترس با کاربر دارای CREATEDB؛ آدرس مدیریتی از TEST_PG_ADMIN (پیش‌فرض postgres://ty:ty@127.0.0.1:5432/postgres)."""
import os, subprocess
ADMIN = os.environ.get('TEST_PG_ADMIN', 'postgres://ty:ty@127.0.0.1:5432/postgres')
def fresh_db(name):
    subprocess.run(['psql', ADMIN, '-qc', f'DROP DATABASE IF EXISTS {name} WITH (FORCE)'], check=True)
    subprocess.run(['psql', ADMIN, '-qc', f'CREATE DATABASE {name}'], check=True)
    return ADMIN.rsplit('/', 1)[0] + '/' + name
def pgenv(**kw):
    """env سرور تست؛ نام دیتابیس از PORT ساخته می‌شود تا تست‌ها با هم تداخل نکنند."""
    return dict(os.environ, DATABASE_URL=fresh_db('tye2e_' + str(kw['PORT'])), **kw)
