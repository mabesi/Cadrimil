// Shared serialization for missions persisted locally or exported to files.
import { Mission, Period } from '../types';
import { DateHelpers } from './dateHelpers';

export type SerializedPeriod = Omit<Period, 'dataInicio' | 'dataFim'> & {
    dataInicio: string;
    dataFim: string;
};

export type SerializedMission = Omit<Mission, 'periodos'> & {
    periodos: SerializedPeriod[];
};

/** Identifies Cadrimil mission files (`.cmil`) in their versioned envelope. */
export const MISSION_FILE_FORMAT = 'cadrimil.mission';

/**
 * Version of the `.cmil` envelope.
 * v1: `{ format, schemaVersion, exportedAt, appVersion, data }`.
 * Files exported before versioning contain the bare mission object.
 */
export const MISSION_FILE_SCHEMA_VERSION = 1;

export interface MissionFileEnvelope {
    format: string;
    schemaVersion: number;
    exportedAt: string;
    appVersion: string;
    data: SerializedMission;
}

/**
 * Converts mission dates to the date-only format used by the app.
 * This avoids timezone shifts when a mission is imported on another device.
 */
export function serializeMissionDates(mission: Mission): SerializedMission {
    return {
        ...mission,
        periodos: mission.periodos.map((period) => ({
            ...period,
            dataInicio: DateHelpers.toISOString(period.dataInicio),
            dataFim: DateHelpers.toISOString(period.dataFim),
        })),
    };
}

export function serializeMissionFile(
    mission: Mission,
    appVersion: string,
    exportedAt: string = new Date().toISOString(),
): MissionFileEnvelope {
    return {
        format: MISSION_FILE_FORMAT,
        schemaVersion: MISSION_FILE_SCHEMA_VERSION,
        exportedAt,
        appVersion,
        data: serializeMissionDates(mission),
    };
}

/** Builds the `.cmil` file content, including the versioned envelope. */
export function serializeMissionFileContent(mission: Mission, appVersion: string): string {
    return JSON.stringify(serializeMissionFile(mission, appVersion), null, 2);
}
