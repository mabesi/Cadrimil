/* eslint-disable @typescript-eslint/no-require-imports -- optional ad config files must be loaded defensively */
import { ExpoConfig, ConfigContext } from 'expo/config';

// Keep in sync with src/constants/missionFile.ts. Expo config evaluates this
// file in isolation, so local TypeScript modules cannot be imported here.
const MISSION_FILE_EXTENSION = 'cmil';
const MISSION_FILE_UTI = 'com.mabesi.cadrimil.mission';

// Single source of truth for the app version.
const { version: appVersion } = require('./package.json') as { version: string };

interface AdMobConfig {
    androidAppId?: string;
    iosAppId?: string;
    adUnitId?: string;
    androidAdUnitId?: string;
    iosAdUnitId?: string;
}

const TEST_ADMOB_IDS = {
    androidAppId: 'ca-app-pub-3940256099942544~3347511713',
    iosAppId: 'ca-app-pub-3940256099942544~1458002511',
    adUnitId: 'ca-app-pub-3940256099942544/5224354917',
};

const APP_ID_PATTERN = /^ca-app-pub-\d{16}~\d{10}$/;
const AD_UNIT_ID_PATTERN = /^ca-app-pub-\d{16}\/\d{10}$/;

function readEnv(name: string): string | undefined {
    const value = process.env[name]?.trim();
    return value ? value : undefined;
}

function loadLocalAdConfig(): AdMobConfig {
    try {
        return require('./adConfig') as AdMobConfig;
    } catch (error) {
        const code = (error as { code?: string }).code;

        if (code !== 'MODULE_NOT_FOUND') {
            throw new Error(`Erro ao carregar adConfig.js: ${String(error)}`);
        }
    }

    try {
        return require('./adConfig.example') as AdMobConfig;
    } catch (error) {
        throw new Error(
            `Não foi possível carregar adConfig.js nem adConfig.example.js: ${String(error)}`,
        );
    }
}

const localAdConfig = loadLocalAdConfig();

const isStoreBuild =
    process.env.EAS_BUILD_PROFILE === 'production' || process.env.CADRIMIL_STORE_BUILD === '1';

const androidAppId =
    readEnv('EXPO_PUBLIC_ADMOB_ANDROID_APP_ID') ??
    readEnv('ADMOB_ANDROID_APP_ID') ??
    localAdConfig.androidAppId ??
    TEST_ADMOB_IDS.androidAppId;
const iosAppId =
    readEnv('EXPO_PUBLIC_ADMOB_IOS_APP_ID') ??
    readEnv('ADMOB_IOS_APP_ID') ??
    localAdConfig.iosAppId ??
    TEST_ADMOB_IDS.iosAppId;
// A single rewarded unit is used by both platforms, matching the app config
// contract; the legacy platform-specific variables are still accepted.
const publicRewardedUnitId = readEnv('EXPO_PUBLIC_ADMOB_REWARDED_ID');
const androidAdUnitId =
    publicRewardedUnitId ??
    readEnv('ADMOB_ANDROID_REWARDED_UNIT_ID') ??
    localAdConfig.androidAdUnitId ??
    localAdConfig.adUnitId ??
    TEST_ADMOB_IDS.adUnitId;
const iosAdUnitId =
    publicRewardedUnitId ??
    readEnv('ADMOB_IOS_REWARDED_UNIT_ID') ??
    localAdConfig.iosAdUnitId ??
    localAdConfig.adUnitId ??
    TEST_ADMOB_IDS.adUnitId;

