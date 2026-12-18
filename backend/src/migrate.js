require('./db').migrate().then(() => { console.log('schema ready'); process.exit(0); }).catch(e => { console.error(e.message); process.exit(1); });
