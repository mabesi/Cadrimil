// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier/flat');

module.exports = defineConfig([
    expoConfig,
    prettierConfig,
    {
        rules: {
            // React Native text does not parse HTML entities, so raw quotes in
            // JSX text are safe and readable.
            'react/no-unescaped-entities': 'off',
        },
    },
    {
        ignores: ['dist/*', 'android/*', 'ios/*', '.expo/*', 'node_modules/*'],
    },
]);
