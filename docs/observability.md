# Observabilidade — plano e limites

O Cadrimil ainda **não envia telemetria**. Hoje existem apenas logs locais (`console.error/warn`) e o `AppErrorBoundary`, que evita tela branca e centraliza o ponto de captura.

## Estado atual

| Camada | O que existe |
|---|---|
| Erros de render | `src/components/AppErrorBoundary.tsx` (`componentDidCatch` → console) |
| API | `CadrimilApiError` com `retryable`, logs de timeout/JSON/contrato |
| Storage | Logs de corrupção e recusa de escrita; nenhum dado é descartado silenciosamente |
| Build | CI com typecheck, lint, testes, bundle e expo-doctor; E2E manual Android |

## Decisão pendente

Escolher um provedor (Sentry, Bugsnag, GlitchTip self-hosted) e um DSN por ambiente. Requisitos:

- DSN via variável do EAS (`SENTRY_DSN` ou equivalente), nunca no repositório.
- Desligado em desenvolvimento/testes por padrão.
- Source maps enviados no build de produção.
- Amostragem de transações desligada ou baixa; foco em erros.
- Revisão de privacidade antes de ligar (a política e o Data Safety precisam citar dados de diagnóstico).

## Eventos mínimos (sem PII)

| Evento | Quando | Dados permitidos |
|---|---|---|
| `app_error` | Error boundary / erro não tratado | stack, versão, plataforma, versão do SO |
| `api_load_failed` | Falha definitiva após retries | status HTTP, `retryable`, duração |
| `storage_corrupted` | Payload local inválido | apenas ocorrência, sem conteúdo |
| `mission_saved` | Salvamento bem-sucedido | quantidade de períodos, `incluirAED` |
| `mission_exported` | Exportação `.cmil`/PDF | formato, sucesso/falha |
| `import_finished` | Importação de arquivo | sucesso/falha e motivo genérico |
| `ad_reward` | Recompensa de anúncio | plataforma, sucesso/falha |

**Nunca enviar:** nome da missão, localidade, grupo, datas, valores, IDs de missão/período, conteúdo de `.cmil` ou qualquer texto digitado.

## Passos para integrar

1. Adicionar `src/services/errorReporting.ts` com `reportError(error, context)`; o boundary e os handlers assíncronos passam a chamar essa função.
2. Integrar o SDK escolhido dentro desse serviço (um único ponto de troca).
3. Configurar DSN no ambiente `production` do EAS e ativar apenas com `!__DEV__`.
4. Atualizar `PRIVACY_POLICY.html`, `docs/store-release.md` (Data Safety: “Diagnostics”) e o texto de consentimento, se aplicável.
5. Validar em build release: erro forçado no ErrorBoundary e evento visível no painel; garantir que missão/nome não aparecem no payload.

## Não objetivos

- Analytics de comportamento detalhado ou fingerprinting.
- Rastreamento entre apps.
- Envio de dados de missão, mesmo anonimizados, sem necessidade explícita e consentimento.
