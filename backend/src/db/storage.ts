import fs from 'fs';
import path from 'path';
import { DatabaseSchema } from '../types/models';
import { createSeedData } from './seed';

const DATA_DIR = path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

let cache: DatabaseSchema | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeStoreAtomic(data: DatabaseSchema): void {
  ensureDataDir();
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tempPath, STORE_PATH);
}

export function initStore(): DatabaseSchema {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    const seed = createSeedData();
    writeStoreAtomic(seed);
    cache = seed;
    return cache;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseSchema>;
    cache = {
      users: parsed.users ?? [],
      routes: parsed.routes ?? [],
      trips: (parsed.trips ?? []).map((t) => ({
        ...t,
        vehicleType: t.vehicleType ?? 'coach',
        amenities: t.amenities ?? ['wifi', 'ac', 'luggage'],
        seatLayout: {
          ...t.seatLayout,
          cabinTheme: t.seatLayout?.cabinTheme ?? 'classic',
          seatStyle:
            t.seatLayout?.seatStyle ??
            (t.vehicleType === 'minibus_8plus1' ? 'futuristic_3d' : 'standard'),
          seatColor:
            t.seatLayout?.seatColor ??
            (t.vehicleType === 'minibus_8plus1' ? 'cognac' : 'navy'),
          seatFeatures: t.seatLayout?.seatFeatures ?? ['recline', 'usb_c'],
        },
      })),
      tickets: parsed.tickets ?? [],
      cancellations: parsed.cancellations ?? [],
      transfers: parsed.transfers ?? [],
    };
    return cache;
  } catch (err) {
    console.warn('[storage] Failed to parse store.json, re-seeding:', err);
    const seed = createSeedData();
    writeStoreAtomic(seed);
    cache = seed;
    return cache;
  }
}

export function getStore(): DatabaseSchema {
  if (!cache) {
    return initStore();
  }
  return cache;
}

export function saveStore(): void {
  if (!cache) {
    return;
  }
  writeStoreAtomic(cache);
}

export function resetStore(): DatabaseSchema {
  const seed = createSeedData();
  writeStoreAtomic(seed);
  cache = seed;
  return cache;
}

export function getStorePath(): string {
  return STORE_PATH;
}
