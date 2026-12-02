import React, { createContext, useContext, useEffect, useState } from 'react';
import { CadrimilRemoteConfig, fetchRemoteConfig } from '../services/remoteConfig';

interface ConfigContextType extends CadrimilRemoteConfig {
    loading: boolean;
}

const defaultConfig: CadrimilRemoteConfig = {
    realAds: false,
    launched: '2025-12-04',
    updated: '2025-12-04',
};

const ConfigContext = createContext<ConfigContextType>({
    ...defaultConfig,
    loading: true,
});

export const useConfig = () => useContext(ConfigContext);

export function ConfigProvider({ children }: { children: React.ReactNode }) {
    const [config, setConfig] = useState<CadrimilRemoteConfig>(defaultConfig);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let mounted = true;

        fetchRemoteConfig().then((remoteConfig) => {
            if (!mounted) return;

            if (remoteConfig) {
                setConfig(remoteConfig);
            }
            setLoading(false);
        });

        return () => {
            mounted = false;
        };
    }, []);

    return (
        <ConfigContext.Provider value={{ ...config, loading }}>{children}</ConfigContext.Provider>
    );
}
