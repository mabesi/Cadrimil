import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CadrimilData, Mission } from '../../types';
import { exportPDF, generateMissionHTML } from '../pdfGenerator';

const mocks = vi.hoisted(() => ({
    printToFileAsync: vi.fn(),
    printAsync: vi.fn(),
    isAvailableAsync: vi.fn(),
    shareAsync: vi.fn(),
    copyAsync: vi.fn(),
}));

vi.mock('expo-print', () => ({
    printToFileAsync: mocks.printToFileAsync,
    printAsync: mocks.printAsync,
}));

vi.mock('expo-sharing', () => ({
    isAvailableAsync: mocks.isAvailableAsync,
    shareAsync: mocks.shareAsync,
}));

vi.mock('expo-file-system/legacy', () => ({
    cacheDirectory: '/tmp/cache/',
    copyAsync: mocks.copyAsync,
}));

const data: CadrimilData = {
    meta: {
        schemaVersion: 1,
        updatedAt: '2026-01-01T00:00:00.000Z',
        validFrom: '2024-12-19',
    },
    decretos: [],
    aed: { title: 'Adicional de Embarque e Desembarque', value: 95 },
    grupos: { A: 'Comandantes' },
    localidades: { '1': 'Brasília' },
    diarias: { A: { '1': 800 } },
};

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
                registrarEmMinhasMissoes: false,
            },
        ],
        incluirAED: false,
        aedValue: 95,
        tabelaMeta: {
            schemaVersion: 1,
            updatedAt: '2026-01-01',
            validFrom: '2024-12-19',
        },
        valorTotal: 4000,
        decretosReferencia: [{ decree: 'Decreto nº 12.324/2024', date: '19/12/2024' }],
        ...overrides,
    };
}

beforeAll(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
});

beforeEach(() => {
    vi.clearAllMocks();
});

describe('generateMissionHTML', () => {
    it('renders periods, totals and legal references', () => {
        const html = generateMissionHTML(createMission(), data);

        expect(html).toContain('Missão Teste');
        expect(html).toContain('A - Comandantes');
        expect(html).toContain('Brasília');
        expect(html).toContain('2.5');
        expect(html).toContain('R$ 4.000,00');
        expect(html).toContain('Decreto nº 12.324/2024, de 19/12/2024');
        expect(html).toContain('Tabela de valores com vigência desde 19/12/2024.');
    });

    it('escapes dynamic text to avoid HTML injection', () => {
        const html = generateMissionHTML(
            createMission({
                nomeMissao: 'Missão <script>alert("x")</script>',
                decretosReferencia: [{ decree: 'Decreto "Especial" <x>', date: '19/12/2024' }],
            }),
            data,
        );

        expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
        expect(html).not.toContain('<script>alert');
        expect(html).toContain('Decreto &quot;Especial&quot; &lt;x&gt;');
    });

    it('uses the historical rate saved with the period', () => {
        const mission = createMission({
            periodos: [{ ...createMission().periodos[0], valorUnitario: 500 }],
            valorTotal: 2500,
        });

        const html = generateMissionHTML(mission, data);

        expect(html).toContain('R$ 2.500,00');
    });

    it('renders unknown or prototype-like group names without crashing', () => {
        const mission = createMission({
            periodos: [
                {
                    ...createMission().periodos[0],
                    grupo: '__proto__',
                    localidade: 'constructor',
                    valorUnitario: 0,
                },
            ],
        });

        const html = generateMissionHTML(mission, data);

        expect(html).toContain('__proto__ - __proto__');
        expect(html).toContain('constructor');
    });

    it('shows AED details only when included', () => {
        const withAed = generateMissionHTML(createMission({ incluirAED: true }), data);
        expect(withAed).toContain('Adicional de Embarque e Desembarque (AED)');
        expect(withAed).toContain('2 militares × R$ 95,00');

        const withoutAed = generateMissionHTML(createMission({ incluirAED: false }), data);
        expect(withoutAed).not.toContain('Adicional de Embarque e Desembarque (AED)');
    });

    it('falls back to the table update date when validFrom is missing', () => {
        const html = generateMissionHTML(
            createMission({
                tabelaMeta: { schemaVersion: 1, updatedAt: '2026-01-01' },
            }),
            data,
        );

        expect(html).toContain('Tabela de valores atualizada em 01/01/2026.');
    });
});

describe('exportPDF', () => {
    it('prints, copies with a sanitized name and shares the report', async () => {
        mocks.printToFileAsync.mockResolvedValue({ uri: 'file:///tmp/report.pdf' });
        mocks.isAvailableAsync.mockResolvedValue(true);
        mocks.shareAsync.mockResolvedValue(undefined);
        mocks.copyAsync.mockResolvedValue(undefined);

        await exportPDF(createMission({ nomeMissao: 'Missão Ação / 2026' }), data);

        expect(mocks.printToFileAsync).toHaveBeenCalledWith(
            expect.objectContaining({ html: expect.stringContaining('Cadrimil') }),
        );
        expect(mocks.copyAsync).toHaveBeenCalledWith({
            from: 'file:///tmp/report.pdf',
            to: '/tmp/cache/Missao_Acao_2026.pdf',
        });
        expect(mocks.shareAsync).toHaveBeenCalledWith(
            '/tmp/cache/Missao_Acao_2026.pdf',
            expect.objectContaining({ mimeType: 'application/pdf', UTI: 'com.adobe.pdf' }),
        );
    });

    it('falls back to printing when sharing is unavailable', async () => {
        mocks.printToFileAsync.mockResolvedValue({ uri: 'file:///tmp/report.pdf' });
        mocks.isAvailableAsync.mockResolvedValue(false);
        mocks.printAsync.mockResolvedValue(undefined);

        await exportPDF(createMission(), data);

        expect(mocks.shareAsync).not.toHaveBeenCalled();
        expect(mocks.printAsync).toHaveBeenCalledWith(
            expect.objectContaining({ html: expect.stringContaining('Cadrimil') }),
        );
    });

    it('wraps native failures in a user-facing error', async () => {
        mocks.printToFileAsync.mockRejectedValue(new Error('printer exploded'));

        await expect(exportPDF(createMission(), data)).rejects.toThrow('Erro ao gerar PDF');
    });
});
