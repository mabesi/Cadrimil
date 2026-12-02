# AdMob e configuração remota de anúncios

O Cadrimil usa o mesmo esquema dos outros apps Mabesi:

- **App ID** (nativo) vem do `app.config.ts` e é aplicado pelo plugin do AdMob.
- **Unidade premiada** vem de `EXPO_PUBLIC_ADMOB_REWARDED_ID` em build time.
- **Exibir anúncio real ou de teste** é decidido em runtime por `realAds`, lido de `https://apps.mabesi.dev/appconfig.json`.
- Enquanto `realAds` for `false` (ou a configuração ainda estiver carregando), o app usa a **unidade de teste oficial** do Google e o bloco de anúncio fica oculto.

## Fluxo

```text
App inicia
  └─ ConfigProvider
       ├─ default: realAds = false, loading = true
       ├─ fetch(EXPO_PUBLIC_CONFIG_URL || apps.mabesi.dev/appconfig.json), timeout 5s
       ├─ sucesso → aplica data.cadrimil e grava cache
       └─ falha   → usa o último cache válido; senão mantém realAds = false

HelpScreen
  ├─ realAds = false → só o botão DOAR; nenhum anúncio é carregado
  └─ realAds = true
       ├─ aguarda consentimento UMP (produção)
       ├─ adUnitId = EXPO_PUBLIC_ADMOB_REWARDED_ID || TestIds.REWARDED
       └─ mostra o bloco de anúncio (teste ou real conforme a unidade)
```

## appconfig.json

```json
{
  "cadrimil": {
    "realAds": false,
    "launched": "2025-12-04T00:00:00",
    "updated": "2025-12-04T00:00:00"
  }
}
```

- URL padrão: `https://apps.mabesi.dev/appconfig.json` (pode ser trocada por `EXPO_PUBLIC_CONFIG_URL`).
- `realAds` controla a exibição e a escolha da unidade; `launched`/`updated` são metadados.
- O objeto pode conter outros apps; o Cadrimil lê apenas `cadrimil`.
- Alterações valem na próxima abertura do app (não há atualização em tempo real).

### Ativar/desativar

- **Ativar anúncios reais:** publicar `realAds: true` no `appconfig.json`.
- **Desativar:** publicar `realAds: false` (padrão).
- Não há flag por usuário, por perfil EAS ou botão dentro do app.

## IDs e variáveis

| Variável | Lida em | Uso | Fallback |
|---|---|---|---|
| `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` | `app.config.ts` | App ID Android | `ADMOB_ANDROID_APP_ID` → `adConfig.js` → ID de teste |
| `EXPO_PUBLIC_ADMOB_IOS_APP_ID` | `app.config.ts` | App ID iOS | `ADMOB_IOS_APP_ID` → `adConfig.js` → ID de teste |
| `EXPO_PUBLIC_ADMOB_REWARDED_ID` | `app.config.ts` e `HelpScreen` | Unidade premiada (ambas as plataformas) | `ADMOB_*_REWARDED_UNIT_ID` → `adConfig.js` → unidade de teste |
| `EXPO_PUBLIC_CONFIG_URL` | `remoteConfig.ts` | URL do `appconfig.json` | `https://apps.mabesi.dev/appconfig.json` |

### Regra de escolha

```ts
const adUnitId =
    realAds && !configLoading && process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID
        ? process.env.EXPO_PUBLIC_ADMOB_REWARDED_ID
        : TestIds.REWARDED;
```

| `realAds` | `EXPO_PUBLIC_ADMOB_REWARDED_ID` | Unidade | Bloco visível |
|---|---|---|---|
| `false` | qualquer | teste (não carregada) | não |
| carregando | qualquer | teste (não carregada) | não |
| `true` | definida | real | sim |
| `true` | ausente/vazia | teste | sim (proteção contra build sem ID) |

## Como as variáveis chegam ao EAS

- O `.env` local é **ignorado pelo Git e pelo `.easignore`**; ele **não** entra no archive de build.
- Para builds na nuvem, configure as variáveis no ambiente do EAS:

```bash
eas env:set production --name EXPO_PUBLIC_ADMOB_ANDROID_APP_ID \
  --value "ca-app-pub-..." --visibility plaintext --non-interactive
eas env:set production --name EXPO_PUBLIC_ADMOB_REWARDED_ID \
  --value "ca-app-pub-.../..." --visibility plaintext --non-interactive
```

- Essas variáveis são `EXPO_PUBLIC_*`: ficam embutidas no bundle, então trate os valores como públicos (os IDs do AdMob aparecem no APK de qualquer forma).
- O `adConfig.js` local continua como fallback para builds disparados pelo EAS CLI (ele é incluído no archive porque o `.easignore` não o ignora). Builds via GitHub não têm esse arquivo e dependem das variáveis do EAS.

## Validação de produção

`app.config.ts` recusa build `EAS_BUILD_PROFILE=production` quando o App ID ou a unidade são de teste/formato inválido. A mensagem orienta a configurar `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` e `EXPO_PUBLIC_ADMOB_REWARDED_ID` (ou as variáveis `ADMOB_*`/`adConfig.js`).

## Consentimento e privacidade

- O UMP (`AdsConsent.gatherConsent`) roda em produção somente quando `realAds` é verdadeiro; com anúncios desativados não há solicitação de consentimento nem carregamento de anúncio.
- Os anúncios são solicitados com `requestNonPersonalizedAdsOnly: true`.
- “Opções de privacidade” aparece quando o UMP exige.
- O rewarded só é marcado como recebido no evento `EARNED_REWARD`; fechar antes não concede recompensa.

## Checklist

- [ ] App ID e unidade reais configurados no EAS (`production`).
- [ ] `realAds: false` durante testes fechados.
- [ ] Antes do lançamento, publicar `realAds: true` e reabrir o app para validar um anúncio real.
- [ ] Conferir o bloco de anúncio oculto com `realAds: false`.
- [ ] Revisar a política de privacidade/Data Safety se o comportamento mudar.
