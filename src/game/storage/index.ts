export type { IGameRepository } from './gameRepository';
export { LocalGameRepository, createGameRepository } from './localGameStore';
export {
  CURRENT_SCHEMA_VERSION,
  MIN_SUPPORTED_SCHEMA_VERSION,
  ENVELOPE_FORMAT_VERSION,
  SCHEMA_MIGRATIONS,
  hasMigratableStateShape,
  migrateGameState
} from './schemaMigrations';
export type { MigrationFn, MigrationResult } from './schemaMigrations';
export {
  createLocalStorageDriver,
  createMemoryStorageDriver
} from './storageDriver';
export type { IKeyValueStorage } from './storageDriver';
