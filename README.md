# CADRIMIL APP

![Cadrimil Logo](./assets/logo_header.png)

**Cadrimil** é um aplicativo móvel desenvolvido com React Native e Expo para auxiliar militares no cálculo de diárias de viagem. O aplicativo permite simular valores a receber com base no posto/graduação, localidade e período da missão, além de fornecer acesso rápido às tabelas de valores e legislação vigente.

## 📱 Funcionalidades

- **Calculadora de Diárias**: Simule valores inserindo múltiplos trechos e localidades.
- **Gerenciamento de Missões**: Salve, edite e exclua seus cálculos para consulta futura.
- **Minhas Missões**: Registre as missões em que você participou e acompanhe apenas os seus valores individuais, sem os demais militares ou grupos.
- **Histórico preservado**: Missões salvas mantêm os valores de diárias e AED vigentes no momento do lançamento, mesmo após atualizações da tabela.
- **Importação e Exportação**: Exporte missões em `.cmil` (JSON com envelope versionado) e importe arquivos `.json` ou `.cmil`, inclusive os gerados por versões anteriores. O app reconhece e abre arquivos `.cmil` diretamente pelo sistema.
- **Tabelas de Valores**: Consulte valores atualizados de diárias e Adicional de Embarque/Desembarque (AED).
- **Funcionamento offline**: Usa a última tabela salva no dispositivo ou a tabela embutida no app quando a API não está acessível.
- **Legislação**: Acesso rápido aos decretos que regulamentam as indenizações.
- **Relatórios em PDF**: Gere e compartilhe o detalhamento dos cálculos em formato PDF.
- **Interface Moderna**: Design profissional e minimalista, com gradientes e identidade visual própria.
- **Ajuda e Suporte**: Guia passo a passo integrado e opção de doação.

## 🛠️ Tecnologias

- **React Native** (0.88.1) - Framework mobile
- **Expo SDK** (~58.1.1) - Plataforma de desenvolvimento
- **React** (19.3.0)
- **TypeScript** (~6.0.3) - Desenvolvimento tipado
- **React Navigation** (7.x) - Navegação (Stack e Bottom Tabs)
- **AsyncStorage** (^2.2.0) - Persistência de dados local
- **Google Mobile Ads / AdMob** (^16.5.0) - Anúncios
- **date-fns** (^4.1.0) - Manipulação de datas
- **Vitest** (^5.1.1) - Testes unitários
- **Maestro** - Testes E2E Android
- **Expo Dev Client** (~58.0.22) - Development builds
- **Expo Print** (~58.0.9) e **Expo Sharing** (~58.0.24) - Geração e compartilhamento de PDF
- **Expo Document Picker** (~58.0.5) e **Expo File System** (~58.0.16) - Importação e exportação de arquivos
- **Expo Linear Gradient** (~58.0.4) - Estilização visual

> `prop-types` é mantido como dependência direta porque `react-native-picker-select` o importa em runtime, embora não o declare no próprio `package.json`. Pelo mesmo motivo, `@react-native-picker/picker` permanece como peer dependency do picker.
>
> `expo-system-ui` é usado apenas para aplicar `userInterfaceStyle` no Android; não há import direto no código.

## 📋 Pré-requisitos

- Node.js 24 LTS (ou 22.13+) — versão suportada pelo Expo SDK 58 (`nvm use` lê o `.nvmrc`)
- npm — o projeto utiliza `package-lock.json`
- Android Studio com SDK e emulador para builds Android locais
- Xcode (macOS) para builds iOS locais
- EAS CLI para builds na nuvem: `npm install -g eas-cli`
- Conta Expo para builds via EAS

> **Expo Go não é suportado.** O projeto utiliza módulos nativos (AdMob, picker, etc.), portanto é necessário usar um development build.

## ⚙️ Configuração inicial

Os IDs do AdMob seguem o mesmo esquema dos outros apps Mabesi. O **App ID nativo** é lido pelo `app.config.ts` nesta ordem:

1. `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` / `EXPO_PUBLIC_ADMOB_IOS_APP_ID`;
2. `ADMOB_ANDROID_APP_ID` / `ADMOB_IOS_APP_ID` (legado);
3. `adConfig.js` local (não versionado);
4. `adConfig.example.js` versionado, com IDs de teste do Google.

A **unidade premiada** é escolhida em runtime: com `realAds: true` e `EXPO_PUBLIC_ADMOB_REWARDED_ID` definida, usa a unidade real; caso contrário, usa a unidade de teste oficial. O bloco de anúncio é sempre exibido.

| Variável | Uso |
|---|---|
| `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` | App ID Android (`ca-app-pub-...~...`) |
| `EXPO_PUBLIC_ADMOB_IOS_APP_ID` | App ID iOS (`ca-app-pub-...~...`) |
| `EXPO_PUBLIC_ADMOB_REWARDED_ID` | Bloco premiado (`ca-app-pub-.../...`) |
| `EXPO_PUBLIC_CONFIG_URL` | URL do `appconfig.json` remoto |
| `ADMOB_*` | Nomes legados, ainda aceitos como fallback |

