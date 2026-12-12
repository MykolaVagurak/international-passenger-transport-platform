import { getStorePath, resetStore } from './storage';

const data = resetStore();
console.log(
  `[reset-db] Re-seeded ${getStorePath()} (${data.routes.length} routes, ${data.trips.length} trips, ${data.tickets.length} tickets).`
);
