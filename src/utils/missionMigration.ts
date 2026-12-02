// Migrates legacy missions that were saved before historical rate snapshots.
import { CadrimilData, Mission, Period } from '../types';
import { calculateTotal, getValorDiaria } from './calculations';

export interface MissionMigrationResult {
    missions: Mission[];
    changed: boolean;
}

/**
 * Fills `valorUnitario`, `aedValue` and `tabelaMeta` for legacy missions.
 *
 * Missions with a period whose rate is absent from the current table are left
 * completely untouched: resolving the rate to zero would rewrite the stored
 * total and silently lose historical values. They will be retried on the next
 * load, when a newer table may be available.
 */
export function migrateMissionSnapshots(
    missions: Mission[],
    data: CadrimilData,
): MissionMigrationResult {
    let anyChanged = false;

    const migrated = missions.map((mission) => {
        let missionChanged = false;
        let unresolvedRate = false;

        const periodos = mission.periodos.map((period): Period => {
            if (typeof period.valorUnitario === 'number') return period;

            const valorUnitario = getValorDiaria(period.grupo, period.localidade, data);

            if (!Number.isFinite(valorUnitario) || valorUnitario <= 0) {
                unresolvedRate = true;
                return period;
            }

            missionChanged = true;
            return { ...period, valorUnitario };
        });

        if (unresolvedRate) return mission;

        const aedValue = typeof mission.aedValue === 'number' ? mission.aedValue : data.aed.value;
        if (aedValue !== mission.aedValue) missionChanged = true;

        const tabelaMeta = mission.tabelaMeta ?? data.meta;
        if (tabelaMeta !== mission.tabelaMeta) missionChanged = true;

        if (!missionChanged) return mission;

        anyChanged = true;

        return {
            ...mission,
            periodos,
            aedValue,
            tabelaMeta,
            valorTotal: calculateTotal(periodos, mission.incluirAED, data, aedValue),
        };
    });

    return { missions: migrated, changed: anyChanged };
}