O modo de anúncio vem de **`https://apps.mabesi.dev/appconfig.json`**:

```json
{
  "cadrimil": { "realAds": false, "launched": "...", "updated": "..." }
}
```

Com `realAds: false` (ou enquanto a configuração carrega), o app exibe o bloco usando a **unidade de teste** do Google. Ao publicar `realAds: true`, a próxima abertura do app passa a usar a unidade real. A configuração tem timeout de 5s e cache local; se a rede falhar, mantém o último valor válido ou o padrão `false` (teste).

Para desenvolvimento local, copie o arquivo de exemplo e preencha os IDs reais quando estiverem disponíveis:

```bash
cp .env.example .env
```

O `.env` não é versionado. Outra opção é copiar `adConfig.example.js` para `adConfig.js` e editar os valores.

> **Como os IDs chegam ao EAS:** o `.env` é ignorado pelo Git **e pelo `.easignore`**, então não entra no archive. Para builds na nuvem, use variáveis `EXPO_PUBLIC_*` no EAS (ver abaixo). O `adConfig.js` continua como fallback para builds disparados pelo EAS CLI, pois o `.easignore` não o ignora; builds via GitHub não têm esse arquivo. As variáveis de ambiente sempre têm precedência.
>
> No Android, os IDs reais estão no `adConfig.js` e no ambiente `production` do EAS. O `iosAppId` atual é o ID de teste do Google e o iOS está fora do escopo do lançamento inicial. Mantenha **uma única chave por ID**: chaves duplicadas (test + real) fazem a última vencer e quebram o lint.

### Variáveis no EAS

Para builds na nuvem, configure as variáveis no ambiente `production`:

```bash
eas env:set production --name EXPO_PUBLIC_ADMOB_ANDROID_APP_ID \
  --value "ca-app-pub-...~..." --visibility plaintext --non-interactive
eas env:set production --name EXPO_PUBLIC_ADMOB_REWARDED_ID \
  --value "ca-app-pub-.../..." --visibility plaintext --non-interactive
# Opcional, quando o iOS entrar no escopo:
# eas env:set production --name EXPO_PUBLIC_ADMOB_IOS_APP_ID --value "ca-app-pub-...~..." --visibility plaintext --non-interactive
```

As variáveis `EXPO_PUBLIC_*` são embutidas no bundle (trate os IDs como públicos; eles aparecem no APK de qualquer forma). O ambiente `production` já tem `EXPO_PUBLIC_ADMOB_ANDROID_APP_ID` e `EXPO_PUBLIC_ADMOB_REWARDED_ID` configuradas. Os perfis do `eas.json` apontam para `development`, `preview` e `production`.

> Referência completa do esquema: [`docs/admob.md`](./docs/admob.md).

> Builds de produção com IDs de teste/exemplo ou em formato inválido são bloqueados pelo `app.config.ts`. Durante o desenvolvimento, os IDs de teste oficiais do Google são usados automaticamente.

## 🚀 Instalação e execução

1. **Clone o repositório**
```bash
git clone https://github.com/mabesi/cadrimil.git
cd cadrimil
```

2. **Instale as dependências**
```bash
npm ci
```

> Use `npm install` caso precise adicionar ou atualizar dependências.

3. **Gere e instale o development build**

   Com um emulador ou dispositivo conectado:
   ```bash
   npm run android  # Android (expo run:android)
   npm run ios      # iOS (expo run:ios, requer macOS/Xcode)
   ```

   Esses comandos geram a pasta nativa `android/`/`ios/` localmente e instalam o app no dispositivo ou emulador.

4. **Inicie o servidor de desenvolvimento**

   Depois que o development build estiver instalado:
   ```bash
   npm start
   # ou
   npx expo start --dev-client
   ```

5. **Alternativa: development build via EAS**
   ```bash
   eas login
   eas build --platform android --profile development
   ```
   Instale o APK gerado no dispositivo e execute `npm start` para conectar ao Metro.

## 📦 Build para Produção

### Android APK (Preview)
```bash
eas build --platform android --profile preview
```

### Build de Produção
```bash
eas build --platform android --profile production
# iOS fica para uma fase posterior ao lançamento Android:
# eas build --platform ios --profile production
```

> Para um bundle de loja gerado localmente (fora do EAS), exporte `CADRIMIL_STORE_BUILD=1` **e** `EAS_BUILD_PLATFORM=android` antes do `expo prebuild`; isso ativa a validação de IDs reais e remove `SYSTEM_ALERT_WINDOW`. Builds de teste/E2E não usam essa flag.

> O projeto já está vinculado a um projeto EAS em `app.config.ts`. Execute `eas login` antes dos builds na nuvem.
>
> Checklist de ficha, Data Safety e política de privacidade: [`docs/store-release.md`](./docs/store-release.md).

### Checklist de release

