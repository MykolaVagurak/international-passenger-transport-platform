import crypto from 'crypto';
import { getStore, saveStore } from '../db/storage';
import {
  SeatColor,
  SeatFeature,
  SeatStyle,
  TransferRequest,
  TransferStatus,
  User,
  VehicleType,
} from '../types/models';
import { HttpError } from '../utils/httpError';

const VALID_VEHICLE_TYPES = new Set<VehicleType>([
  'coach',
  'minibus_8plus1',
  'minivan',
]);

const VALID_TRANSFER_STATUSES = new Set<TransferStatus>([
  'pending',
  'confirmed',
  'assigned',
  'completed',
  'cancelled',
]);

const MAX_PASSENGERS_BY_VEHICLE: Record<VehicleType, number> = {
  minivan: 6,
  minibus_8plus1: 8,
  coach: 40,
};

const BASE_PRICE_BY_VEHICLE: Record<VehicleType, number> = {
  minivan: 190,
  minibus_8plus1: 250,
  coach: 540,
};

const LONG_HAUL_CITIES = new Set([
  'берлін',
  'berlin',
  'відень',
  'vienna',
  'прага',
  'prague',
  'бухарест',
  'софія',
  'мюнхен',
  'франкфурт',
]);

const MID_HAUL_CITIES = new Set([
  'варшава',
  'warsaw',
  'познань',
  'брно',
  'острава',
  'київ',
  'одеса',
]);

/**
 * Transparent charter price calculation in EUR:
 * base vehicle charter + distance band + VIP preset supplement + extra luggage + child seat.
 */
export function estimateTransferPrice(params: {
  vehicleType: VehicleType;
  vehiclePreset?: string;
  fromCity: string;
  toCity: string;
  luggageCount: number;
  childSeat: boolean;
}): number {
  const base = BASE_PRICE_BY_VEHICLE[params.vehicleType] ?? 250;
  const fromNorm = params.fromCity.trim().toLowerCase();
  const toNorm = params.toCity.trim().toLowerCase();

  let distanceAddon = 55;
  if (LONG_HAUL_CITIES.has(fromNorm) || LONG_HAUL_CITIES.has(toNorm)) {
    distanceAddon = 145;
  } else if (MID_HAUL_CITIES.has(fromNorm) || MID_HAUL_CITIES.has(toNorm)) {
    distanceAddon = 80;
  }

  const vipAddon = params.vehiclePreset?.toLowerCase().includes('vip') ? 35 : 0;
  const extraLuggage = Math.max(0, params.luggageCount - 6) * 10;
  const childSeatFee = params.childSeat ? 15 : 0;

  return base + distanceAddon + vipAddon + extraLuggage + childSeatFee;
}

