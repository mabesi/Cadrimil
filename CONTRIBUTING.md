# Contribuindo com o Cadrimil

Obrigado pelo interesse. O projeto é um app React Native/Expo para cálculo de diárias militares, com lançamento inicial **somente Android**.

## Antes de começar

- Node.js 24 LTS (ou 22.13+)
- Android Studio/SDK para builds locais
- Development build (o Expo Go não é suportado por causa dos módulos nativos)
- Maestro instalado se for mexer em fluxos E2E (`docs/e2e.md`)

```bash
npm ci
npm run typecheck
npm run lint
npm test
```

Ou, para rodar toda a verificação de uma vez:

```bash
npm run verify
```

## Fluxo de trabalho

1. Abra uma issue descrevendo o problema ou a proposta.
2. Crie uma branch curta a partir de `master` (`feat/…`, `fix/…`, `docs/…`).
3. Faça commits pequenos, em [Conventional Commits](https://www.conventionalcommits.org/):
   `feat:`, `fix:`, `refactor:`, `test:`, `docs:`, `chore:`, `ci:`.
4. Antes de abrir o PR, rode:

```bash
npm run verify   # typecheck + lint + format + testes + expo-doctor
```

5. Para mudanças de UI ou fluxo principal, rode também o E2E em um emulador Android:

```bash
npx expo run:android --variant release --no-bundler
npm run e2e
```

6. Abra o PR preenchendo o template e descreva como validou.

## Regras de código

- TypeScript strict; evite `any`, `@ts-ignore` e `as never`.
- Não mute estado: crie novos objetos/arrays.
- Regras de negócio puras ficam em `src/utils` e precisam de teste.
- Valide dados nas fronteiras (API, storage, importação de arquivo).
- Textos de UI em português; valores em BRL.
- Não adicione segredos ao repositório. Use `.env`/`adConfig.js` (não versionados) ou variáveis do EAS.
- Mudanças nativas devem passar por `plugins/` ou `app.config.ts`, porque `android/` é gerado e não versionado.

## Privacidade e anúncios

- Missões ficam no aparelho; não envie dados de missão para servidores.
- Novas coletas de dados ou SDKs exigem atualização de `PRIVACY_POLICY.html` e `docs/store-release.md`.
- Anúncios seguem opt-in, com consentimento UMP em produção.

## Dúvidas

Abra uma issue ou entre em contato com o mantenedor (@mabesi).
