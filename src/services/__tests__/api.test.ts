import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CadrimilData } from '../../types';
import { CadrimilApiError, loadCadrimilData, loadCadrimilDataWithRetry } from '../api';

const validData: CadrimilData = {
    meta: {
        schemaVersion: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        validFrom: '2024-12-19',
        source: 'Decreto de teste',
    },
    decretos: [
        {
            title: 'Decreto de teste',
            decree: 'Decreto nº 1/2026',
            date: '01/01/2026',
            link: 'https://example.com',
        },
    ],
    aed: {
        title: 'Adicional de Embarque e Desembarque',
        value: 95,
    },
    grupos: {
        A: 'Comandantes',
    },
    localidades: {
        '1': 'Brasília',
    },
    diarias: {
        A: {
            '1': 800,
        },
    },
};

const fetchMock = vi.fn();

function jsonResponse(body: unknown, status = 200): Response {
    return {
        ok: status >= 200 && status < 300,
        status,
        json: async () => body,
    } as Response;
}

beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('loadCadrimilData', () => {
    it('returns the validated payload on success', async () => {
        fetchMock.mockResolvedValue(jsonResponse(validData));

        await expect(loadCadrimilData()).resolves.toEqual(validData);
        expect(fetchMock).toHaveBeenCalledWith(
            'https://apps.mabesi.dev/cadrimil/api.json',
            expect.objectContaining({
                headers: { Accept: 'application/json' },
            }),
        );
    });

    it('marks server errors as retryable', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}, 503));

        await expect(loadCadrimilData()).rejects.toMatchObject({
            name: 'CadrimilApiError',
            retryable: true,
            message: 'Erro HTTP 503 ao carregar dados da API.',
        });
    });

    it('does not retry definitive client errors', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}, 404));

        await expect(loadCadrimilData()).rejects.toMatchObject({
            name: 'CadrimilApiError',
            retryable: false,
            message: 'Erro HTTP 404 ao carregar dados da API.',
        });
    });

    it('marks network failures as retryable', async () => {
        fetchMock.mockRejectedValue(new TypeError('Network request failed'));

        const error = await loadCadrimilData().catch((err: unknown) => err);

        expect(error).toBeInstanceOf(CadrimilApiError);
        expect(error).toMatchObject({ retryable: true });
    });

    it('rejects invalid JSON without retrying', async () => {
        fetchMock.mockResolvedValue({
            ok: true,
            status: 200,
            json: async () => {
                throw new SyntaxError('Unexpected token');
            },
        } as unknown as Response);

        await expect(loadCadrimilData()).rejects.toMatchObject({
            retryable: false,
            message: 'A API retornou uma resposta inválida.',
        });
    });

    it('rejects payloads that do not match the contract', async () => {
        fetchMock.mockResolvedValue(jsonResponse({ meta: { schemaVersion: 1 } }));

        await expect(loadCadrimilData()).rejects.toMatchObject({
            retryable: false,
            message: 'A API retornou dados em formato inválido.',
        });
    });

    it('aborts a request that exceeds the timeout', async () => {
        vi.useFakeTimers();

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

            const request = loadCadrimilData();
            const assertion = expect(request).rejects.toMatchObject({
                retryable: true,
                message: 'Tempo limite ao carregar os dados da API. Verifique sua conexão.',
            });

            await vi.advanceTimersByTimeAsync(10000);
            await assertion;
        } finally {
            vi.useRealTimers();
        }
    });
});

describe('loadCadrimilDataWithRetry', () => {
    it('retries transient failures and returns the next successful payload', async () => {
        fetchMock
            .mockRejectedValueOnce(new TypeError('Network request failed'))
            .mockResolvedValueOnce(jsonResponse(validData));

        await expect(loadCadrimilDataWithRetry(2, 0)).resolves.toEqual(validData);
        expect(fetchMock).toHaveBeenCalledTimes(2);
    });

    it('stops immediately on non-retryable errors', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}, 400));

        await expect(loadCadrimilDataWithRetry(3, 0)).rejects.toMatchObject({
            retryable: false,
        });
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('gives up after the configured number of attempts', async () => {
        fetchMock.mockResolvedValue(jsonResponse({}, 500));

        await expect(loadCadrimilDataWithRetry(3, 0)).rejects.toMatchObject({
            retryable: true,
        });
        expect(fetchMock).toHaveBeenCalledTimes(3);
    });
});
