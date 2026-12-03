// Storage service using AsyncStorage
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Mission, Period } from '../types';
import { DateHelpers } from '../utils/dateHelpers';
import { createId } from '../utils/id';
import { serializeMissionDates } from '../utils/missionSerialization';

const MISSIONS_KEY = 'cadrimil_missions';

export const MISSIONS_STORAGE_KEY = MISSIONS_KEY;

export const MISSIONS_CORRUPTED_BACKUP_KEY = 'cadrimil_missions_corrupted_backup';

/**
 * Version of the locally stored missions payload.
 * v1: bare array of serialized missions (legacy, unversioned).
 * v2: envelope with schemaVersion, updatedAt and missions.
 */
export const MISSIONS_SCHEMA_VERSION = 2;

export interface StoredMissionsEnvelope {
    schemaVersion: number;
    updatedAt: string;
    missions: unknown[];
}

type UnknownRecord = Record<string, unknown>;

export interface LoadedMissions {
    missions: Mission[];
    corrupted: boolean;
}

interface ParsedMissions {
    missions: Mission[];
    corrupted: boolean;
    needsRewrite: boolean;
}

// Serializes read-modify-write operations so concurrent saves (for example a
// mission save while the snapshot migration runs) cannot overwrite each other.
let writeQueue: Promise<unknown> = Promise.resolve();

function withStorageLock<T>(operation: () => Promise<T>): Promise<T> {
    const run = writeQueue.then(operation, operation);
    writeQueue = run.then(
        () => undefined,
        () => undefined,
    );
    return run;
}

/**
 * Keeps the unreadable payload under a separate key so a future build (or a
 * manual recovery) can still inspect it. Writes to the missions key stay
 * blocked while the payload is corrupted.
 */
async function quarantineCorruptedPayload(raw: string, reason: string): Promise<void> {
    try {
        // Keep the first recovery copy; a later corruption must not destroy the
        // payload that may still contain the user's missions.
        const existing = await AsyncStorage.getItem(MISSIONS_CORRUPTED_BACKUP_KEY);
        if (existing) return;

        await AsyncStorage.setItem(
            MISSIONS_CORRUPTED_BACKUP_KEY,
            JSON.stringify({ savedAt: new Date().toISOString(), reason, payload: raw }),
        );
    } catch (error) {
        console.error('Could not quarantine corrupted missions payload:', error);
    }
}

