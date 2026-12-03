import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Mission } from '../../types';
import { serializeMissionDates } from '../../utils/missionSerialization';
import {
    MISSIONS_CORRUPTED_BACKUP_KEY,
    MISSIONS_SCHEMA_VERSION,
    MISSIONS_STORAGE_KEY,
    deleteMission,
    loadMissionsWithStatus,
    saveMission,
    saveMissions,
    updateMissions,
} from '../storage';

const { storage } = vi.hoisted(() => ({ storage: new Map<string, string>() }));

vi.mock('@react-native-async-storage/async-storage', () => ({
    default: {
        getItem: vi.fn(async (key: string) => storage.get(key) ?? null),
        setItem: vi.fn(async (key: string, value: string) => {
            storage.set(key, value);
        }),
        removeItem: vi.fn(async (key: string) => {
            storage.delete(key);
        }),
    },
}));

const setItem = vi.mocked(AsyncStorage.setItem);

function createMission(overrides: Partial<Mission> = {}): Mission {
    return {
        id: 'mission-1',
        nomeMissao: 'Missão Teste',
        dataCriacao: '2026-01-05T12:00:00.000Z',
        periodos: [
            {
                id: 'period-1',
                grupo: 'A',
                localidade: '1',
                dataInicio: new Date(2026, 0, 10),
                dataFim: new Date(2026, 0, 12),
                quantidadeMilitares: 2,
                contarUltimoDiaInteiro: false,
                valorUnitario: 800,
                registrarEmMinhasMissoes: true,
            },
        ],
        incluirAED: false,
        aedValue: 95,
        tabelaMeta: { schemaVersion: 1, updatedAt: '2026-01-01T00:00:00.000Z' },
        valorTotal: 2400,
        decretosReferencia: [],
        ...overrides,
    };
}

interface StoredMissionJson {
    id: string;
    nomeMissao: string;
    periodos: { dataInicio: string; dataFim: string }[];
    meuGrupo?: unknown;
    registrarEmMinhasMissoes?: unknown;
}

function readStoredEnvelope(): {
    schemaVersion: number;
    updatedAt: string;
    missions: StoredMissionJson[];
} {
    const raw = storage.get(MISSIONS_STORAGE_KEY);
    if (!raw) throw new Error('Expected missions to be stored');
    return JSON.parse(raw);
}

