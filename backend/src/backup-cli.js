require('./backup').save('manual').then(n => { console.log(n ? 'saved ' + n : 'BACKUP_DIR خالی است'); process.exit(0); }).catch(e => { console.error(e); process.exit(1); });