function validateProductionAdMobConfig(): void {
    if (!isStoreBuild) {
        return;
    }

    const buildPlatform = process.env.EAS_BUILD_PLATFORM;
    const validateAndroid = buildPlatform !== 'ios';
    const validateIos = buildPlatform !== 'android';
    const ids: string[] = [];
    let invalidFormat = false;

    if (validateAndroid) {
        ids.push(androidAppId, androidAdUnitId);
        invalidFormat ||= !APP_ID_PATTERN.test(androidAppId);
        invalidFormat ||= !AD_UNIT_ID_PATTERN.test(androidAdUnitId);
    }

    if (validateIos) {
        ids.push(iosAppId, iosAdUnitId);
        invalidFormat ||= !APP_ID_PATTERN.test(iosAppId);
        invalidFormat ||= !AD_UNIT_ID_PATTERN.test(iosAdUnitId);
    }

    const usesTestIds = ids.some((id) => Object.values(TEST_ADMOB_IDS).includes(id));

    if (usesTestIds || invalidFormat) {
        throw new Error(
            'AdMob: o build de produção não pode usar IDs de teste/exemplo. ' +
                'Configure EXPO_PUBLIC_ADMOB_ANDROID_APP_ID e EXPO_PUBLIC_ADMOB_REWARDED_ID ' +
                '(ou ADMOB_ANDROID_APP_ID/ADMOB_ANDROID_REWARDED_UNIT_ID) no ambiente ' +
                '"production" do EAS (eas env:set) ou no arquivo adConfig.js. ' +
                'Para builds de loja locais, exporte CADRIMIL_STORE_BUILD=1 antes do prebuild.',
        );
    }
}

validateProductionAdMobConfig();

export default ({ config }: ConfigContext): ExpoConfig => ({
    ...config,
    name: 'Cadrimil',
    slug: 'cadrimil',
    version: appVersion,
    orientation: 'portrait',
    icon: './assets/icon.png',
    userInterfaceStyle: 'light',
    ios: {
        supportsTablet: true,
        bundleIdentifier: 'com.mabesi.cadrimil',
        infoPlist: {
            // Declares .cmil as an imported document type so the app appears in
            // the iOS share/open sheet for mission files.
            UTImportedTypeDeclarations: [
                {
                    UTTypeIdentifier: MISSION_FILE_UTI,
                    UTTypeDescription: 'Missão do Cadrimil',
                    UTTypeConformsTo: ['public.json', 'public.data'],
                    UTTypeTagSpecification: {
                        'public.filename-extension': [MISSION_FILE_EXTENSION],
                    },
                },
            ],
            CFBundleDocumentTypes: [
                {
                    CFBundleTypeName: 'Missão do Cadrimil',
                    CFBundleTypeRole: 'Viewer',
                    LSHandlerRank: 'Owner',
                    LSItemContentTypes: [MISSION_FILE_UTI],
                },
            ],
        },
    },
    scheme: 'cadrimil',
    android: {
        adaptiveIcon: {
            foregroundImage: './assets/adaptive-icon.png',
            backgroundColor: '#465A37',
        },
        package: 'com.mabesi.cadrimil',
        // Used by local builds; EAS production uses appVersionSource=remote + autoIncrement.
        versionCode: 2,
        predictiveBackGestureEnabled: false,
        // Missions contain unit/local data and there is no server backup.
        allowBackup: false,
        // The dev client requests overlay permission for its floating menu.
        // Store builds do not need it and Play policy restricts its use.
        ...(isStoreBuild ? { blockedPermissions: ['android.permission.SYSTEM_ALERT_WINDOW'] } : {}),
        intentFilters: [
            {
                action: 'VIEW',
                data: [
                    {
                        scheme: 'file',
                        mimeType: '*/*',
                        pathPattern: `.*\\.${MISSION_FILE_EXTENSION}`,
                    },
                    {
                        scheme: 'content',
                        mimeType: '*/*',
                        pathPattern: `.*\\.${MISSION_FILE_EXTENSION}`,
                    },
                ],
                category: ['BROWSABLE', 'DEFAULT'],
            },
        ],
    },
    plugins: [
        './plugins/withRoomProguardRules',
        [
            'expo-splash-screen',
            {
                image: './assets/splash-icon.png',
                resizeMode: 'contain',
                backgroundColor: '#465A37',
            },
        ],
        [
            'react-native-google-mobile-ads',
            {
                androidAppId,
                iosAppId,
            },
        ],
    ],
    extra: {
        eas: {
            projectId: '80c6f68f-a84d-4cc4-8fe8-211ae8f0fb25',
        },
    },
});
