import { GameAction } from '../engine/gameReducer';
import { GameActionResult, GameSaveState } from '../types';

/**
 * Abstract repository interface separating Farm Sim UI/Engine from storage backend.
 * - Phase 1: LocalGameRepository (isolated localStorage with checksum envelope).
 * - Phase 2: ServerApiGameRepository (calls /api/game/state & /api/game/action with Firebase ID Token).
 */
export interface IGameRepository {
  readonly mode: 'local_prototype' | 'server_authoritative';
  loadState(uid: string, farmName: string): Promise<GameSaveState>;
  executeAction(uid: string, action: GameAction, currentState: GameSaveState): Promise<GameActionResult>;
  exportSaveJson(state: GameSaveState): string;
  resetSave(uid: string, farmName: string): Promise<GameSaveState>;
  getLastWarning(): string | null;
  getPreference(uid: string, key: string): string | null;
  setPreference(uid: string, key: string, value: string): void;
}
