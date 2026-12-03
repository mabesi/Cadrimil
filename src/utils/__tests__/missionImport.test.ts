import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mission } from '../../types';
import {
    isLocalFileUrl,
    isMissionFileUrl,
    parseMissionFileContent,
    readMissionFile,
    validateMissionObject,
} from '../missionImport';
import {
    MISSION_FILE_FORMAT,
    MISSION_FILE_SCHEMA_VERSION,
    serializeMissionDates,
    serializeMissionFile,
    serializeMissionFileContent,
} from '../missionSerialization';

const fsMocks = vi.hoisted(() => ({
    copyAsync: vi.fn(),
    readAsStringAsync: vi.fn(),
    deleteAsync: vi.fn(),
    getInfoAsync: vi.fn(),
}));

vi.mock('expo-file-system/legacy', () => ({
    cacheDirectory: '/tmp/cache/',
    documentDirectory: '/tmp/docs/',
    copyAsync: fsMocks.copyAsync,
    readAsStringAsync: fsMocks.readAsStringAsync,
    deleteAsync: fsMocks.deleteAsync,
    getInfoAsync: fsMocks.getInfoAsync,
}));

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
                contarUltimoDiaInteiro: true,
                valorUnitario: 800,
                registrarEmMinhasMissoes: true,
            },
        ],
        incluirAED: true,
        aedValue: 95,
        tabelaMeta: { schemaVersion: 1, updatedAt: '2026-01-01T00:00:00.000Z' },
        valorTotal: 2400,
        decretosReferencia: [],
        ...overrides,
    };
}

describe('mission file round-trip', () => {
    it('reads a legacy bare mission file', () => {
        const content = JSON.stringify(serializeMissionDates(createMission()));

        const result = parseMissionFileContent(content);

        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.mission.nomeMissao).toBe('Missão Teste');
        expect(result.mission.periodos[0].dataInicio).toBeInstanceOf(Date);
        expect(result.mission.periodos[0].dataFim).toBeInstanceOf(Date);
        expect(result.mission.periodos[0].registrarEmMinhasMissoes).toBe(true);
    });

    it('writes and reads the versioned envelope', () => {
        const content = serializeMissionFileContent(createMission(), '1.0.2');
        const envelope = JSON.parse(content);

        expect(envelope).toMatchObject({
            format: MISSION_FILE_FORMAT,
            schemaVersion: MISSION_FILE_SCHEMA_VERSION,
            appVersion: '1.0.2',
        });
        expect(envelope.data.nomeMissao).toBe('Missão Teste');
        expect(envelope.data.periodos[0].dataInicio).toBe('2026-01-10');

        const result = parseMissionFileContent(content);
        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.mission.periodos[0].dataInicio).toBeInstanceOf(Date);
        expect(result.mission.valorTotal).toBe(2400);
    });

    it('keeps the exportedAt timestamp configurable', () => {
        const envelope = serializeMissionFile(createMission(), '1.0.2', '2026-02-01T10:00:00.000Z');

        expect(envelope.exportedAt).toBe('2026-02-01T10:00:00.000Z');
    });

    it('ignores a UTF-8 BOM', () => {
        const content = `\uFEFF${serializeMissionFileContent(createMission(), '1.0.2')}`;

        expect(parseMissionFileContent(content).ok).toBe(true);
    });
});

