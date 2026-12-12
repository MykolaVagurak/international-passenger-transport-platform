import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  Armchair,
  Briefcase,
  CheckCircle2,
  DoorOpen,
  Eraser,
  Eye,
  Hash,
  Layers,
  Minus,
  MousePointerClick,
  Palette,
  Pencil,
  Plus,
  RotateCcw,
  Save,
  Sparkles,
  UtensilsCrossed,
  Wrench,
} from 'lucide-react';
import { api } from '../api/endpoints';
import { CabinMap, SteeringWheelIcon } from '../components/cabin/CabinMap';
import { RouteSegmentPill } from '../components/ui/RouteSegmentPill';
import { SEAT_FEATURE_ICONS } from '../components/ui/SeatFeatureBadges';
import { SeatTile } from '../components/ui/SeatTile';
import { StatusBadge } from '../components/ui/StatusBadge';
import { useAuth } from '../context/AuthContext';
import {
  CabinCell,
  CabinTheme,
  Route,
  SeatColor,
  SeatFeature,
  SeatLayout,
  SeatStyle,
  Trip,
  TripSearchResult,
  VehicleAmenity,
  VehicleType,
} from '../types';
import {
  ALL_SEAT_FEATURES,
  ALL_SEAT_STYLES,
  getSeatColorLabel,
  resolveColorHex,
  resolveEffectiveSeatDesign,
  SEAT_COLOR_PRESETS,
  SEAT_FEATURE_META,
  SEAT_STYLE_META,
} from '../utils/seatCustomization';
import {
  ALL_AMENITIES,
  AMENITY_META,
  CABIN_THEME_META,
  VEHICLE_PRESETS,
  VEHICLE_TYPE_LABELS,
} from '../utils/vehiclePresets';

type EditorTool =
  | 'seat'
  | 'disabled_seat'
  | 'driver'
  | 'aisle'
  | 'table'
  | 'luggage'
  | 'wc'
  | 'door'
  | 'empty';

type DesignScope = 'all' | 'single';

const TOOLS: Array<{
  id: EditorTool;
  label: string;
  hint: string;
  icon: React.ReactNode;
  activeClass: string;
}> = [
  {
    id: 'seat',
    label: 'Крісло (XL)',
    hint: 'Ставить крісло; повторний клік по кріслу перемикає XL',
    icon: <Armchair className="h-4 w-4" />,
    activeClass: 'border-indigo-500 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-200',
  },
  {
    id: 'disabled_seat',
    label: 'Несправне',
    hint: 'Позначає крісло як disabled (недоступне для бронювання)',
    icon: <Wrench className="h-4 w-4" />,
    activeClass: 'border-zinc-500 bg-zinc-100 text-zinc-900 ring-2 ring-zinc-300',
  },
  {
    id: 'driver',
    label: 'Водій',
    hint: 'Місце водія (актуально для 8+1 та мінівенів)',
    icon: <SteeringWheelIcon className="h-4 w-4" />,
    activeClass: 'border-slate-600 bg-slate-100 text-slate-900 ring-2 ring-slate-300',
  },
  {
    id: 'aisle',
    label: 'Прохід',
    hint: 'Коридор між рядами крісел',
    icon: <Minus className="h-4 w-4" />,
    activeClass: 'border-slate-400 bg-slate-100 text-slate-800 ring-2 ring-slate-200',
  },
  {
    id: 'table',
    label: 'Столик',
    hint: 'Столик у салоні',
    icon: <UtensilsCrossed className="h-4 w-4" />,
    activeClass: 'border-amber-400 bg-amber-50 text-amber-800 ring-2 ring-amber-200',
  },
  {
    id: 'luggage',
    label: 'Багаж',
    hint: 'Зона для ручної поклажі / багажу',
    icon: <Briefcase className="h-4 w-4" />,
    activeClass: 'border-slate-500 bg-slate-100 text-slate-800 ring-2 ring-slate-300',
  },
  {
    id: 'wc',
    label: 'WC',
    hint: 'Санвузол у салоні',
    icon: <span className="text-xs font-extrabold">WC</span>,
    activeClass: 'border-cyan-500 bg-cyan-50 text-cyan-800 ring-2 ring-cyan-200',
  },
  {
    id: 'door',
    label: 'Двері',
    hint: 'Вхідні / зсувні двері',
    icon: <DoorOpen className="h-4 w-4" />,
    activeClass: 'border-sky-400 bg-sky-50 text-sky-800 ring-2 ring-sky-200',
  },
  {
    id: 'empty',
    label: 'Очистити',
    hint: 'Порожня клітинка сітки',
    icon: <Eraser className="h-4 w-4" />,
    activeClass: 'border-rose-300 bg-rose-50 text-rose-700 ring-2 ring-rose-200',
  },
];

function getNextSeatNumber(cells: CabinCell[]): number {
  const used = new Set(
    cells
      .filter((c) => c.type === 'seat' && c.seatNumber !== undefined)
      .map((c) => c.seatNumber!)
  );
  let n = 1;
  while (used.has(n)) n++;
  return n;
}

