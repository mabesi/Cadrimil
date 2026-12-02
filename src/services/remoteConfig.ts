// Remote app configuration (ads mode, launch dates).
import AsyncStorage from '@react-native-async-storage/async-storage';

export interface CadrimilRemoteConfig {
    realAds: boolean;
    launched: string;
    updated: string;
}

interface RemoteConfigPayload {
    cadrimil?: unknown;
    [app: string]: unknown;
}

export const REMOTE_CONFIG_CACHE_KEY = 'cadrimil_remote_config_v1';

const CONFIG_URL = process.env.EXPO_PUBLIC_CONFIG_URL || 'https://apps.mabesi.dev/appconfig.json';

// A hung request must not leave the config "loading" forever.
const FETCH_TIMEOUT_MS = 5000;

function isCadrimilConfig(value: unknown): value is CadrimilRemoteConfig {
    if (!value || typeof value !== 'object') return false;

    const candidate = value as Partial<CadrimilRemoteConfig>;

    return (
        typeof candidate.realAds === 'boolean' &&
        typeof candidate.launched === 'string' &&
        typeof candidate.updated === 'string'
    );
}

async function readCachedConfig(): Promise<CadrimilRemoteConfig | null> {
    try {
        const raw = await AsyncStorage.getItem(REMOTE_CONFIG_CACHE_KEY);
        if (!raw) return null;

        const parsed: unknown = JSON.parse(raw);
        return isCadrimilConfig(parsed) ? parsed : null;
    } catch (error) {
        console.warn('Could not read cached app config:', error);
        return null;
    }
}

async function writeCachedConfig(config: CadrimilRemoteConfig): Promise<void> {
    try {
        await AsyncStorage.setItem(REMOTE_CONFIG_CACHE_KEY, JSON.stringify(config));
    } catch (error) {
        console.warn('Could not cache app config:', error);
    }
}

/**
 * Fetches the remote app config. On any failure (offline, timeout, HTTP error
 * or malformed payload) falls back to the last successful copy, so `realAds`
 * does not silently flip to test ads after a bad network start.
 */
export async function fetchRemoteConfig(): Promise<CadrimilRemoteConfig | null> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
        const response = await fetch(CONFIG_URL, { signal: controller.signal });

        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }

        const data = (await response.json()) as RemoteConfigPayload;
        const config = data?.cadrimil;

        if (!isCadrimilConfig(config)) {
            throw new Error('Malformed app config');
        }

        await writeCachedConfig(config);
        return config;
    } catch (error) {
        console.warn('Failed to fetch app config, using cache:', error);
        return readCachedConfig();
    } finally {
        clearTimeout(timer);
    }
}