describe('mission file validation', () => {
    it('rejects payloads from a newer envelope version', () => {
        const content = JSON.stringify({
            format: MISSION_FILE_FORMAT,
            schemaVersion: MISSION_FILE_SCHEMA_VERSION + 1,
            exportedAt: '2026-02-01T00:00:00.000Z',
            appVersion: '2.0.0',
            data: serializeMissionDates(createMission()),
        });

        const result = parseMissionFileContent(content);

        expect(result).toEqual({
            ok: false,
            error: 'Arquivo criado por uma versão mais nova do aplicativo. Atualize o Cadrimil para importar.',
        });
    });

    it('rejects unknown formats and invalid versions', () => {
        expect(
            parseMissionFileContent(
                JSON.stringify({ format: 'outro.formato', schemaVersion: 1, data: {} }),
            ),
        ).toEqual({ ok: false, error: 'Formato de arquivo não reconhecido.' });

        expect(
            parseMissionFileContent(
                JSON.stringify({ format: MISSION_FILE_FORMAT, schemaVersion: '1', data: {} }),
            ),
        ).toEqual({ ok: false, error: 'Versão do arquivo de missão inválida.' });

        expect(
            parseMissionFileContent(
                JSON.stringify({ format: MISSION_FILE_FORMAT, schemaVersion: 1 }),
            ),
        ).toEqual({ ok: false, error: 'O arquivo não contém uma missão válida.' });
    });

    it('rejects invalid JSON and missions without periods', () => {
        expect(parseMissionFileContent('{not-json')).toEqual({
            ok: false,
            error: 'O arquivo não contém um JSON válido.',
        });

        expect(parseMissionFileContent(JSON.stringify({ periodos: [] }))).toEqual({
            ok: false,
            error: 'O arquivo não contém nenhum período de missão.',
        });

        expect(parseMissionFileContent(JSON.stringify([]))).toEqual({
            ok: false,
            error: 'O arquivo não contém uma missão válida.',
        });
    });

    it('rejects periods with invalid dates or missing fields', () => {
        const base = serializeMissionDates(createMission());

        const reversed = validateMissionObject({
            ...base,
            periodos: [{ ...base.periodos[0], dataInicio: '2026-01-20', dataFim: '2026-01-10' }],
        });
        expect(reversed).toEqual({
            ok: false,
            error: 'Período 1: a data final é anterior à data inicial.',
        });

        const missingGroup = validateMissionObject({
            ...base,
            periodos: [{ ...base.periodos[0], grupo: '' }],
        });
        expect(missingGroup).toEqual({
            ok: false,
            error: 'Período 1: grupo ou localidade ausente.',
        });

        const badQuantity = validateMissionObject({
            ...base,
            periodos: [{ ...base.periodos[0], quantidadeMilitares: 0 }],
        });
        expect(badQuantity).toEqual({
            ok: false,
            error: 'Período 1: quantidade de militares inválida.',
        });
    });

    it('deduplicates repeated period ids', () => {
        const base = serializeMissionDates(createMission());
        const result = validateMissionObject({
            ...base,
            periodos: [
                { ...base.periodos[0], id: 'same-id' },
                { ...base.periodos[0], id: 'same-id' },
            ],
        });

        expect(result.ok).toBe(true);
        if (!result.ok) return;
        const ids = result.mission.periodos.map((period) => period.id);
        expect(new Set(ids).size).toBe(2);
    });

    it('rejects files with too many periods', () => {
        const base = serializeMissionDates(createMission());
        const periodos = Array.from({ length: 201 }, (_, index) => ({
            ...base.periodos[0],
            id: `period-${index}`,
        }));

        expect(validateMissionObject({ ...base, periodos })).toEqual({
            ok: false,
            error: 'O arquivo contém períodos demais (limite: 200).',
        });
    });

    it('preserves legacy mission-level flags for the context migration', () => {
        const base = serializeMissionDates(createMission());
        const result = validateMissionObject({
            ...base,
            meuGrupo: 'A',
            registrarEmMinhasMissoes: true,
            periodos: [{ ...base.periodos[0], registrarEmMinhasMissoes: undefined }],
        });

        expect(result.ok).toBe(true);
        if (!result.ok) return;
        const legacyMission = result.mission as Mission & {
            meuGrupo?: string;
            registrarEmMinhasMissoes?: boolean;
        };
        expect(legacyMission.meuGrupo).toBe('A');
        expect(legacyMission.registrarEmMinhasMissoes).toBe(true);
        expect(legacyMission.periodos[0].registrarEmMinhasMissoes).toBeUndefined();
    });

    it('drops an invalid AED value so the context can apply the current one', () => {
        const result = validateMissionObject({
            ...serializeMissionDates(createMission()),
            aedValue: 'nao-numero',
        });

        expect(result.ok).toBe(true);
        if (!result.ok) return;
        expect(result.mission.aedValue).toBeUndefined();
    });
});

describe('mission file reading limits', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('rejects files larger than 2 MB before reading them', async () => {
        fsMocks.getInfoAsync.mockResolvedValue({
            exists: true,
            size: 2 * 1024 * 1024 + 1,
        });

        await expect(readMissionFile('file:///tmp/too-big.cmil')).resolves.toEqual({
            ok: false,
            error: 'O arquivo de missão excede o limite de 2 MB.',
        });
        expect(fsMocks.readAsStringAsync).not.toHaveBeenCalled();
    });

    it('rejects an oversized content:// source before copying it', async () => {
        fsMocks.getInfoAsync.mockResolvedValueOnce({
            exists: true,
            size: 2 * 1024 * 1024 + 1,
        });

        await expect(readMissionFile('content://provider/mission')).resolves.toEqual({
            ok: false,
            error: 'O arquivo de missão excede o limite de 2 MB.',
        });
        expect(fsMocks.copyAsync).not.toHaveBeenCalled();
    });

    it('rejects missing files', async () => {
        fsMocks.getInfoAsync.mockResolvedValue({ exists: false });

        await expect(readMissionFile('file:///tmp/missing.cmil')).resolves.toEqual({
            ok: false,
            error: 'Arquivo não encontrado.',
        });
    });

    it('reads a valid small file after the size check', async () => {
        fsMocks.getInfoAsync.mockResolvedValue({ exists: true, size: 1024 });
        fsMocks.readAsStringAsync.mockResolvedValue(
            serializeMissionFileContent(createMission(), '1.0.2'),
        );

        const result = await readMissionFile('file:///tmp/missao.cmil');

        expect(result.ok).toBe(true);
        expect(fsMocks.readAsStringAsync).toHaveBeenCalledWith('file:///tmp/missao.cmil');
    });
});

describe('mission file URLs', () => {
    it('accepts only .cmil files for file:// URLs', () => {
        expect(isMissionFileUrl('file:///tmp/missao.cmil')).toBe(true);
        expect(isMissionFileUrl('file:///tmp/missao.CMIL?x=1')).toBe(true);
        expect(isMissionFileUrl('file:///tmp/missao.json')).toBe(false);
        expect(isMissionFileUrl('content://provider/missao')).toBe(true);
    });

    it('detects local file URLs', () => {
        expect(isLocalFileUrl('file:///tmp/missao.cmil')).toBe(true);
        expect(isLocalFileUrl('content://provider/missao')).toBe(true);
        expect(isLocalFileUrl('cadrimil://calculo')).toBe(false);
    });
});