function isRecord(value: unknown): value is UnknownRecord {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toDate(value: unknown): Date | null {
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : new Date(value.getTime());
    }

    if (typeof value !== 'string' || value.trim() === '') return null;

    const parsed = DateHelpers.fromISOString(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function toPositiveInteger(value: unknown): number | null {
    const parsed = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;

    if (typeof parsed !== 'number' || !Number.isInteger(parsed) || parsed <= 0) {
        return null;
    }

    return parsed;
}

/**
 * Normalizes a mission loaded from storage. Throws when the stored payload is
 * structurally invalid so callers can protect the original data.
 */
function normalizeMission(value: UnknownRecord): Mission {
    if (!Array.isArray(value.periodos)) {
        throw new Error('Mission has no valid period list');
    }

    // Legacy missions had the individual registration at mission level.
    // They are migrated to the per-period flag on load.
    const legacyMeuGrupo = typeof value.meuGrupo === 'string' ? value.meuGrupo : null;
    const legacyRegistrar = Boolean(value.registrarEmMinhasMissoes) && legacyMeuGrupo !== null;

    const {
        meuGrupo: _legacyMeuGrupo,
        registrarEmMinhasMissoes: _legacyRegistrar,
        ...missionData
    } = value;

    const periodos = value.periodos.map((rawPeriod, index): Period => {
        if (!isRecord(rawPeriod)) {
            throw new Error(`Invalid mission period at index ${index}`);
        }

        const dataInicio = toDate(rawPeriod.dataInicio);
        const dataFim = toDate(rawPeriod.dataFim);
        const quantidadeMilitares = toPositiveInteger(rawPeriod.quantidadeMilitares);

        if (!dataInicio || !dataFim || quantidadeMilitares === null) {
            throw new Error(`Invalid mission period at index ${index}`);
        }

        if (DateHelpers.differenceInDays(dataFim, dataInicio) < 0) {
            throw new Error(`Invalid mission period range at index ${index}`);
        }

        const id =
            typeof rawPeriod.id === 'string' && rawPeriod.id.length > 0 ? rawPeriod.id : createId();

        return {
            ...rawPeriod,
            id,
            dataInicio,
            dataFim,
            quantidadeMilitares,
            contarUltimoDiaInteiro: Boolean(rawPeriod.contarUltimoDiaInteiro),
            registrarEmMinhasMissoes:
                typeof rawPeriod.registrarEmMinhasMissoes === 'boolean'
                    ? rawPeriod.registrarEmMinhasMissoes
                    : legacyRegistrar && rawPeriod.grupo === legacyMeuGrupo,
        } as unknown as Period;
    });

    return {
        ...missionData,
        periodos,
    } as unknown as Mission;
}

function parseStoredPayload(parsed: unknown): {
    missions: unknown[];
    needsRewrite: boolean;
    corrupted: boolean;
} {
    // v1 payloads were a bare array of missions.
    if (Array.isArray(parsed)) {
        return { missions: parsed, needsRewrite: true, corrupted: false };
    }

    if (!isRecord(parsed)) {
        return { missions: [], needsRewrite: false, corrupted: true };
    }

    const version = parsed.schemaVersion;

    if (typeof version !== 'number' || !Number.isInteger(version) || version < 1) {
        return { missions: [], needsRewrite: false, corrupted: true };
    }

    // Never read or rewrite data written by a newer app version: doing so
    // could silently discard fields this build does not understand.
    if (version > MISSIONS_SCHEMA_VERSION) {
        console.error(`Unsupported missions schema version ${version}; keeping storage untouched.`);
        return { missions: [], needsRewrite: false, corrupted: true };
    }

    if (!Array.isArray(parsed.missions)) {
        return { missions: [], needsRewrite: false, corrupted: true };
    }

    return {
        missions: parsed.missions,
        needsRewrite: version < MISSIONS_SCHEMA_VERSION,
        corrupted: false,
    };
}

async function readMissions(): Promise<ParsedMissions> {
    let raw: string | null;

    try {
        raw = await AsyncStorage.getItem(MISSIONS_KEY);
    } catch (error) {
        console.error('Error reading missions:', error);
        return { missions: [], corrupted: true, needsRewrite: false };
    }

    if (!raw) {
        return { missions: [], corrupted: false, needsRewrite: false };
    }

    let parsed: unknown;
    try {
        parsed = JSON.parse(raw);
    } catch (error) {
        console.error('Corrupted missions JSON:', error);
        await quarantineCorruptedPayload(raw, 'invalid_json');
        return { missions: [], corrupted: true, needsRewrite: false };
    }

    const payload = parseStoredPayload(parsed);

    if (payload.corrupted) {
        console.error('Corrupted missions payload');
        await quarantineCorruptedPayload(raw, 'invalid_payload');
        return { missions: [], corrupted: true, needsRewrite: false };
    }

    try {
        return {
            missions: payload.missions.map((item) => {
                if (!isRecord(item)) {
                    throw new Error('Invalid mission record');
                }
                return normalizeMission(item);
            }),
            corrupted: false,
            needsRewrite: payload.needsRewrite,
        };
    } catch (error) {
        console.error('Corrupted missions payload:', error);
        await quarantineCorruptedPayload(raw, 'invalid_mission');
        return { missions: [], corrupted: true, needsRewrite: false };
    }
}

/**
 * Loads all missions with a flag indicating whether the stored payload could
 * be read. Callers can avoid replacing the in-memory list on corruption.
 * A readable legacy payload is migrated to the current envelope in place.
 */
export async function loadMissionsWithStatus(): Promise<LoadedMissions> {
    const parsed = await readMissions();

    if (!parsed.corrupted && parsed.needsRewrite) {
        // Best effort: if the rewrite fails the missions remain readable in
        // memory and the next successful write persists the new envelope.
        await withStorageLock(() => writeMissions(parsed.missions));
    }

    return { missions: parsed.missions, corrupted: parsed.corrupted };
}

/**
 * Runs a read-modify-write cycle under the storage lock. Use this for
 * migrations/bulk updates so a concurrent save cannot be overwritten.
 */
export async function updateMissions(
    mutator: (missions: Mission[]) => { missions: Mission[]; changed: boolean },
): Promise<LoadedMissions> {
    return withStorageLock(async () => {
        const current = await readMissions();

        if (current.corrupted) {
            console.error('Refusing to update corrupted mission storage');
            return { missions: [], corrupted: true };
        }

        const { missions, changed } = mutator(current.missions);

        if (changed || current.needsRewrite) {
            await writeMissions(missions);
        }

        return { missions, corrupted: false };
    });
}

async function writeMissions(missions: Mission[]): Promise<boolean> {
    try {
        const envelope: StoredMissionsEnvelope = {
            schemaVersion: MISSIONS_SCHEMA_VERSION,
            updatedAt: new Date().toISOString(),
            missions: missions.map(serializeMissionDates),
        };

        await AsyncStorage.setItem(MISSIONS_KEY, JSON.stringify(envelope));
        return true;
    } catch (error) {
        console.error('Error saving missions:', error);
        return false;
    }
}

/**
 * Save the whole mission list. Used by migrations and bulk updates.
 * Refuses to overwrite a payload that could not be read.
 */
export async function saveMissions(missions: Mission[]): Promise<boolean> {
    return withStorageLock(async () => {
        const current = await readMissions();

        if (current.corrupted) {
            console.error('Refusing to overwrite corrupted mission storage');
            return false;
        }

        return writeMissions(missions);
    });
}

/**
 * Save or update a mission in AsyncStorage
 */
export async function saveMission(mission: Mission): Promise<boolean> {
    return withStorageLock(async () => {
        const current = await readMissions();

        if (current.corrupted) {
            console.error('Refusing to overwrite corrupted mission storage');
            return false;
        }

        const missions = current.missions;
        const existingIndex = missions.findIndex((m) => m.id === mission.id);

        if (existingIndex > -1) {
            missions[existingIndex] = mission;
        } else {
            missions.push(mission);
        }

        return writeMissions(missions);
    });
}

/**
 * Delete a mission from AsyncStorage
 */
export async function deleteMission(id: string): Promise<boolean> {
    return withStorageLock(async () => {
        const current = await readMissions();

        if (current.corrupted) {
            console.error('Refusing to overwrite corrupted mission storage');
            return false;
        }

        return writeMissions(current.missions.filter((m) => m.id !== id));
    });
}