- [x] Configurar os IDs reais do AdMob para Android em `adConfig.js`; o arquivo entra no archive do EAS (verificado com `eas build:inspect`) e o fallback por `ADMOB_*` continua tendo precedência.
- [x] Manter `version` em `package.json` como fonte única (`1.0.2`).
- [x] `versionCode`: o valor local `2` inicializa o modo remoto; com `autoIncrement`, o próximo build de produção será `3`.
- [x] Publicar a política de privacidade em `https://apps.mabesi.dev/cadrimil/privacy_policy.html`.
- [ ] Revisar a política de privacidade e as opções de consentimento de anúncios.
- [ ] Validar cálculo, edição, exportação/importação `.cmil` e geração de PDF.
- [x] Rodar `npm run e2e` em dispositivo Android com o APK release.
- [ ] Gerar o build de produção e instalar em um dispositivo limpo.

## 🗂️ Estrutura do App

```
cadrimil/
├── src/
│   ├── components/       # Componentes reutilizáveis (Header, Buttons, Cards)
│   ├── constants/        # Cores, estilos globais e dados estáticos
│   ├── context/          # Gerenciamento de estado (DataContext e MissionContext)
│   ├── navigation/       # Configuração de rotas (Stack e Tabs)
│   ├── screens/          # Telas do aplicativo (Calculator, Missions, Help, etc.)
│   ├── services/         # Serviços (API e armazenamento local)
│   ├── types/            # Definições de tipos TypeScript
│   └── utils/            # Funções utilitárias (Cálculos, Formatação, PDF e Validação da API)
├── assets/               # Imagens e ícones
├── app.config.ts         # Configuração do Expo
├── adConfig.example.js   # Exemplo de IDs do AdMob (versionado)
├── adConfig.js           # IDs locais do AdMob (não versionado)
├── .env.example          # Exemplo das variáveis ADMOB_*
├── eas.json              # Perfis de build do EAS
└── App.tsx               # Ponto de entrada da aplicação
```

> A pasta `android/` é gerada localmente por `expo run:android`/prebuild e não é versionada.

### Documentação

| Documento | Conteúdo |
|---|---|
| [`docs/domain.md`](./docs/domain.md) | Glossário e regras de negócio que não podem regredir |
| [`docs/e2e.md`](./docs/e2e.md) | Testes E2E Android com Maestro |
| [`docs/store-release.md`](./docs/store-release.md) | Ficha, Data Safety e checklist de publicação |
| [`docs/closed-testing.md`](./docs/closed-testing.md) | Roteiro do teste fechado e release notes |
| [`docs/observability.md`](./docs/observability.md) | Plano de telemetria e limites de privacidade |
| [`docs/admob.md`](./docs/admob.md) | Configuração de anúncios e consentimento |
| [`docs/lessons/cadrimil_lessons_learned.md`](./docs/lessons/cadrimil_lessons_learned.md) | Lições aprendidas e guia de transferência para agentes |

## 🧪 Qualidade

```bash
npm run verify     # typecheck + lint + format check + testes + expo-doctor
```

Use `npm run lint:fix` e `npm run format` para corrigir automaticamente. As regras do Prettier ficam em `.prettierrc.json` (4 espaços no código, aspas simples, largura 100) e o ESLint em `eslint.config.js` desliga apenas as regras que não se aplicam ao React Native, mantendo `eslint-config-prettier` para evitar conflitos.

O workflow `.github/workflows/ci.yml` executa `npm ci`, lint, format check, typecheck, testes e `expo-doctor` em pushes para `master` e pull requests. O workflow manual `.github/workflows/e2e-android.yml` gera o APK release em um emulador Android e roda os fluxos Maestro sob demanda.

### Testes E2E (Android)

Os fluxos de ponta a ponta usam Maestro e rodam em dispositivo/emulador Android:

```bash
npx expo run:android --variant release --no-bundler  # instala o app com bundle embutido
npm run e2e                                          # executa .maestro/flows
```

Pré-requisitos, cobertura, testIDs e diagnóstico estão em [`docs/e2e.md`](./docs/e2e.md). O lançamento inicial é **somente Android**; iOS fica para uma fase posterior.

## 📄 Licença

Este projeto está licenciado sob a [MIT License](./LICENSE).

## ⚠️ Isenção de Responsabilidade

O uso desta ferramenta, para qualquer finalidade, ocorre por sua conta e risco, sendo de sua inteira responsabilidade as implicações legais decorrentes.

É também responsabilidade do usuário final conhecer e obedecer a todas as leis locais, estaduais e federais aplicáveis. Os desenvolvedores não assumem responsabilidade e não são responsáveis por qualquer mau uso ou dano causado por este programa.

## 👨‍💻 Autor

**Plinio Mabesi**
- GitHub: [@mabesi](https://github.com/mabesi)
- Email: pliniomabesi@gmail.com

## 🤝 Contribuição

Contribuições, issues e solicitações de funcionalidades são bem-vindas! Leia o [`CONTRIBUTING.md`](./CONTRIBUTING.md) antes de abrir um PR.

## ⭐ Apoie o projeto

Dê uma ⭐️ se este projeto te ajudou!

---

Feito com ❤️ por Plinio Mabesi