export const CabinLayoutEditorPage: React.FC = () => {
  const { currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const [trips, setTrips] = useState<TripSearchResult[]>([]);
  const [selectedTripId, setSelectedTripId] = useState<string>(
    searchParams.get('tripId') || ''
  );
  const [trip, setTrip] = useState<Trip | null>(null);
  const [route, setRoute] = useState<Route | null>(null);

  const [draftLayout, setDraftLayout] = useState<SeatLayout | null>(null);
  const [draftVehicleType, setDraftVehicleType] = useState<VehicleType>('coach');
  const [draftAmenities, setDraftAmenities] = useState<VehicleAmenity[]>([
    'wifi',
    'ac',
    'usb',
    'luggage',
  ]);
  const [viewMode, setViewMode] = useState<'editor' | 'preview'>('editor');

  // Seat design customization scope: 'all' cabin seats OR 'single' selected seat
  const [designScope, setDesignScope] = useState<DesignScope>('all');
  const [selectedSeatNumber, setSelectedSeatNumber] = useState<number | null>(
    null
  );

  const [activeTool, setActiveTool] = useState<EditorTool>('seat');
  const [disabledReason, setDisabledReason] = useState(
    'Несправне крісло — на технічному обслуговуванні'
  );
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadTripLayout = useCallback(async (tripId: string) => {
    setError(null);
    try {
      const details = await api.getTripDetails(tripId);
      const vt = details.trip.vehicleType ?? 'coach';
      setTrip(details.trip);
      setRoute(details.route);
      setDraftVehicleType(vt);
      setDraftAmenities(details.trip.amenities ?? ['wifi', 'ac', 'luggage']);
      setDraftLayout({
        rows: details.trip.seatLayout.rows,
        cols: details.trip.seatLayout.cols,
        cabinTheme: details.trip.seatLayout.cabinTheme ?? 'classic',
        seatStyle:
          details.trip.seatLayout.seatStyle ??
          (vt === 'minibus_8plus1' ? 'futuristic_3d' : 'standard'),
        seatColor:
          details.trip.seatLayout.seatColor ??
          (vt === 'minibus_8plus1' ? 'cognac' : 'navy'),
        seatFeatures: details.trip.seatLayout.seatFeatures ?? ['recline', 'usb_c'],
        cells: details.trip.seatLayout.cells.map((c) => ({
          ...c,
          seatFeatures: c.seatFeatures ? [...c.seatFeatures] : undefined,
        })),
      });
      setSelectedSeatNumber(null);
      setHasUnsavedChanges(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Не вдалося завантажити схему салону'
      );
    }
  }, []);

  useEffect(() => {
    if (currentUser?.role !== 'dispatcher') return;
    setLoading(true);
    api
      .searchTrips({ includeAll: true })
      .then(async (res) => {
        setTrips(res.trips);
        const initialId =
          searchParams.get('tripId') || res.trips[0]?.trip.id || '';
        if (initialId) {
          setSelectedTripId(initialId);
          await loadTripLayout(initialId);
        }
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : 'Не вдалося завантажити рейси')
      )
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, currentUser?.role]);

  const handleTripSelect = async (newId: string) => {
    setSelectedTripId(newId);
    setSearchParams({ tripId: newId });
    setNotice(null);
    await loadTripLayout(newId);
  };

  const applyPreset = (presetKey: string) => {
    const preset = VEHICLE_PRESETS.find((p) => p.key === presetKey);
    if (!preset) return;
    setError(null);
    setDraftVehicleType(preset.vehicleType);
    setDraftAmenities([...preset.defaultAmenities]);
    setDraftLayout(preset.buildLayout(preset.defaultTheme));
    setSelectedSeatNumber(null);
    setHasUnsavedChanges(true);
    setNotice(
      `Застосовано пресет «${preset.title}» (${VEHICLE_TYPE_LABELS[preset.vehicleType]}). Натисніть «Зберегти схему», щоб зафіксувати зміни на сервері.`
    );
  };

  const handleVehicleTypeChange = (nextType: VehicleType) => {
    if (nextType === draftVehicleType && draftLayout) return;
    const presetKey =
      nextType === 'minibus_8plus1'
        ? 'sprinter_8plus1'
        : nextType === 'minivan'
        ? 'minivan_6plus1'
        : 'coach_40plus1';
    const preset = VEHICLE_PRESETS.find((p) => p.key === presetKey);
    setError(null);
    setDraftVehicleType(nextType);
    setSelectedSeatNumber(null);

    if (preset) {
      const currentTheme = draftLayout?.cabinTheme ?? preset.defaultTheme;
      const nextLayout = preset.buildLayout(currentTheme);
      setDraftLayout(nextLayout);
      setHasUnsavedChanges(true);
      const seatsCount = nextLayout.cells.filter((c) => c.type === 'seat').length;
      setNotice(
        `Формат змінено на «${VEHICLE_TYPE_LABELS[nextType]}» — схему салону автоматично перебудовано (${seatsCount} пасажирських місць).`
      );
    } else {
      setHasUnsavedChanges(true);
    }
  };

  const handleThemeChange = (theme: CabinTheme) => {
    if (!draftLayout) return;
    setDraftLayout({ ...draftLayout, cabinTheme: theme });
    setHasUnsavedChanges(true);
  };

  const toggleAmenity = (amenity: VehicleAmenity) => {
    setDraftAmenities((prev) =>
      prev.includes(amenity)
        ? prev.filter((a) => a !== amenity)
        : [...prev, amenity]
    );
    setHasUnsavedChanges(true);
  };

  // --- Seat Style, Color & Comfort Features Editing ---
  const selectedSeatCell = useMemo(() => {
    if (!draftLayout || selectedSeatNumber === null) return null;
    return (
      draftLayout.cells.find(
        (c) => c.type === 'seat' && c.seatNumber === selectedSeatNumber
      ) ?? null
    );
  }, [draftLayout, selectedSeatNumber]);

  const activeSeatDesignValues = useMemo(() => {
    if (!draftLayout) {
      return {
        seatStyle: 'standard' as SeatStyle,
        seatColor: 'navy' as SeatColor,
        seatFeatures: [] as SeatFeature[],
      };
    }
    const defaults = {
      vehicleType: draftVehicleType,
      seatStyle: draftLayout.seatStyle,
      seatColor: draftLayout.seatColor,
      seatFeatures: draftLayout.seatFeatures,
    };
    if (designScope === 'single' && selectedSeatCell) {
      return resolveEffectiveSeatDesign(selectedSeatCell, defaults);
    }
    return resolveEffectiveSeatDesign({}, defaults);
  }, [draftLayout, draftVehicleType, designScope, selectedSeatCell]);

  const updateSeatDesign = (patch: {
    seatStyle?: SeatStyle;
    seatColor?: SeatColor;
    seatFeatures?: SeatFeature[];
  }) => {
    if (!draftLayout) return;
    setError(null);
    setNotice(null);

    if (designScope === 'single') {
      if (!selectedSeatCell || selectedSeatNumber === null) {
        setError('Оберіть конкретне крісло на схемі салону, щоб змінити його дизайн.');
        return;
      }
      const nextCells = draftLayout.cells.map((c) => {
        if (c.type !== 'seat' || c.seatNumber !== selectedSeatNumber) return c;
        return {
          ...c,
          ...(patch.seatStyle !== undefined ? { seatStyle: patch.seatStyle } : {}),
          ...(patch.seatColor !== undefined ? { seatColor: patch.seatColor } : {}),
          ...(patch.seatFeatures !== undefined
            ? { seatFeatures: [...patch.seatFeatures] }
            : {}),
        };
      });
      setDraftLayout({ ...draftLayout, cells: nextCells });
      setHasUnsavedChanges(true);
      return;
    }

    // Scope === 'all': update cabin defaults
    setDraftLayout({
      ...draftLayout,
      ...(patch.seatStyle !== undefined ? { seatStyle: patch.seatStyle } : {}),
      ...(patch.seatColor !== undefined ? { seatColor: patch.seatColor } : {}),
      ...(patch.seatFeatures !== undefined
        ? { seatFeatures: [...patch.seatFeatures] }
        : {}),
    });
    setHasUnsavedChanges(true);
  };

  const handleToggleSeatFeature = (feat: SeatFeature) => {
    const current = activeSeatDesignValues.seatFeatures;
    const next = current.includes(feat)
      ? current.filter((f) => f !== feat)
      : [...current, feat];
    updateSeatDesign({ seatFeatures: next });
  };

  const handleApplyDesignToAllSeats = () => {
    if (!draftLayout) return;
    const targetStyle = activeSeatDesignValues.seatStyle;
    const targetColor = activeSeatDesignValues.seatColor;
    const targetFeatures = [...activeSeatDesignValues.seatFeatures];

    const unifiedCells = draftLayout.cells.map((c) => {
      if (c.type !== 'seat') return c;
      const copy = { ...c };
      delete copy.seatStyle;
      delete copy.seatColor;
      delete copy.seatFeatures;
      return copy;
    });

    setDraftLayout({
      ...draftLayout,
      seatStyle: targetStyle,
      seatColor: targetColor,
      seatFeatures: targetFeatures,
      cells: unifiedCells,
    });
    setHasUnsavedChanges(true);
    setNotice(
      `Стиль «${SEAT_STYLE_META[targetStyle].label}», колір «${getSeatColorLabel(
        targetColor
      )}» та обрані опції комфорту застосовано до всіх крісел салону!`
    );
  };

  const handleResetSelectedSeatOverrides = () => {
    if (!draftLayout || selectedSeatNumber === null) return;
    const nextCells = draftLayout.cells.map((c) => {
      if (c.type !== 'seat' || c.seatNumber !== selectedSeatNumber) return c;
      const copy = { ...c };
      delete copy.seatStyle;
      delete copy.seatColor;
      delete copy.seatFeatures;
      return copy;
    });
    setDraftLayout({ ...draftLayout, cells: nextCells });
    setHasUnsavedChanges(true);
    setNotice(`Крісло №${selectedSeatNumber} скинуто до загального стилю салону.`);
  };

  const handleResize = (deltaRows: number, deltaCols: number) => {
    if (!draftLayout) return;
    const nextRows = Math.max(4, Math.min(16, draftLayout.rows + deltaRows));
    const nextCols = Math.max(3, Math.min(6, draftLayout.cols + deltaCols));
    if (nextRows === draftLayout.rows && nextCols === draftLayout.cols) return;

    const existingMap = new Map<string, CabinCell>();
    for (const c of draftLayout.cells) {
      if (c.row <= nextRows && c.col <= nextCols) {
        existingMap.set(`${c.row}:${c.col}`, {
          ...c,
          position:
            c.type === 'seat'
              ? c.col === 1 || c.col === nextCols
                ? 'window'
                : 'aisle'
              : c.position,
        });
      }
    }

    const nextCells: CabinCell[] = [];
    const aisleCol = nextCols >= 4 ? Math.ceil(nextCols / 2) : -1;

    for (let r = 1; r <= nextRows; r++) {
      for (let c = 1; c <= nextCols; c++) {
        const key = `${r}:${c}`;
        const existing = existingMap.get(key);
        if (existing) {
          nextCells.push(existing);
        } else if (c === aisleCol) {
          nextCells.push({ row: r, col: c, type: 'aisle', label: 'Прохід' });
        } else {
          nextCells.push({ row: r, col: c, type: 'empty' });
        }
      }
    }

    setDraftLayout({
      ...draftLayout,
      rows: nextRows,
      cols: nextCols,
      cells: nextCells,
    });
    setHasUnsavedChanges(true);
    setNotice(null);
  };

  const stats = useMemo(() => {
    if (!draftLayout) {
      return {
        seats: 0,
        activeSeats: 0,
        disabledSeats: 0,
        drivers: 0,
        tables: 0,
        luggage: 0,
        wc: 0,
      };
    }
    const seats = draftLayout.cells.filter((c) => c.type === 'seat');
    const disabledSeats = seats.filter((c) => c.disabled).length;
    return {
      seats: seats.length,
      activeSeats: seats.length - disabledSeats,
      disabledSeats,
      drivers: draftLayout.cells.filter((c) => c.type === 'driver').length,
      tables: draftLayout.cells.filter((c) => c.type === 'table').length,
      luggage: draftLayout.cells.filter((c) => c.type === 'luggage').length,
      wc: draftLayout.cells.filter((c) => c.type === 'wc').length,
    };
  }, [draftLayout]);

  const handleCellClick = (row: number, col: number) => {
    if (!draftLayout) return;
    setError(null);
    setNotice(null);

    const cells = draftLayout.cells.map((c) => ({ ...c }));
    const idx = cells.findIndex((c) => c.row === row && c.col === col);
    const current = idx >= 0 ? cells[idx] : { row, col, type: 'empty' as const };

    // If user is in Single Seat Design Mode and clicks a seat -> select it for design customization!
    if (designScope === 'single' && current.type === 'seat' && current.seatNumber !== undefined) {
      setSelectedSeatNumber(current.seatNumber);
      return;
    }

    // 8+1 / 6+1 capacity limit guard
    const isAddingNewSeat =
      (activeTool === 'seat' || activeTool === 'disabled_seat') &&
      current.type !== 'seat';
    if (draftVehicleType === 'minibus_8plus1' && isAddingNewSeat && stats.seats >= 8) {
      setError(
        'Для мікроавтобуса формату 8+1 дозволено максимум 8 пасажирських крісел (+ 1 місце водія). Звільніть інше крісло або змініть тип транспорту.'
      );
      return;
    }
    if (draftVehicleType === 'minivan' && isAddingNewSeat && stats.seats >= 6) {
      setError(
        'Для мінівена формату 6+1 дозволено максимум 6 пасажирських крісел (+ 1 місце водія).'
      );
      return;
    }

    let updated: CabinCell;
    const inferredPos =
      col === 1 || col === draftLayout.cols ? 'window' : 'aisle';

    if (activeTool === 'seat') {
      if (current.type === 'seat' && !current.disabled) {
        updated = { ...current, extraLegroom: !current.extraLegroom };
      } else if (current.type === 'seat' && current.disabled) {
        updated = { ...current, disabled: false, disabledReason: undefined };
      } else {
        updated = {
          row,
          col,
          type: 'seat',
          seatNumber: getNextSeatNumber(cells),
          position: inferredPos,
          extraLegroom: false,
          disabled: false,
        };
      }
    } else if (activeTool === 'disabled_seat') {
      if (current.type === 'seat') {
        const nextDisabled = !current.disabled;
        updated = {
          ...current,
          disabled: nextDisabled,
          disabledReason: nextDisabled
            ? disabledReason.trim() || 'Несправне крісло'
            : undefined,
        };
      } else {
        updated = {
          row,
          col,
          type: 'seat',
          seatNumber: getNextSeatNumber(cells),
          position: inferredPos,
          extraLegroom: false,
          disabled: true,
          disabledReason: disabledReason.trim() || 'Несправне крісло',
        };
      }
    } else {
      const labels: Record<string, string | undefined> = {
        driver: 'Водій',
        aisle: 'Прохід',
        table: 'Столик',
        luggage: 'Багаж',
        wc: 'WC',
        door: draftVehicleType === 'minibus_8plus1' ? 'Зсувні двері' : 'Вхід',
        empty: undefined,
      };
      updated = {
        row,
        col,
        type: activeTool,
        label: labels[activeTool],
      };
    }

    if (idx >= 0) {
      cells[idx] = updated;
    } else {
      cells.push(updated);
    }

    setDraftLayout({ ...draftLayout, cells });
    setHasUnsavedChanges(true);
  };

  const handleAutoRenumber = () => {
    if (!draftLayout) return;
    let nextNum = 1;
    const sorted = [...draftLayout.cells].sort(
      (a, b) => a.row - b.row || a.col - b.col
    );
    const renumbered = sorted.map((cell) => {
      if (cell.type !== 'seat') return cell;
      return { ...cell, seatNumber: nextNum++ };
    });
    setDraftLayout({ ...draftLayout, cells: renumbered });
    setSelectedSeatNumber(null);
    setHasUnsavedChanges(true);
    setNotice(
      'Крісла перенумеровано послідовно (1..N). Натисніть «Зберегти схему» для застосування.'
    );
  };

  const handleSave = async () => {
    if (!draftLayout || !selectedTripId) return;
    if (draftVehicleType === 'minibus_8plus1' && stats.seats > 8) {
      setError(
        `Для мікроавтобуса 8+1 дозволено максимум 8 пасажирських крісел (зараз ${stats.seats}).`
      );
      return;
    }

    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateTripLayout(selectedTripId, draftLayout, {
        vehicleType: draftVehicleType,
        amenities: draftAmenities,
      });
      setTrip(res.trip);
      setDraftVehicleType(res.trip.vehicleType ?? 'coach');
      setDraftAmenities(res.trip.amenities ?? []);
      setDraftLayout({
        rows: res.trip.seatLayout.rows,
        cols: res.trip.seatLayout.cols,
        cabinTheme: res.trip.seatLayout.cabinTheme ?? 'classic',
        seatStyle: res.trip.seatLayout.seatStyle,
        seatColor: res.trip.seatLayout.seatColor,
        seatFeatures: res.trip.seatLayout.seatFeatures,
        cells: res.trip.seatLayout.cells.map((c) => ({
          ...c,
          seatFeatures: c.seatFeatures ? [...c.seatFeatures] : undefined,
        })),
      });
      setHasUnsavedChanges(false);
      setNotice(
        'Схему салону, 3D-стиль крісел, кольори оббивки та опції комфорту збережено на сервер!'
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Помилка збереження схеми салону'
      );
    } finally {
      setSaving(false);
    }
  };

  const cellLookup = useMemo(() => {
    const map = new Map<string, CabinCell>();
    if (!draftLayout) return map;
    for (const c of draftLayout.cells) {
      map.set(`${c.row}:${c.col}`, c);
    }
    return map;
  }, [draftLayout]);

  if (currentUser?.role !== 'dispatcher') {
    return (
      <div className="rounded-3xl border border-amber-200 bg-amber-50 p-8 text-center text-sm text-amber-900">
        Перемкніться на роль <strong>«Диспетчер / Перевізник»</strong> у верхньому меню
        для доступу до конструктора схеми салону.
      </div>
    );
  }

  const activeTheme: CabinTheme = draftLayout?.cabinTheme ?? 'classic';
  const isMinibus8Plus1 = draftVehicleType === 'minibus_8plus1';
  const isOverLimit8Plus1 = isMinibus8Plus1 && stats.seats > 8;
  const layoutDesignDefaults = {
    vehicleType: draftVehicleType,
    seatStyle: draftLayout?.seatStyle,
    seatColor: draftLayout?.seatColor,
    seatFeatures: draftLayout?.seatFeatures,
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Візуальний конструктор салону та 3D-дизайну крісел
          </h1>
          <p className="text-sm text-slate-500">
            Налаштовуйте геометрію салону, 3D-стилі та колір оббивки крісел, опції
            комфорту (підігрів, масаж, підніжка) для всього салону або кожного крісла окремо
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasUnsavedChanges && (
            <StatusBadge variant="warning" label="Є незбережені зміни" size="md" />
          )}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode('editor')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'editor'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Pencil className="h-3.5 w-3.5" />
              Редактор
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                viewMode === 'preview'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              Превʼю пасажира
            </button>
          </div>

          <button
            type="button"
            disabled={saving || !selectedTripId}
            onClick={() => loadTripLayout(selectedTripId)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Скинути
          </button>
          <button
            type="button"
            disabled={saving || !draftLayout || isOverLimit8Plus1}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Збереження...' : 'Зберегти схему'}
          </button>
        </div>
      </div>

      {/* Trip Selector & Quick Presets */}
      <section className="space-y-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex-1 min-w-[260px]">
            <label className="mb-1 block text-xs font-semibold text-slate-600">
              Оберіть рейс для редагування салону
            </label>
            <select
              value={selectedTripId}
              onChange={(e) => handleTripSelect(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium focus:border-indigo-500 focus:outline-none"
            >
              {trips.map((t) => (
                <option key={t.trip.id} value={t.trip.id}>
                  [{VEHICLE_TYPE_LABELS[t.trip.vehicleType ?? 'coach']}] {t.route.code} ·{' '}
                  {t.route.name} — {t.trip.busModel} ({t.trip.busPlate})
                </option>
              ))}
            </select>
          </div>

          {trip && route && (
            <div className="flex flex-wrap items-center gap-2">
              <RouteSegmentPill
                fromCity={route.stops[0].city}
                toCity={route.stops[route.stops.length - 1].city}
                fromIndex={0}
                toIndex={route.stops.length - 1}
                totalStops={route.stops.length}
                highlight
              />
              <StatusBadge variant={trip.status} />
            </div>
          )}
        </div>

        {/* Quick Transport Presets */}
        <div className="border-t border-slate-100 pt-3.5">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-700">
            <Sparkles className="h-3.5 w-3.5 text-amber-500" />
            Швидкі пресети компонування транспорту:
          </div>
          <div className="flex flex-wrap gap-2">
            {VEHICLE_PRESETS.filter((p) => p.key !== 'minivan_6plus1').map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() => applyPreset(preset.key)}
                className="inline-flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-left transition hover:border-indigo-300 hover:bg-indigo-50/70"
              >
                <span className="text-xs font-bold text-slate-900">{preset.title}</span>
                <span className="text-[11px] text-slate-500">{preset.subtitle}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
          <span>{notice}</span>
        </div>
      )}

      {loading || !draftLayout ? (
        <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white" />
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left Panel */}
          <aside className="space-y-4 lg:col-span-5">
            {/* NEW: Seat Design & Comfort Panel */}
            <div className="rounded-3xl border-2 border-indigo-200 bg-white p-5 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                  <Sparkles className="h-4 w-4 text-indigo-600" />
                  Дизайн та комфорт крісел (3D)
                </h2>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      setDesignScope('all');
                      setSelectedSeatNumber(null);
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      designScope === 'all'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <Layers className="h-3 w-3" />
                    Весь салон
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDesignScope('single');
                      setViewMode('editor');
                    }}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                      designScope === 'single'
                        ? 'bg-white text-indigo-700 shadow-sm'
                        : 'text-slate-600'
                    }`}
                  >
                    <MousePointerClick className="h-3 w-3" />
                    Окреме крісло
                  </button>
                </div>
              </div>

              {designScope === 'single' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-3 py-2 text-xs">
                  {selectedSeatNumber !== null ? (
                    <>
                      <span className="font-bold text-indigo-900">
                        Обране крісло: №{selectedSeatNumber}
                      </span>
                      <button
                        type="button"
                        onClick={handleResetSelectedSeatOverrides}
                        className="text-[11px] font-semibold text-indigo-700 underline hover:text-indigo-900"
                      >
                        Скинути до стилю салону
                      </button>
                    </>
                  ) : (
                    <span className="text-indigo-800">
                      Клікніть по будь-якому кріслу на схемі праворуч, щоб налаштувати його індивідуально.
                    </span>
                  )}
                </div>
              )}

              {/* 1. Seat Style Selector with Live Mini 3D SeatTile Previews */}
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-600">
                  Стиль крісел
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {ALL_SEAT_STYLES.map((styleKey) => {
                    const meta = SEAT_STYLE_META[styleKey];
                    const selected = activeSeatDesignValues.seatStyle === styleKey;
                    return (
                      <button
                        key={styleKey}
                        type="button"
                        onClick={() => updateSeatDesign({ seatStyle: styleKey })}
                        className={`flex items-center gap-2.5 rounded-2xl border p-2 text-left transition ${
                          selected
                            ? 'border-indigo-500 bg-indigo-50/80 ring-2 ring-indigo-200'
                            : 'border-slate-200 bg-slate-50/50 hover:bg-slate-50'
                        }`}
                      >
                        <div className="pointer-events-none shrink-0">
                          <SeatTile
                            seatNumber={1}
                            state="available"
                            theme={activeTheme}
                            seatStyle={styleKey}
                            seatColor={activeSeatDesignValues.seatColor}
                            seatFeatures={activeSeatDesignValues.seatFeatures.slice(0, 2)}
                            size="sm"
                            interactive={false}
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-slate-900">
                            {meta.label}
                          </div>
                          <div className="line-clamp-2 text-[10px] leading-tight text-slate-500">
                            {meta.description}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Upholstery Color Palette + Custom HEX Picker */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-slate-600">
                  <span>Колір оббивки (шкіра / алькантара)</span>
                  <span className="font-mono text-[11px] text-slate-500">
                    {getSeatColorLabel(activeSeatDesignValues.seatColor)}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {SEAT_COLOR_PRESETS.map((preset) => {
                    const selected = activeSeatDesignValues.seatColor === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        title={`${preset.label} (${preset.finish})`}
                        onClick={() => updateSeatDesign({ seatColor: preset.id })}
                        className={`group flex items-center gap-1.5 rounded-xl border px-2 py-1.5 text-[11px] font-semibold transition ${
                          selected
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-900 ring-2 ring-indigo-200'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="h-4 w-4 rounded-full border border-black/20 shadow-inner"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span>{preset.label.split(' ')[0]}</span>
                      </button>
                    );
                  })}

                  {/* Custom HEX Color Input */}
                  <label
                    title="Обрати довільний HEX-колір оббивки"
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:border-indigo-400"
                  >
                    <input
                      type="color"
                      value={resolveColorHex(activeSeatDesignValues.seatColor)}
                      onChange={(e) => updateSeatDesign({ seatColor: e.target.value })}
                      className="h-4 w-5 cursor-pointer border-0 bg-transparent p-0"
                    />
                    <span>Свій HEX</span>
                  </label>
                </div>
              </div>

              {/* 3. Seat Comfort Features */}
              <div>
                <div className="mb-1.5 text-xs font-semibold text-slate-600">
                  Опції комфорту крісла
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {ALL_SEAT_FEATURES.map((feat) => {
                    const active = activeSeatDesignValues.seatFeatures.includes(feat);
                    return (
                      <button
                        key={feat}
                        type="button"
                        onClick={() => handleToggleSeatFeature(feat)}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                          active
                            ? 'border-indigo-500 bg-indigo-50 text-indigo-800'
                            : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        {SEAT_FEATURE_ICONS[feat]}
                        <span className="truncate">
                          {SEAT_FEATURE_META[feat].shortLabel}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {designScope === 'all' && (
                <button
                  type="button"
                  onClick={handleApplyDesignToAllSeats}
                  className="w-full rounded-xl bg-slate-900 px-3 py-2 text-xs font-bold text-white transition hover:bg-slate-800"
                >
                  Застосувати стиль, колір та опції до всіх крісел салону
                </button>
              )}
            </div>

            {/* Vehicle Type, Cabin Theme & Amenities */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Формат транспорту та тема салону
                </h2>
                {isMinibus8Plus1 && (
                  <StatusBadge
                    variant={isOverLimit8Plus1 ? 'cancelled' : 'confirmed'}
                    label={`Місць 8+1: ${stats.seats} / 8 (+1 водій)`}
                  />
                )}
                {draftVehicleType === 'minivan' && (
                  <StatusBadge
                    variant={stats.seats > 6 ? 'cancelled' : 'confirmed'}
                    label={`Місць 6+1: ${stats.seats} / 6 (+1 водій)`}
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['minibus_8plus1', 'coach', 'minivan'] as VehicleType[]).map((vt) => (
                  <button
                    key={vt}
                    type="button"
                    onClick={() => handleVehicleTypeChange(vt)}
                    className={`rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      draftVehicleType === vt
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-800 ring-2 ring-indigo-100'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {VEHICLE_TYPE_LABELS[vt]}
                  </button>
                ))}
              </div>

              <div className="pt-1">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Palette className="h-3.5 w-3.5 text-indigo-600" />
                  Тема корпусу та інтерʼєру (cabinTheme)
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(['classic', 'vip_dark', 'comfort_blue'] as CabinTheme[]).map(
                    (themeKey) => {
                      const meta = CABIN_THEME_META[themeKey];
                      const selected = activeTheme === themeKey;
                      return (
                        <button
                          key={themeKey}
                          type="button"
                          onClick={() => handleThemeChange(themeKey)}
                          className={`flex flex-col items-start gap-1.5 rounded-xl border p-2 text-left transition ${
                            selected
                              ? 'border-indigo-500 bg-indigo-50/70 ring-2 ring-indigo-200'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`h-3.5 w-full rounded-md border-2 ${meta.swatchClass}`}
                          />
                          <span className="text-[11px] font-bold text-slate-800">
                            {meta.label}
                          </span>
                        </button>
                      );
                    }
                  )}
                </div>
              </div>

              <div className="pt-1">
                <div className="mb-1.5 text-xs font-semibold text-slate-600">
                  Загальні зручності транспорту
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {ALL_AMENITIES.map((am) => {
                    const active = draftAmenities.includes(am);
                    return (
                      <button
                        key={am}
                        type="button"
                        onClick={() => toggleAmenity(am)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                          active
                            ? 'border-indigo-400 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {AMENITY_META[am].shortLabel}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Grid Size & Cell Type Tool Palette */}
            <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">
                  Геометрія сітки та типи клітинок
                </h2>
                <button
                  type="button"
                  onClick={handleAutoRenumber}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <Hash className="h-3 w-3" />
                  1..{stats.seats}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="text-xs font-medium text-slate-500">Ряди</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleResize(-1, 0)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-5 text-center text-sm font-extrabold">
                      {draftLayout.rows}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResize(1, 0)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2">
                  <span className="text-xs font-medium text-slate-500">Колонки</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleResize(0, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-5 text-center text-sm font-extrabold">
                      {draftLayout.cols}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleResize(0, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {TOOLS.map((tool) => {
                  const isActive = designScope === 'all' && activeTool === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => {
                        setDesignScope('all');
                        setSelectedSeatNumber(null);
                        setActiveTool(tool.id);
                        setViewMode('editor');
                      }}
                      title={tool.hint}
                      className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-left text-xs font-semibold transition ${
                        isActive
                          ? tool.activeClass
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {tool.icon}
                      <span className="truncate">{tool.label}</span>
                    </button>
                  );
                })}
              </div>

              {designScope === 'all' && activeTool === 'disabled_seat' && (
                <div className="pt-1">
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Причина несправності (disabledReason)
                  </label>
                  <input
                    type="text"
                    value={disabledReason}
                    onChange={(e) => setDisabledReason(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </aside>

          {/* Right Panel: Live Preview OR Interactive 3D Coordinate Editor */}
          <section className="space-y-4 lg:col-span-7">
            <div className="grid grid-cols-3 gap-2 text-center">
              <StatChip
                label={
                  isMinibus8Plus1
                    ? 'Крісел (макс. 8)'
                    : draftVehicleType === 'minivan'
                    ? 'Крісел (макс. 6)'
                    : 'Активних крісел'
                }
                value={
                  isMinibus8Plus1
                    ? `${stats.seats} / 8`
                    : draftVehicleType === 'minivan'
                    ? `${stats.seats} / 6`
                    : stats.activeSeats
                }
                tone={
                  isOverLimit8Plus1 || (draftVehicleType === 'minivan' && stats.seats > 6)
                    ? 'text-rose-600'
                    : 'text-emerald-700'
                }
              />
              <StatChip label="Несправних" value={stats.disabledSeats} tone="text-zinc-600" />
              <StatChip
                label="Столик / Багаж / WC"
                value={`${stats.tables} / ${stats.luggage} / ${stats.wc}`}
                tone="text-indigo-700"
              />
            </div>

            {viewMode === 'preview' ? (
              <div className="space-y-3">
                <div className="text-center text-xs font-semibold text-slate-500">
                  Живе превʼю очима пасажира (наведіть на крісло, щоб побачити опції комфорту)
                </div>
                <CabinMap
                  rows={draftLayout.rows}
                  cols={draftLayout.cols}
                  cells={draftLayout.cells}
                  mode="preview"
                  cabinTheme={activeTheme}
                  vehicleType={draftVehicleType}
                  amenities={draftAmenities}
                  seatStyle={draftLayout.seatStyle}
                  seatColor={draftLayout.seatColor}
                  seatFeatures={draftLayout.seatFeatures}
                />
              </div>
            ) : (
              <div
                className={`relative mx-auto w-full rounded-t-[3rem] rounded-b-[2rem] border-2 px-4 pt-3 pb-5 shadow-sm sm:px-6 ${
                  draftLayout.cols <= 3 ? 'max-w-[400px]' : 'max-w-[530px]'
                } ${
                  activeTheme === 'vip_dark'
                    ? 'border-amber-500/50 bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900'
                    : activeTheme === 'comfort_blue'
                    ? 'border-sky-400 bg-gradient-to-b from-sky-100 via-sky-50 to-blue-100'
                    : 'border-slate-300 bg-gradient-to-b from-slate-100 via-white to-slate-100'
                }`}
              >
                {/* Windshield header */}
                <div
                  className={`mb-4 flex items-center justify-between rounded-t-[2rem] rounded-b-xl border px-4 py-2.5 text-xs font-semibold ${
                    activeTheme === 'vip_dark'
                      ? 'border-amber-400/40 bg-slate-800 text-amber-200'
                      : activeTheme === 'comfort_blue'
                      ? 'border-sky-300 bg-sky-600 text-white'
                      : 'border-sky-300/80 bg-sky-100/70 text-slate-700'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    <SteeringWheelIcon className="h-4 w-4" />
                    {designScope === 'single'
                      ? 'Клікніть по кріслу для індивідуального дизайну'
                      : `Редактор · ${VEHICLE_TYPE_LABELS[draftVehicleType]}`}
                  </span>
                  <span className="rounded-full bg-black/10 px-2.5 py-0.5 font-mono text-[11px]">
                    {draftLayout.rows} × {draftLayout.cols}
                  </span>
                </div>

                {/* Coordinate CSS Grid */}
                <div className="space-y-2.5">
                  {Array.from({ length: draftLayout.rows }, (_, rIdx) => {
                    const row = rIdx + 1;
                    return (
                      <div key={row} className="flex items-center gap-2">
                        <span
                          className={`w-6 text-right font-mono text-[11px] font-semibold ${
                            activeTheme === 'vip_dark' ? 'text-slate-500' : 'text-slate-400'
                          }`}
                        >
                          R{row}
                        </span>
                        <div
                          className="grid flex-1 gap-2.5"
                          style={{
                            gridTemplateColumns: `repeat(${draftLayout.cols}, minmax(0, 1fr))`,
                          }}
                        >
                          {Array.from({ length: draftLayout.cols }, (_, cIdx) => {
                            const col = cIdx + 1;
                            const cell = cellLookup.get(`${row}:${col}`) ?? {
                              row,
                              col,
                              type: 'empty' as const,
                            };

                            if (cell.type === 'seat') {
                              const effective = resolveEffectiveSeatDesign(
                                cell,
                                layoutDesignDefaults
                              );
                              const isSelectedForDesign =
                                designScope === 'single' &&
                                selectedSeatNumber === cell.seatNumber;

                              return (
                                <SeatTile
                                  key={`${row}:${col}`}
                                  seatNumber={cell.seatNumber ?? 0}
                                  state={
                                    cell.disabled
                                      ? 'disabled'
                                      : isSelectedForDesign
                                      ? 'selected'
                                      : 'available'
                                  }
                                  theme={activeTheme}
                                  seatStyle={effective.seatStyle}
                                  seatColor={effective.seatColor}
                                  seatFeatures={effective.seatFeatures}
                                  extraLegroom={cell.extraLegroom}
                                  subtitle={
                                    cell.disabled
                                      ? 'вимкн.'
                                      : cell.seatStyle || cell.seatColor || cell.seatFeatures
                                      ? 'кастом'
                                      : undefined
                                  }
                                  interactive
                                  onClick={() => handleCellClick(row, col)}
                                />
                              );
                            }

                            return (
                              <button
                                key={`${row}:${col}`}
                                type="button"
                                onClick={() => handleCellClick(row, col)}
                                title={`Координата (${row}, ${col}) — клікніть, щоб змінити`}
                                className={`flex h-[68px] flex-col items-center justify-center rounded-xl border text-[10px] font-semibold transition active:scale-95 ${
                                  cell.type === 'driver'
                                    ? 'border-amber-400/60 bg-slate-800 text-amber-200 hover:bg-slate-700'
                                    : cell.type === 'aisle'
                                    ? activeTheme === 'vip_dark'
                                      ? 'border-slate-700 bg-slate-900/60 text-slate-500 hover:border-amber-400/40'
                                      : 'border-slate-200 bg-slate-50 text-slate-400 hover:border-indigo-300'
                                    : cell.type === 'table'
                                    ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                    : cell.type === 'luggage'
                                    ? 'border-slate-300 bg-slate-200/80 text-slate-700 hover:bg-slate-200'
                                    : cell.type === 'wc'
                                    ? 'border-cyan-300 bg-cyan-50 text-cyan-800 hover:bg-cyan-100'
                                    : cell.type === 'door'
                                    ? 'border-dashed border-sky-400 bg-sky-50 text-sky-700 hover:bg-sky-100'
                                    : activeTheme === 'vip_dark'
                                    ? 'border-dashed border-slate-700 bg-slate-900/40 text-slate-600 hover:border-amber-400/50'
                                    : 'border-dashed border-slate-200 bg-white/80 text-slate-300 hover:border-indigo-300 hover:text-indigo-400'
                                }`}
                              >
                                {cell.type === 'driver' && <SteeringWheelIcon className="h-4 w-4" />}
                                {cell.type === 'table' && <UtensilsCrossed className="h-4 w-4" />}
                                {cell.type === 'luggage' && <Briefcase className="h-4 w-4" />}
                                {cell.type === 'door' && <DoorOpen className="h-4 w-4" />}
                                <span className="mt-0.5 leading-tight">
                                  {cell.type === 'driver'
                                    ? 'Водій'
                                    : cell.type === 'aisle'
                                    ? 'прохід'
                                    : cell.type === 'table'
                                    ? 'Столик'
                                    : cell.type === 'luggage'
                                    ? 'Багаж'
                                    : cell.type === 'wc'
                                    ? 'WC'
                                    : cell.type === 'door'
                                    ? cell.label || 'Двері'
                                    : '+'}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
};

const StatChip: React.FC<{
  label: string;
  value: number | string;
  tone: string;
}> = ({ label, value, tone }) => (
  <div className="rounded-2xl border border-slate-200 bg-white px-2.5 py-3 shadow-sm">
    <div className={`text-lg font-extrabold leading-none ${tone}`}>{value}</div>
    <div className="mt-1 text-[11px] font-medium text-slate-500">{label}</div>
  </div>
);
