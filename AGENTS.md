# AGENTS.md

Guia curto para agentes de IA que trabalharem neste repositório. O contexto completo está em `docs/lessons/cadrimil_lessons_learned.md`.

## Projeto

Cadrimil: app React Native/Expo (SDK 58) para cálculo de diárias militares. Dados remotos via JSON, missões no AsyncStorage, exportação `.cmil`/PDF. **Lançamento inicial somente Android**; iOS é pós-lançamento.

## Comandos

```bash
npm ci
npm run typecheck
npm run lint
npm run format:check
npm test
npm run e2e            # Android: device/emulador exclusivo + app release instalado
npx expo-doctor
```

Correções automáticas: `npm run lint:fix` e `npm run format`. Verificação completa: `npm run verify`.

## Estrutura

| Caminho                          | Responsabilidade                                                                                         |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `src/screens` / `src/components` | UI e interação                                                                                           |
| `src/context`                    | `ConfigContext` (realAds remoto), `DataContext` (dados remotos) e `MissionContext` (missão atual/salvas) |
| `src/services`                   | API (timeout/retry), appconfig remoto, storage versionado, cache                                         |
| `src/utils`                      | Regras puras: cálculos, datas, formatação, validação, import/export, PDF                                 |
| `src/constants`                  | Cores, estilos e identidade do arquivo `.cmil`                                                           |
| `plugins/`                       | Config plugins aplicados no `prebuild`                                                                   |
| `.maestro/`                      | Fluxos E2E Android                                                                                       |
| `docs/`                          | Lições, AdMob, E2E e checklist de loja                                                                   |

## Regras

- TypeScript strict; não use `any`, `@ts-ignore` ou `as never`.
- Imutabilidade: crie novos objetos/arrays.
- Valide dados em toda fronteira (API, cache, storage, arquivo importado).
- Datas de missão usam `yyyy-MM-dd` na persistência/exportação (`DateHelpers.toISOString`).
- Preserve valores históricos: não recalcule missões salvas com a tabela atual.
- `android/` e `ios/` são gerados e não versionados. Mudanças nativas vão em `app.config.ts` ou `plugins/`.
- O build release usa R8. A regra `-keep class * extends androidx.room.RoomDatabase { *; }` é obrigatória (Room/WorkManager) e é aplicada por `plugins/withRoomProguardRules.js`.
- Não adicione segredos. IDs do AdMob vêm de `EXPO_PUBLIC_ADMOB_*` no EAS, com `ADMOB_*`/`adConfig.js` como fallback.
- Anúncios são controlados por `realAds` em `https://apps.mabesi.dev/appconfig.json`: `false` usa a unidade de teste, `true` usa a unidade real. O bloco é sempre exibido.
- Antes de declarar concluído: typecheck, lint, format check e testes verdes. Mudou UI/fluxo? Rode o E2E em emulador.

## Antes de release

Ver `docs/store-release.md` e o checklist do README (AdMob real, versão/versionCode, build limpo, E2E, Data Safety, política publicada). Builds de loja fora do EAS exigem `CADRIMIL_STORE_BUILD=1` e `EAS_BUILD_PLATFORM=android` antes do prebuild.
