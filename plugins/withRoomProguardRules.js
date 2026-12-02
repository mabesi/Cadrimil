const fs = require('fs');
const path = require('path');
const { withDangerousMod } = require('expo/config-plugins');

const ROOM_KEEP_RULE = '-keep class * extends androidx.room.RoomDatabase { *; }';

const ROOM_KEEP_BLOCK = `
# androidx.room 2.2.5 (transitive from Google Mobile Ads) only keeps the
# database class, so R8 strips the members of the generated WorkDatabase_Impl
# that WorkManager loads via reflection. Without this rule the release build
# crashes on startup with "Failed to create an instance of WorkDatabase".
${ROOM_KEEP_RULE}
`;

/**
 * Appends the Room/WorkManager keep rule to the generated ProGuard file so the
 * minified release build survives prebuild and EAS builds.
 */
module.exports = function withRoomProguardRules(config) {
    return withDangerousMod(config, [
        'android',
        async (config) => {
            const proguardFile = path.join(
                config.modRequest.platformProjectRoot,
                'app',
                'proguard-rules.pro',
            );

            if (fs.existsSync(proguardFile)) {
                const content = fs.readFileSync(proguardFile, 'utf8');

                if (!content.includes(ROOM_KEEP_RULE)) {
                    fs.appendFileSync(proguardFile, ROOM_KEEP_BLOCK);
                }
            }

            return config;
        },
    ]);
};
