const { Store } = require('../server/store');

const store = new Store();
store.resetToSeed();
console.log('Seeded StateSync Web database successfully (data/db.json).');
