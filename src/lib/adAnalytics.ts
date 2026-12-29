import {
  collection,
  doc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, isFirestoreQuotaExceeded, setFirestoreQuotaExceeded } from './firebase';

export const ADMIN_EMAIL = 'sufhan.arifin979@gmail.com';

export type AdSlotId =
  | 'faunary_partner'
  | 'octa_rise_shopee'
  | 'ad_banner_slot'
  | 'advertise_cta';

export interface AdSlotMeta {
  id: AdSlotId;
  shortName: string;
  reportTitle: string;
  categoryLabel: string;
  destinationLabel: string;
  accentHex: string;
}

export const AD_SLOTS: AdSlotMeta[] = [
  {
    id: 'faunary_partner',
    shortName: 'Faunary.id',
    reportTitle: 'Faunary.id',
    categoryLabel: 'Official Partner',
    destinationLabel: 'faunary.id',
    accentHex: '#10b981',
  },
  {
    id: 'octa_rise_shopee',
    shortName: 'Octa Rise',
    reportTitle: 'Octa Rise Kalsium Reptil 250g',
    categoryLabel: 'Produk Sponsor',
    destinationLabel: 'Shopee',
    accentHex: '#f97316',
  },
  {
    id: 'ad_banner_slot',
    shortName: 'Slot Banner',
    reportTitle: 'Slot Banner Iklan 1200×400',
    categoryLabel: 'Banner Iklan',
    destinationLabel: 'WhatsApp Booking',
    accentHex: '#3b82f6',
  },
  {
    id: 'advertise_cta',
    shortName: 'Pasang Iklan',
    reportTitle: 'Tombol Pasang Iklan',
    categoryLabel: 'CTA Iklan',
    destinationLabel: 'WhatsApp Admin',
    accentHex: '#8b5cf6',
  },
];

export type DateRangePreset = '7d' | '30d' | 'this_month' | 'all';

export interface DailyStatPoint {
  date: string; // YYYY-MM-DD
  impressions: number;
  clicks: number;
}

export interface SlotAnalyticsData {
  slot: AdSlotMeta;
  lifetimeImpressions: number;
  lifetimeClicks: number;
  lastImpressionAt: Date | null;
  lastClickedAt: Date | null;
  daily: DailyStatPoint[];
}

export interface AdAnalyticsSnapshot {
  fetchedAt: Date;
  range: DateRangePreset;
  startDate: string | null;
  endDate: string;
  slots: SlotAnalyticsData[];
}

const CLICK_COOLDOWN_MS = 5000;
const IMPRESSION_STORAGE_PREFIX = 'gfp_ad_imp_';
const CLICK_STORAGE_PREFIX = 'gfp_ad_clk_';

/** Returns YYYY-MM-DD formatted in Asia/Jakarta (WIB) for consistent advertiser reports. */
export function getJakartaDateKey(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
}

function addDaysToKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getRangeBounds(range: DateRangePreset): { startDate: string | null; endDate: string } {
  const today = getJakartaDateKey();
  if (range === '7d') {
    return { startDate: addDaysToKey(today, -6), endDate: today };
  }
  if (range === '30d') {
    return { startDate: addDaysToKey(today, -29), endDate: today };
  }
  if (range === 'this_month') {
    return { startDate: `${today.slice(0, 7)}-01`, endDate: today };
  }
  return { startDate: null, endDate: today };
}

function isNonAdminUser(): boolean {
  const user = auth.currentUser;
  if (!user || !user.email) return false;
  return user.email.toLowerCase() !== ADMIN_EMAIL.toLowerCase();
}

function handleQuotaError(error: unknown) {
  const msg = error instanceof Error ? error.message : String(error);
  const lower = msg.toLowerCase();
  if (lower.includes('quota') || lower.includes('resource-exhausted')) {
    setFirestoreQuotaExceeded(true);
  }
}

