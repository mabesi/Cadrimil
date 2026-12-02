import { describe, expect, it } from 'vitest';
import type { CadrimilData, Mission } from '../../types';
import { migrateMissionSnapshots } from '../missionMigration';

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

function makeMission(overrides: Record<string, unknown> = {}): Mission {
    return {
        id: 'mission-1',
        nomeMissao: 'Missão Legada',
        dataCriacao: '2025-01-01T10:00:00.000Z',
        periodos: [
            {
                id: 'period-1',
                grupo: 'A',
                localidade: '1',
                dataInicio: new Date(2025, 0, 1),
                dataFim: new Date(2025, 0, 3),
                quantidadeMilitares: 2,
                contarUltimoDiaInteiro: false,
                valorUnitario: 800,
                registrarEmMinhasMissoes: false,
            },
        ],
        incluirAED: false,
        aedValue: 95,
        tabelaMeta: data.meta,
        valorTotal: 4000,
        decretosReferencia: [],
        ...overrides,
    } as Mission;
}

function makeLegacyMission(overrides: Record<string, unknown> = {}): Mission {
    const mission = makeMission(overrides);
    const periodos = mission.periodos.map((period) => {
        const legacy = { ...period } as Record<string, unknown>;
        delete legacy.valorUnitario;
        return legacy;
    });

    return { ...mission, periodos } as unknown as Mission;
}

describe('migrateMissionSnapshots', () => {
    it('fills the rate, AED and table metadata for a legacy mission', () => {
        const mission = makeLegacyMission({ aedValue: undefined, tabelaMeta: undefined });

        const result = migrateMissionSnapshots([mission], data);

        expect(result.changed).toBe(true);
        expect(result.missions[0].periodos[0].valorUnitario).toBe(800);
        expect(result.missions[0].aedValue).toBe(95);
        expect(result.missions[0].tabelaMeta).toEqual(data.meta);
        expect(result.missions[0].valorTotal).toBe(4000);
    });

    it('recalculates the total with AED when the mission includes it', () => {
        const mission = makeLegacyMission({ incluirAED: true });

        const result = migrateMissionSnapshots([mission], data);

        // 2.5 diárias × 800 × 2 militares = 4000 + AED 95 × 2 = 4190
        expect(result.missions[0].valorTotal).toBe(4190);
    });

    it('leaves a mission untouched when the current table lacks the rate', () => {
        const mission = makeLegacyMission({
            valorTotal: 1234,
            periodos: [
                {
                    ...makeLegacyMission().periodos[0],
                    grupo: 'Z',
                    localidade: '9',
                },
            ],
        });

        const result = migrateMissionSnapshots([mission], data);

        expect(result.changed).toBe(false);
        expect(result.missions[0]).toBe(mission);
        expect(result.missions[0].valorTotal).toBe(1234);
        expect(
            (result.missions[0].periodos[0] as unknown as Record<string, unknown>).valorUnitario,
        ).toBeUndefined();
    });

    it('does not partially migrate a mission with one unresolved period', () => {
        const base = makeLegacyMission();
        const mission = {
            ...base,
            periodos: [
                base.periodos[0],
                {
                    ...base.periodos[0],
                    id: 'period-2',
                    grupo: 'Z',
                    localidade: '9',
                },
            ],
        } as unknown as Mission;

        const result = migrateMissionSnapshots([mission], data);

        expect(result.changed).toBe(false);
        expect(
            (result.missions[0].periodos[0] as unknown as Record<string, unknown>).valorUnitario,
        ).toBeUndefined();
    });

    it('keeps missions that already have snapshots unchanged', () => {
        const mission = makeMission();

        const result = migrateMissionSnapshots([mission], data);

        expect(result.changed).toBe(false);
        expect(result.missions[0]).toBe(mission);
    });

    it('reports change only for the missions that were migrated', () => {
        const legacy = makeLegacyMission({ id: 'legacy' });
        const current = makeMission({ id: 'current' });

        const result = migrateMissionSnapshots([legacy, current], data);

        expect(result.changed).toBe(true);
        expect(result.missions[0].periodos[0].valorUnitario).toBe(800);
        expect(result.missions[1]).toBe(current);
    });
});