function generateTransferCode(existingCodes: Set<string>): string {
  for (let i = 0; i < 20; i++) {
    const code = `TRF-${crypto.randomInt(10000, 99999)}`;
    if (!existingCodes.has(code)) return code;
  }
  return `TRF-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export interface CreateTransferInput {
  passengerName: string;
  phone: string;
  vehicleType: VehicleType;
  vehiclePreset: string;
  fromCity: string;
  fromAddress: string;
  toCity: string;
  toAddress: string;
  departureDate: string;
  departureTime: string;
  passengersCount: number;
  luggageCount: number;
  childSeat: boolean;
  seatStyle?: SeatStyle;
  seatColor?: SeatColor;
  seatFeatures?: SeatFeature[];
  comment?: string;
  actor: User;
}

export function createTransferRequest(input: CreateTransferInput): TransferRequest {
  const passengerName = input.passengerName?.trim();
  const phone = input.phone?.trim();
  const fromCity = input.fromCity?.trim();
  const fromAddress = input.fromAddress?.trim();
  const toCity = input.toCity?.trim();
  const toAddress = input.toAddress?.trim();
  const departureDate = input.departureDate?.trim();
  const departureTime = input.departureTime?.trim();
  const vehicleType = input.vehicleType;
  const passengersCount = Number(input.passengersCount);
  const luggageCount = Number(input.luggageCount ?? 0);

  if (!passengerName || passengerName.length < 2) {
    throw new HttpError(400, 'Вкажіть імʼя контактної особи');
  }
  if (!phone || phone.length < 7) {
    throw new HttpError(400, 'Вкажіть коректний номер телефону');
  }
  if (!VALID_VEHICLE_TYPES.has(vehicleType)) {
    throw new HttpError(400, `Некоректний тип транспорту: ${vehicleType}`);
  }
  if (!fromCity || !fromAddress || !toCity || !toAddress) {
    throw new HttpError(
      400,
      'Заповніть місто та точну адресу подачі й прибуття (від дверей до дверей)'
    );
  }
  if (!departureDate || !departureTime) {
    throw new HttpError(400, 'Вкажіть дату та час подачі транспорту');
  }

  const maxPax = MAX_PASSENGERS_BY_VEHICLE[vehicleType];
  if (!Number.isInteger(passengersCount) || passengersCount < 1 || passengersCount > maxPax) {
    throw new HttpError(
      400,
      `Для обраного транспорту кількість пасажирів має бути від 1 до ${maxPax}`
    );
  }
  if (!Number.isInteger(luggageCount) || luggageCount < 0 || luggageCount > 40) {
    throw new HttpError(400, 'Некоректна кількість одиниць багажу');
  }

  const store = getStore();
  const existingCodes = new Set(store.transfers.map((t) => t.code));
  const vehiclePreset =
    input.vehiclePreset?.trim() ||
    (vehicleType === 'minibus_8plus1'
      ? 'Mercedes-Benz Sprinter 8+1'
      : vehicleType === 'minivan'
      ? 'Мінівен Комфорт (6+1)'
      : 'Туристичний автобус (40+1)');

  const estimatedPrice = estimateTransferPrice({
    vehicleType,
    vehiclePreset,
    fromCity,
    toCity,
    luggageCount,
    childSeat: Boolean(input.childSeat),
  });

  const transfer: TransferRequest = {
    id: `transfer-${crypto.randomUUID().slice(0, 8)}`,
    code: generateTransferCode(existingCodes),
    userId: input.actor.id,
    passengerName,
    phone,
    vehicleType,
    vehiclePreset,
    fromCity,
    fromAddress,
    toCity,
    toAddress,
    departureDate,
    departureTime,
    passengersCount,
    luggageCount,
    childSeat: Boolean(input.childSeat),
    seatStyle: input.seatStyle,
    seatColor: input.seatColor,
    seatFeatures: Array.isArray(input.seatFeatures) ? input.seatFeatures : undefined,
    comment: input.comment?.trim() || '',
    estimatedPrice,
    currency: 'EUR',
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  store.transfers.unshift(transfer);
  saveStore();
  return transfer;
}

function enrichTransfer(transfer: TransferRequest) {
  const store = getStore();
  const assignedDriver = transfer.assignedDriverId
    ? store.users.find((u) => u.id === transfer.assignedDriverId) ?? null
    : null;
  return {
    ...transfer,
    assignedDriverName: assignedDriver?.name,
    assignedDriverPhone: assignedDriver?.phone,
  };
}

export function getUserTransfers(userId: string) {
  return getStore()
    .transfers.filter((t) => t.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(enrichTransfer);
}

export function listAllTransfers(statusFilter?: string) {
  return getStore()
    .transfers.filter((t) => (!statusFilter ? true : t.status === statusFilter))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(enrichTransfer);
}

export function updateTransferStatus(
  transferId: string,
  patch: {
    status?: TransferStatus;
    assignedDriverId?: string | null;
    estimatedPrice?: number;
  }
) {
  const store = getStore();
  const transfer = store.transfers.find((t) => t.id === transferId);
  if (!transfer) {
    throw new HttpError(404, `Заявку на трансфер ${transferId} не знайдено`);
  }

  if (patch.assignedDriverId !== undefined) {
    if (patch.assignedDriverId === null || patch.assignedDriverId === '') {
      transfer.assignedDriverId = undefined;
    } else {
      const driver = store.users.find(
        (u) => u.id === patch.assignedDriverId && u.role === 'driver'
      );
      if (!driver) {
        throw new HttpError(400, `Водія ${patch.assignedDriverId} не знайдено`);
      }
      transfer.assignedDriverId = driver.id;
      if (!patch.status && (transfer.status === 'pending' || transfer.status === 'confirmed')) {
        transfer.status = 'assigned';
      }
    }
  }

  if (patch.status !== undefined) {
    if (!VALID_TRANSFER_STATUSES.has(patch.status)) {
      throw new HttpError(400, `Некоректний статус трансферу: ${patch.status}`);
    }
    transfer.status = patch.status;
  }

  if (patch.estimatedPrice !== undefined && Number(patch.estimatedPrice) > 0) {
    transfer.estimatedPrice = Number(patch.estimatedPrice);
  }

  saveStore();
  return enrichTransfer(transfer);
}
