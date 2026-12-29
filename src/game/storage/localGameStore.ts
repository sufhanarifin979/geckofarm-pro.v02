import { getJakartaDayKey } from '../constants/economyConfig';
import { createInitialGameState, GameAction, reduceGameAction } from '../engine/gameReducer';
import { syncMarketState } from '../engine/marketGenerator';
import { applyTimeTicks } from '../engine/timers';
import { GameActionResult, GameSaveState, IntegrityEnvelope } from '../types';
import { IGameRepository } from './gameRepository';
import {
  CURRENT_SCHEMA_VERSION,
  ENVELOPE_FORMAT_VERSION,
  migrateGameState
} from './schemaMigrations';
import { createLocalStorageDriver, IKeyValueStorage } from './storageDriver';

const STORAGE_PREFIX = 'gfs_sim_v1_';
const BACKUP_SUFFIX = '_backup';
const PREF_PREFIX = 'gfs_sim_prefs_v1_';
const LEGACY_ACTIVE_PET_PREFIX = 'gfs_active_pet_';

interface VersionedIntegrityEnvelope extends IntegrityEnvelope {
  envelopeVersion?: number;
  schemaVersion?: number;
}

function sanitizeUid(uid: string): string {
  return (uid || 'guest').replace(/[^a-zA-Z0-9_-]/g, '') || 'guest';
}

function getStorageKey(uid: string): string {
  return `${STORAGE_PREFIX}${sanitizeUid(uid)}`;
}

function getBackupKey(uid: string): string {
  return `${getStorageKey(uid)}${BACKUP_SUFFIX}`;
}

function getPreferenceStorageKey(uid: string): string {
  return `${PREF_PREFIX}${sanitizeUid(uid)}`;
}

/**
 * Lightweight FNV-1a integrity checksum for casual corruption/tamper detection in Phase 1.
 * Note: Client-side localStorage can never be mathematically cheat-proof; server-authoritative
 * persistence will replace this layer in a standalone backend phase.
 */
