# Publicação na loja (Android)

Checklist e respostas de referência para o Google Play. O lançamento inicial é **somente Android**; a ficha iOS fica para depois.

## Identidade

| Campo | Valor |
|---|---|
| App | Cadrimil |
| Package | `com.mabesi.cadrimil` |
| Versão atual | `1.0.2` / `versionCode 2` |
| Categoria sugerida | Ferramentas (Tools) |
| Público | Adultos (militares e usuários do cálculo de diárias) |
| Anúncios | Sim (AdMob, premiado opt-in) |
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

- Arquivo fonte: `PRIVACY_POLICY.html` (cobre dados locais, AdMob/UMP, `.cmil` e PDF).
- **Pendente:** publicar em uma URL estável e informar essa URL no Play Console. Sugestão: `https://apps.mabesi.dev/cadrimil/privacy`.
- Manter a data de revisão do documento alinhada à versão publicada.

## Checklist antes de enviar

> **versionCode:** o aparelho de teste tinha uma instalação anterior com `versionCode 18`. Se esse valor já foi enviado ao Play, o próximo envio precisa de `versionCode >= 19`. Confirme o maior valor já publicado em Play Console → App bundle explorer antes do build.

- [ ] IDs reais do AdMob configurados no ambiente `production` do EAS.
- [ ] `version` em `package.json` e `android.versionCode` atualizados, com `versionCode` maior que o último enviado.
- [ ] `npx expo run:android --variant release` ou build EAS instalado e aberto em aparelho limpo.
- [ ] `npm run e2e` verde em emulador Android.
- [ ] Política de privacidade publicada e URL preenchida.
- [ ] Data Safety respondido conforme a tabela acima.
- [ ] Declaração de anúncios e classificação de conteúdo revisadas.
- [ ] Screenshots: cálculo com período, resumo/total, Minhas Missões, Tabelas e Ajuda.
- [ ] Teste interno (internal testing) com militares antes do rollout.

## iOS (fora do escopo inicial)

A ficha, UTI/document type e validação em dispositivo ficam para uma fase posterior. O `app.config.ts` já declara o tipo `.cmil`, mas isso não substitui os testes em iOS.