beforeAll(() => {
    // Corrupted payload tests intentionally log errors; keep output readable.
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

beforeEach(() => {
    storage.clear();
    vi.clearAllMocks();
});

describe('loadMissionsWithStatus', () => {
    it('returns an empty list when nothing is stored', async () => {
        const result = await loadMissionsWithStatus();

        expect(result).toEqual({ missions: [], corrupted: false });
        expect(setItem).not.toHaveBeenCalled();
    });

    it('migrates a legacy bare array to the versioned envelope', async () => {
        storage.set(MISSIONS_STORAGE_KEY, JSON.stringify([serializeMissionDates(createMission())]));

        const result = await loadMissionsWithStatus();

        expect(result.corrupted).toBe(false);
        expect(result.missions).toHaveLength(1);
        expect(result.missions[0].periodos[0].dataInicio).toBeInstanceOf(Date);

        const envelope = readStoredEnvelope();
        expect(envelope.schemaVersion).toBe(MISSIONS_SCHEMA_VERSION);
        expect(Number.isNaN(Date.parse(envelope.updatedAt))).toBe(false);
        expect(envelope.missions).toHaveLength(1);
        expect(envelope.missions[0].periodos[0].dataInicio).toBe('2026-01-10');
    });

    it('reads a current envelope without rewriting it', async () => {
        const envelope = {
            schemaVersion: MISSIONS_SCHEMA_VERSION,
            updatedAt: '2026-01-06T00:00:00.000Z',
            missions: [serializeMissionDates(createMission())],
        };
        storage.set(MISSIONS_STORAGE_KEY, JSON.stringify(envelope));

        const result = await loadMissionsWithStatus();

        expect(result.corrupted).toBe(false);
        expect(result.missions).toHaveLength(1);
        expect(setItem).not.toHaveBeenCalled();
    });

    it('migrates the legacy mission-level individual flag to periods', async () => {
        const legacy = {
            id: 'legacy-1',
            nomeMissao: 'Missão Antiga',
            dataCriacao: '2025-05-01T10:00:00.000Z',
            periodos: [
                {
                    id: 'p1',
                    grupo: 'A',
                    localidade: '1',
                    dataInicio: '2025-05-02',
                    dataFim: '2025-05-03',
                    quantidadeMilitares: 1,
                    contarUltimoDiaInteiro: true,
                    valorUnitario: 100,
                },
                {
                    id: 'p2',
                    grupo: 'B',
                    localidade: '1',
                    dataInicio: '2025-05-04',
                    dataFim: '2025-05-05',
                    quantidadeMilitares: 1,
                    contarUltimoDiaInteiro: true,
                    valorUnitario: 100,
                },
            ],
            incluirAED: false,
            aedValue: 95,
            tabelaMeta: { schemaVersion: 1, updatedAt: '2025-01-01T00:00:00.000Z' },
            valorTotal: 0,
            decretosReferencia: [],
            meuGrupo: 'A',
            registrarEmMinhasMissoes: true,
        };
        storage.set(MISSIONS_STORAGE_KEY, JSON.stringify([legacy]));

        const result = await loadMissionsWithStatus();
        const [mission] = result.missions;

        expect(mission.periodos.map((period) => period.registrarEmMinhasMissoes)).toEqual([
            true,
            false,
        ]);

        const envelope = readStoredEnvelope();
        expect(envelope.missions[0].meuGrupo).toBeUndefined();
        expect(envelope.missions[0].registrarEmMinhasMissoes).toBeUndefined();
    });

    it('refuses to read or rewrite a payload from a newer schema version', async () => {
        const future = JSON.stringify({
            schemaVersion: MISSIONS_SCHEMA_VERSION + 1,
            updatedAt: '2026-02-01T00:00:00.000Z',
            missions: [serializeMissionDates(createMission())],
        });
        storage.set(MISSIONS_STORAGE_KEY, future);

        const result = await loadMissionsWithStatus();

        expect(result).toEqual({ missions: [], corrupted: true });
        expect(storage.get(MISSIONS_STORAGE_KEY)).toBe(future);
        expect(await saveMission(createMission())).toBe(false);
        expect(storage.get(MISSIONS_STORAGE_KEY)).toBe(future);
    });

    it('flags invalid JSON and invalid periods as corrupted', async () => {
        storage.set(MISSIONS_STORAGE_KEY, '{not-json');
        expect(await loadMissionsWithStatus()).toEqual({ missions: [], corrupted: true });

        const jsonBackup = JSON.parse(storage.get(MISSIONS_CORRUPTED_BACKUP_KEY) ?? '{}');
        expect(jsonBackup.reason).toBe('invalid_json');
        expect(jsonBackup.payload).toBe('{not-json');

        storage.set(
            MISSIONS_STORAGE_KEY,
            JSON.stringify([{ ...serializeMissionDates(createMission()), periodos: [{}] }]),
        );
        expect(await loadMissionsWithStatus()).toEqual({ missions: [], corrupted: true });

        const missionBackup = JSON.parse(storage.get(MISSIONS_CORRUPTED_BACKUP_KEY) ?? '{}');
        // The first recovery copy is preserved instead of being overwritten.
        expect(missionBackup.reason).toBe('invalid_json');
        expect(missionBackup.payload).toBe('{not-json');
    });
});

describe('writes', () => {
    it('persists saved missions inside a versioned envelope', async () => {
        const mission = createMission();

        expect(await saveMission(mission)).toBe(true);

        const envelope = readStoredEnvelope();
        expect(envelope.schemaVersion).toBe(MISSIONS_SCHEMA_VERSION);
        expect(envelope.missions).toHaveLength(1);
        expect(envelope.missions[0].id).toBe(mission.id);
        expect(envelope.missions[0].periodos[0].dataInicio).toBe('2026-01-10');

        const loaded = await loadMissionsWithStatus();
        expect(loaded.missions[0].periodos[0].dataFim).toBeInstanceOf(Date);
    });

    it('updates an existing mission without duplicating it', async () => {
        await saveMission(createMission());
        await saveMission(createMission({ nomeMissao: 'Missão Editada' }));

        const envelope = readStoredEnvelope();
        expect(envelope.missions).toHaveLength(1);
        expect(envelope.missions[0].nomeMissao).toBe('Missão Editada');
    });

    it('serializes concurrent saves so both missions persist', async () => {
        await Promise.all([
            saveMission(createMission({ id: 'mission-a', nomeMissao: 'Missão A' })),
            saveMission(createMission({ id: 'mission-b', nomeMissao: 'Missão B' })),
        ]);

        const envelope = readStoredEnvelope();
        expect(envelope.missions.map((mission) => mission.id).sort()).toEqual([
            'mission-a',
            'mission-b',
        ]);
    });

    it('serializes a migration update with a concurrent save', async () => {
        const [updated] = await Promise.all([
            updateMissions((missions) => ({
                missions: [...missions, createMission({ id: 'mission-a', nomeMissao: 'Missão A' })],
                changed: true,
            })),
            saveMission(createMission({ id: 'mission-b', nomeMissao: 'Missão B' })),
        ]);

        expect(updated.corrupted).toBe(false);

        const envelope = readStoredEnvelope();
        expect(envelope.missions.map((mission) => mission.id).sort()).toEqual([
            'mission-a',
            'mission-b',
        ]);
    });

    it('deletes a mission and keeps the envelope', async () => {
        await saveMissions([
            createMission(),
            createMission({ id: 'mission-2', nomeMissao: 'Outra Missão' }),
        ]);

        expect(await deleteMission('mission-1')).toBe(true);

        const envelope = readStoredEnvelope();
        expect(envelope.schemaVersion).toBe(MISSIONS_SCHEMA_VERSION);
        expect(envelope.missions.map((mission) => mission.id)).toEqual(['mission-2']);
    });

    it('refuses to overwrite a corrupted payload', async () => {
        storage.set(MISSIONS_STORAGE_KEY, '{not-json');

        expect(await saveMissions([createMission()])).toBe(false);
        expect(storage.get(MISSIONS_STORAGE_KEY)).toBe('{not-json');
    });
});
