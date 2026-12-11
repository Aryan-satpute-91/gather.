import { createApp } from './app.js';
import { createStore } from './store.js';

const store = createStore();
const app = createApp(store);
const port = Number(process.env.PORT || 4000);
const server = app.listen(port, () => console.log(`Event booking API listening on http://localhost:${port}`));
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => { store.close(); process.exit(0); }));
}
