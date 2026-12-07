const baseUrl = process.env.BASE_URL || 'http://127.0.0.1:4173';

async function main() {
  const routes = [
    '/',
    '/sw.js',
    '/src/css/styles.css',
    '/src/js/idb.js',
    '/src/js/sync-engine.js',
    '/src/js/views.js',
    '/src/js/app.js',
    '/api/health',
    '/api/bootstrap'
  ];

  for (const route of routes) {
    const res = await fetch(baseUrl + route);
    if (res.status !== 200) {
      throw new Error(`Route ${route} returned ${res.status}`);
    }
    console.log(`OK ${res.status} ${route}`);
  }
  console.log('All StateSync Web routes verified.');
}

main().catch(err => {
  console.error(err.message);
  process.exit(1);
});
