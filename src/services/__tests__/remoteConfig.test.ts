import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REMOTE_CONFIG_CACHE_KEY, fetchRemoteConfig } from '../remoteConfig';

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

const fetchMock = vi.fn();

const config = {
    realAds: true,
    launched: '2025-12-04T00:00:00',
    updated: '2026-12-02T00:00:00',
};

function jsonResponse(body: unknown, status = 200): Response {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
    } as Response;
}

beforeEach(() => {
    storage.clear();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('fetchRemoteConfig', () => {
    it('fetches the cadrimil entry from apps.mabesi.dev and caches it', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ cadrimil: config, mysplit: {} }));

        await expect(fetchRemoteConfig()).resolves.toEqual(config);

        expect(fetchMock).toHaveBeenCalledWith(
            'https://apps.mabesi.dev/appconfig.json',
            expect.objectContaining({ signal: expect.anything() }),
        );
        expect(JSON.parse(storage.get(REMOTE_CONFIG_CACHE_KEY) ?? '{}')).toEqual(config);
    });

    it('falls back to the cached config when the payload is malformed', async () => {
        storage.set(REMOTE_CONFIG_CACHE_KEY, JSON.stringify(config));
        fetchMock.mockResolvedValue(jsonResponse({ cadrimil: { realAds: 'yes' } }));

        await expect(fetchRemoteConfig()).resolves.toEqual(config);
    });

    it('falls back to the cache on network errors', async () => {
        storage.set(REMOTE_CONFIG_CACHE_KEY, JSON.stringify(config));
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        await expect(fetchRemoteConfig()).resolves.toEqual(config);
    });

    it('returns null when the network fails and there is no cache', async () => {
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        await expect(fetchRemoteConfig()).resolves.toBeNull();
    });

    it('returns the cache when the request exceeds the timeout', async () => {
        vi.useFakeTimers();
        storage.set(REMOTE_CONFIG_CACHE_KEY, JSON.stringify(config));

        try {
            fetchMock.mockImplementation((_url: string, init: RequestInit) => {
                return new Promise((_resolve, reject) => {
                    init.signal?.addEventListener('abort', () => {
                        const abortError = new Error('Aborted');
                        abortError.name = 'AbortError';
                        reject(abortError);
                    });
                });
            });

            const request = fetchRemoteConfig();
            const assertion = expect(request).resolves.toEqual(config);

            await vi.advanceTimersByTimeAsync(5000);
            await assertion;
        } finally {
            vi.useRealTimers();
        }
    });
});