function parseTimestamp(value: unknown): Date | null {
  if (!value) return null;
  if (typeof (value as { toDate?: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate();
  }
  if (typeof (value as { seconds?: number }).seconds === 'number') {
    return new Date((value as { seconds: number }).seconds * 1000);
  }
  const d = new Date(value as string | number);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Records a daily-unique impression (max 1 write batch per user/device per day)
 * for all Dashboard ad & partner slots. Silently skips Admin and offline/quota states.
 */
export async function recordDashboardAdImpressions(): Promise<void> {
  if (!isNonAdminUser() || isFirestoreQuotaExceeded) return;

  const today = getJakartaDateKey();
  const storageKey = `${IMPRESSION_STORAGE_PREFIX}${today}`;
  try {
    if (localStorage.getItem(storageKey) === '1') {
      return;
    }
    // Mark optimistically to prevent duplicate writes across rapid re-renders
    localStorage.setItem(storageKey, '1');
  } catch {
    return;
  }

  try {
    const batch = writeBatch(db);
    for (const slot of AD_SLOTS) {
      batch.set(
        doc(db, 'ad_stats', slot.id),
        {
          impressions: increment(1),
          lastImpressionAt: serverTimestamp(),
        },
        { merge: true }
      );
      batch.set(
        doc(db, 'ad_stats', slot.id, 'daily', today),
        {
          date: today,
          impressions: increment(1),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  } catch (error) {
    handleQuotaError(error);
    // Clear flag only on transient failure so a later visit can try again
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore storage errors
    }
  }
}

/**
 * Fire-and-forget click tracker for an ad/partner slot.
 * Excludes Admin, throttles accidental double-clicks for 5s, and never blocks navigation.
 */
export function recordAdClick(slotId: AdSlotId): void {
  if (!isNonAdminUser() || isFirestoreQuotaExceeded) return;

  const now = Date.now();
  const storageKey = `${CLICK_STORAGE_PREFIX}${slotId}`;
  try {
    const last = Number(sessionStorage.getItem(storageKey) || '0');
    if (now - last < CLICK_COOLDOWN_MS) return;
    sessionStorage.setItem(storageKey, String(now));
  } catch {
    // proceed even if sessionStorage is unavailable
  }

  const today = getJakartaDateKey();
  const batch = writeBatch(db);
  batch.set(
    doc(db, 'ad_stats', slotId),
    {
      clicks: increment(1),
      lastClickedAt: serverTimestamp(),
    },
    { merge: true }
  );
  batch.set(
    doc(db, 'ad_stats', slotId, 'daily', today),
    {
      date: today,
      clicks: increment(1),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );

  batch.commit().catch((error) => {
    handleQuotaError(error);
  });
}

// Simple in-memory cache so switching tabs inside Admin Console doesn't re-read Firestore
const analyticsCache = new Map<DateRangePreset, AdAnalyticsSnapshot>();

export function clearAdAnalyticsCache(): void {
  analyticsCache.clear();
}

export async function fetchAdAnalytics(
  range: DateRangePreset,
  forceRefresh = false
): Promise<AdAnalyticsSnapshot> {
  if (!forceRefresh) {
    const cached = analyticsCache.get(range);
    if (cached) return cached;
  }

  const { startDate, endDate } = getRangeBounds(range);

  // 1. Read lifetime summary docs (max 4 docs)
  const summaryMap = new Map<
    string,
    { impressions: number; clicks: number; lastImpressionAt: Date | null; lastClickedAt: Date | null }
  >();

  const summarySnap = await getDocs(collection(db, 'ad_stats'));
  summarySnap.forEach((docSnap) => {
    const d = docSnap.data();
    summaryMap.set(docSnap.id, {
      impressions: typeof d.impressions === 'number' ? d.impressions : 0,
      clicks: typeof d.clicks === 'number' ? d.clicks : 0,
      lastImpressionAt: parseTimestamp(d.lastImpressionAt),
      lastClickedAt: parseTimestamp(d.lastClickedAt),
    });
  });

  // 2. Read bounded daily stats per slot in parallel
  const slots: SlotAnalyticsData[] = await Promise.all(
    AD_SLOTS.map(async (slot) => {
      const summary = summaryMap.get(slot.id);
      const dailyRef = collection(db, 'ad_stats', slot.id, 'daily');
      const dailyQuery = startDate
        ? query(dailyRef, where('date', '>=', startDate), orderBy('date', 'desc'), limit(90))
        : query(dailyRef, orderBy('date', 'desc'), limit(90));

      const dailySnap = await getDocs(dailyQuery);
      const daily: DailyStatPoint[] = [];
      dailySnap.forEach((dSnap) => {
        const data = dSnap.data();
        const date = typeof data.date === 'string' ? data.date : dSnap.id;
        daily.push({
          date,
          impressions: typeof data.impressions === 'number' ? data.impressions : 0,
          clicks: typeof data.clicks === 'number' ? data.clicks : 0,
        });
      });

      daily.sort((a, b) => a.date.localeCompare(b.date));

      return {
        slot,
        lifetimeImpressions: summary?.impressions ?? 0,
        lifetimeClicks: summary?.clicks ?? 0,
        lastImpressionAt: summary?.lastImpressionAt ?? null,
        lastClickedAt: summary?.lastClickedAt ?? null,
        daily,
      };
    })
  );

  const snapshot: AdAnalyticsSnapshot = {
    fetchedAt: new Date(),
    range,
    startDate,
    endDate,
    slots,
  };

  analyticsCache.set(range, snapshot);
  return snapshot;
}

/** Generate continuous YYYY-MM-DD labels for the selected range so bar charts have no missing days. */
export function buildDateSeries(startDate: string | null, endDate: string, dailyLists: DailyStatPoint[][]): string[] {
  if (!startDate) {
    const allDates = new Set<string>();
    for (const list of dailyLists) {
      for (const p of list) allDates.add(p.date);
    }
    const sorted = Array.from(allDates).sort();
    if (sorted.length === 0) return [endDate];
    return sorted;
  }

  const dates: string[] = [];
  let cursor = startDate;
  let guard = 0;
  while (cursor <= endDate && guard < 120) {
    dates.push(cursor);
    cursor = addDaysToKey(cursor, 1);
    guard += 1;
  }
  return dates;
}
