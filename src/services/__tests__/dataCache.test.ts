import { beforeEach, describe, expect, it, vi } from 'vitest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CadrimilData } from '../../types';
import { DATA_CACHE_KEY, loadDataCache, saveDataCache } from '../dataCache';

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

const removeItem = vi.mocked(AsyncStorage.removeItem);

const data: CadrimilData = {
    meta: {
        schemaVersion: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        validFrom: '2024-12-19',
    },
    decretos: [],
    aed: { title: 'AED', value: 95 },
    grupos: { A: 'Comandantes' },
    localidades: { '1': 'Brasília' },
    diarias: { A: { '1': 800 } },
};

beforeEach(() => {
    storage.clear();
    vi.clearAllMocks();
});

describe('loadDataCache', () => {
    it('returns null when nothing is cached', async () => {
        await expect(loadDataCache()).resolves.toBeNull();
        expect(removeItem).not.toHaveBeenCalled();
    });

    it('round-trips a valid payload', async () => {
        await saveDataCache(data, '2026-01-02T10:00:00.000Z');

        await expect(loadDataCache()).resolves.toEqual({
            payload: data,
            fetchedAt: '2026-01-02T10:00:00.000Z',
        });
    });

    it('discards and removes an invalid cached payload', async () => {
        storage.set(
            DATA_CACHE_KEY,
            JSON.stringify({
                fetchedAt: '2026-01-02T10:00:00.000Z',
                payload: { meta: { schemaVersion: 1 } },
            }),
        );

        await expect(loadDataCache()).resolves.toBeNull();
        expect(removeItem).toHaveBeenCalledWith(DATA_CACHE_KEY);
        expect(storage.has(DATA_CACHE_KEY)).toBe(false);
    });

    it('returns null for corrupted JSON without crashing', async () => {
        storage.set(DATA_CACHE_KEY, '{not-json');

        await expect(loadDataCache()).resolves.toBeNull();
    });

    it('rejects a cache with an invalid fetchedAt', async () => {
        storage.set(DATA_CACHE_KEY, JSON.stringify({ fetchedAt: 'not-a-date', payload: data }));

        await expect(loadDataCache()).resolves.toBeNull();
    });
});
