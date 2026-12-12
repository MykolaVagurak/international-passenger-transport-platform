import { createApp } from './app';
import { getStorePath, initStore } from './db/storage';
import { startLockCleanupTimer } from './services/seatLock.service';

const PORT = Number(process.env.PORT) || 4000;

const store = initStore();
startLockCleanupTimer(30_000);

const app = createApp();

app.listen(PORT, () => {
  console.log(`========================================================`);
  console.log(`  International Passenger Transport API`);
  console.log(`  URL:     http://localhost:${PORT}/api/health`);
  console.log(`  Storage: ${getStorePath()}`);
  console.log(
    `  Loaded:  ${store.routes.length} routes, ${store.trips.length} trips, ${store.tickets.length} tickets`
  );
  console.log(`========================================================`);
});