function computeChecksum(payload: GameSaveState): string {
  const str = JSON.stringify(payload) + '|gfs_v1_integrity_salt';
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export class LocalGameRepository implements IGameRepository {
  public readonly mode = 'local_prototype' as const;
  public lastIntegrityWarning: string | null = null;
  private readonly driver: IKeyValueStorage;
  private writeLockedUids = new Set<string>();

  constructor(driver: IKeyValueStorage = createLocalStorageDriver()) {
    this.driver = driver;
  }

  public getLastWarning(): string | null {
    return this.lastIntegrityWarning;
  }

  private writeEnvelope(uid: string, state: GameSaveState): void {
    if (this.writeLockedUids.has(sanitizeUid(uid))) {
      return;
    }
    const envelope: VersionedIntegrityEnvelope = {
      envelopeVersion: ENVELOPE_FORMAT_VERSION,
      schemaVersion: state.schemaVersion || CURRENT_SCHEMA_VERSION,
      payload: state,
      checksum: computeChecksum(state),
      savedAtMs: Date.now()
    };
    this.driver.setItem(getStorageKey(uid), JSON.stringify(envelope));
  }

  private backupRawPayload(uid: string, raw: string): void {
    this.driver.setItem(getBackupKey(uid), raw);
  }

  async loadState(uid: string, farmName: string): Promise<GameSaveState> {
    this.lastIntegrityWarning = null;
    const safeUid = sanitizeUid(uid);
    this.writeLockedUids.delete(safeUid);
    const key = getStorageKey(uid);
    const nowMs = Date.now();

    let raw: string | null = null;
    try {
      raw = this.driver.getItem(key);
      if (!raw) {
        const fresh = createInitialGameState(uid, farmName, nowMs);
        this.writeEnvelope(uid, fresh);
        return fresh;
      }

      const parsed = JSON.parse(raw) as Partial<VersionedIntegrityEnvelope> & Record<string, any>;
      // Support both envelope-wrapped saves and bare legacy state payloads
      const candidatePayload =
        parsed && typeof parsed === 'object' && 'payload' in parsed && parsed.payload
          ? parsed.payload
          : parsed;
      const hadEnvelopeChecksum =
        Boolean(parsed && typeof parsed === 'object' && 'payload' in parsed && typeof parsed.checksum === 'string');

      const migration = migrateGameState(candidatePayload, uid, farmName, nowMs);
      if (!migration.ok || !migration.state) {
        if (migration.reason === 'future_schema_version') {
          // Protect newer player data: do NOT overwrite storage!
          this.writeLockedUids.add(safeUid);
          this.lastIntegrityWarning = migration.warning || 'Data tersimpan berasal dari versi schema lebih baru.';
          return createInitialGameState(uid, farmName, nowMs);
        }

        // Preserve unmigratable raw payload in backup key before recovering
        this.backupRawPayload(uid, raw);
        this.lastIntegrityWarning = `${migration.warning || 'Data lokal tidak valid.'} Cadangan data lama disimpan sementara dan save baru dibuat.`;
        const fresh = createInitialGameState(uid, farmName, nowMs);
        this.writeEnvelope(uid, fresh);
        return fresh;
      }

      let resolvedState = migration.state;
      let checksumMismatch = false;

      if (hadEnvelopeChecksum && candidatePayload === parsed.payload) {
        const expected = computeChecksum(parsed.payload as GameSaveState);
        if (parsed.checksum !== expected) {
          checksumMismatch = true;
          this.lastIntegrityWarning = 'Terdeteksi perubahan tidak sah atau korupsi pada data lokal prototipe.';
          resolvedState = {
            ...resolvedState,
            economy: {
              ...resolvedState.economy,
              coins: Math.max(0, Math.min(9999999, Math.floor(resolvedState.economy.coins))),
              energy: Math.max(0, Math.min(resolvedState.economy.maxEnergy, Math.floor(resolvedState.economy.energy)))
            }
          };
        }
      }

      const dayKey = getJakartaDayKey(nowMs);
      let synced = applyTimeTicks(resolvedState, nowMs, (s, newDayKey) => {
        const res = syncMarketState(s.market, s.uid, newDayKey, nowMs);
        return res.changed ? { ...s, market: res.market } : s;
      });
      const marketSync = syncMarketState(synced.market, synced.uid, dayKey, nowMs);
      if (marketSync.changed) {
        synced = {
          ...synced,
          market: marketSync.market
        };
      }
      if (
        checksumMismatch ||
        migration.requiresSave ||
        marketSync.changed ||
        synced.revision !== resolvedState.revision ||
        synced.economy.energyDayKey !== resolvedState.economy.energyDayKey
      ) {
        this.writeEnvelope(uid, synced);
      }
      return synced;
    } catch {
      if (raw) {
        this.backupRawPayload(uid, raw);
      }
      this.lastIntegrityWarning = 'Gagal membaca data lokal (format rusak). Cadangan mentah disimpan sementara.';
      const fresh = createInitialGameState(uid, farmName, nowMs);
      this.writeEnvelope(uid, fresh);
      return fresh;
    }
  }

  async executeAction(uid: string, action: GameAction, currentState: GameSaveState): Promise<GameActionResult> {
    if (this.writeLockedUids.has(sanitizeUid(uid))) {
      return {
        ok: false,
        error: 'Penyimpanan dikunci sementara karena data tersimpan menggunakan versi schema lebih baru.',
        message: 'Mode baca-saja.',
        state: currentState
      };
    }
    const result = reduceGameAction(currentState, action, Date.now(), Math.random);
    if (result.ok || action.type === 'SYNC_TIME') {
      this.writeEnvelope(uid, result.state);
    }
    return result;
  }

  exportSaveJson(state: GameSaveState): string {
    return JSON.stringify(
      {
        envelopeVersion: ENVELOPE_FORMAT_VERSION,
        schemaVersion: state.schemaVersion || CURRENT_SCHEMA_VERSION,
        payload: state,
        checksum: computeChecksum(state),
        exportedAt: new Date().toISOString()
      },
      null,
      2
    );
  }

  async resetSave(uid: string, farmName: string): Promise<GameSaveState> {
    this.writeLockedUids.delete(sanitizeUid(uid));
    this.lastIntegrityWarning = null;
    const fresh = createInitialGameState(uid, farmName, Date.now());
    this.writeEnvelope(uid, fresh);
    return fresh;
  }

  getPreference(uid: string, key: string): string | null {
    const prefKey = getPreferenceStorageKey(uid);
    try {
      const raw = this.driver.getItem(prefKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Record<string, string>;
        if (parsed && typeof parsed === 'object' && typeof parsed[key] === 'string') {
          return parsed[key];
        }
      }
      // Backward-compatible read of legacy active pet key (no deletion, non-destructive)
      if (key === 'activePetId') {
        const legacy = this.driver.getItem(`${LEGACY_ACTIVE_PET_PREFIX}${sanitizeUid(uid)}`);
        if (legacy) return legacy;
      }
    } catch {
      // Ignore malformed preference JSON
    }
    return null;
  }

  setPreference(uid: string, key: string, value: string): void {
    const prefKey = getPreferenceStorageKey(uid);
    try {
      const raw = this.driver.getItem(prefKey);
      const existing: Record<string, string> = raw ? JSON.parse(raw) : {};
      const next = { ...(existing && typeof existing === 'object' ? existing : {}), [key]: value };
      this.driver.setItem(prefKey, JSON.stringify(next));
    } catch {
      this.driver.setItem(prefKey, JSON.stringify({ [key]: value }));
    }
  }
}

/**
 * Factory hook to swap storage adapter cleanly in a future server phase
 * without touching gameplay engine or UI components.
 */
export function createGameRepository(driver?: IKeyValueStorage): IGameRepository {
  return new LocalGameRepository(driver);
}
