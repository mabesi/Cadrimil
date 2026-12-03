# Publicação na loja (Android)

Checklist e respostas de referência para o Google Play. O lançamento inicial é **somente Android**; a ficha iOS fica para depois.

## Identidade

| Campo | Valor |
|---|---|
| App | Cadrimil |
| Package | `com.mabesi.cadrimil` |
| Versão atual | `1.0.2` (versionCode remoto: 2 → próximo build 3) |
| Categoria sugerida | Ferramentas (Tools) |
| Público | Adultos (militares e usuários do cálculo de diárias) |
| Anúncios | Sim (AdMob, premiado opt-in; modo teste/real controlado por `realAds` remoto) |
| Conta | Não há login nem cadastro |

## Ficha da loja

**Nome:** Cadrimil

**Descrição curta (até 80 caracteres):**

> Cálculo de diárias militares, tabelas de valores e histórico de missões.

**Descrição completa (rascunho):**

> O Cadrimil auxilia militares no cálculo de diárias de viagem de forma rápida e offline.
>
> • Simule períodos e veja o valor total e o valor individual em Minhas Missões.
> • Consulte tabelas de diárias e AED vigentes.
> • Salve, edite, importe e exporte missões (`.cmil`).
> • Gere relatórios em PDF para conferência e compartilhamento.
> • Acesse os decretos e a legislação de referência.
> • Funciona sem internet usando a última tabela salva ou a tabela embutida.
>
> Os valores são calculados com base na tabela disponível no momento do lançamento e ficam salvos no aparelho. O app não exige conta e não envia suas missões para servidores.

> Ajuste o texto conforme o posicionamento final. Evite prometer atualização automática de tabela sem citar a fonte.

## Segurança dos dados (Google Play)

Responder de forma conservadora. O app não coleta dados diretamente, mas o SDK de anúncios pode coletar identificadores do dispositivo.

| Pergunta | Resposta sugerida |
|---|---|
| O app coleta ou compartilha dados do usuário? | Sim (por SDK de terceiros) |
| Dados coletados | Identificadores do dispositivo (ID de publicidade) |
| Dados compartilhados | Identificadores do dispositivo com o Google AdMob |
| Finalidade | Publicidade e prevenção a fraude |
| Coleta obrigatória? | Não para usar o app; anúncio é opt-in |
| Dados criptografados em trânsito? | Sim (HTTPS) |
| Usuário pode solicitar exclusão? | Sim: desinstalar o app ou limpar os dados do app; não há dados em servidor |
| Dados de missões | Ficam somente no aparelho (AsyncStorage); não são enviados |
| Arquivos `.cmil`/PDF | Gerados e compartilhados apenas por ação do usuário |

Se o crash reporting for adicionado no futuro, revisar esta seção (dados de diagnóstico).

## Permissões (APK release)

| Permissão | Origem | Observação |
|---|---|---|
| `INTERNET` | App | Buscar a tabela de valores |
| `ACCESS_NETWORK_STATE` | App/SDK | Detectar conectividade |
| `com.google.android.gms.permission.AD_ID` | AdMob | Necessária para anúncios; declarar no Data Safety |
| `ACCESS_ADSERVICES_AD_ID`, `..._ATTRIBUTION`, `..._TOPICS` | AdMob | Serviços de anúncios do Android |
| `WAKE_LOCK`, `FOREGROUND_SERVICE` | WorkManager/AdMob | Tarefas em segundo plano do SDK |
| `VIBRATE` | SDK de anúncios | Feedback do anúncio |
| `READ/WRITE_EXTERNAL_STORAGE` (`maxSdkVersion 32`) | Compartilhamento de arquivos | Apenas Android antigo |
| `SYSTEM_ALERT_WINDOW` | `expo-dev-client` | **Bloqueada em produção** via `android.blockedPermissions` quando `EAS_BUILD_PROFILE=production` |

## Classificação e políticas

- **Classificação de conteúdo:** ferramenta/utilitário, sem violência, conteúdo sexual, jogos de azar ou conteúdo gerado por usuário. Anúncios presentes → marcar "contém anúncios".
- **Público-alvo:** adultos. Não declarar como app infantil.
- **Notícias/governo:** não se aplica.
- **Permissões sensíveis:** nenhuma em produção (overlay removido).
- **Conta:** não há exclusão de conta; a exclusão de dados é local (desinstalar/limpar dados).

## Política de privacidade

- URL publicada: `https://apps.mabesi.dev/cadrimil/privacy_policy.html`.
- Fonte no site: repositório `mabesi/apps`, arquivo `cadrimil/privacy_policy.html` (também em `PRIVACY_POLICY.html` neste app).
- O conteúdo publicado deve ser mantido igual ao arquivo do app; após atualizar o repositório `apps`, confirme o deploy do GitHub Pages.
- Manter a data de revisão do documento alinhada à versão publicada.

## Checklist antes de enviar

> **versionCode:** o EAS gerencia o valor no modo `remote` com `autoIncrement` no perfil `production`. O valor local `2` (igual ao último publicado) inicializa o remoto; o próximo build de produção será `3`. Não é necessário rodar `eas build:version:set` neste momento. Se o valor remoto já existir com outro número, use `eas build:version:set -p android` para alinhar.
>
> **Build local de loja:** exporte `CADRIMIL_STORE_BUILD=1` e `EAS_BUILD_PLATFORM=android` antes do `expo prebuild`. Sem isso, o build local é tratado como teste e não valida IDs de anúncio nem remove `SYSTEM_ALERT_WINDOW`.

- [x] IDs reais do AdMob para Android em `adConfig.js`, incluído no archive do EAS. Variáveis `ADMOB_*` no EAS não estão configuradas; builds disparados pelo GitHub (sem o arquivo) precisam delas ou falharão na guarda de produção.
- [x] `version` em `package.json` em `1.0.2`; `versionCode` remoto inicializado pelo valor local 2 (`autoIncrement` gera 3).
- [ ] `npx expo run:android --variant release` ou build EAS instalado e aberto em aparelho limpo.
- [x] `npm run e2e` verde em dispositivo Android.
- [x] Política de privacidade publicada e URL preenchida.
- [ ] Manter `realAds: false` durante os testes fechados (exibe anúncio de teste) e publicar `realAds: true` no `appconfig.json` antes do rollout, validando um anúncio real.
- [ ] Revisar a política de privacidade e as opções de consentimento de anúncios.
- [ ] Data Safety respondido conforme a tabela acima.
- [ ] Declaração de anúncios e classificação de conteúdo revisadas.
- [ ] Screenshots: cálculo com período, resumo/total, Minhas Missões, Tabelas e Ajuda.
- [ ] Teste interno (internal testing) com militares antes do rollout.

## iOS (fora do escopo inicial)

A ficha, UTI/document type e validação em dispositivo ficam para uma fase posterior. O `app.config.ts` já declara o tipo `.cmil`, mas isso não substitui os testes em iOS.
