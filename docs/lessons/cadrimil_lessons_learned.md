# Lições Aprendidas — Cadrimil (guia para agentes)

> Documento de transferência de conhecimento. O objetivo **não** é contar a história do Cadrimil, e sim dar a um agente de IA um conjunto de sinais, armadilhas e verificações que reduzam retrabalho em **qualquer** projeto — mobile, web, CLI ou automação.
>
> Leia as seções 1–5 antes de começar um projeto. Use a seção 9 como checklist e a seção 10 apenas quando o projeto for o Cadrimil.

## Metadados

| Campo | Valor |
|---|---|
| Projeto de origem | Cadrimil (React Native/Expo, cálculo de diárias militares) |
| Público | Agentes de IA e desenvolvedores que vão trabalhar em outros projetos |
| Última revisão | 05/12/2026 |
| Status | Documento vivo; revisar após incidentes e releases |
| Escopo | Processo do agente, verificação, design, comunicação e padrões reutilizáveis |
| Fora de escopo | Tutorial de React Native; detalhes de domínio ficam na seção 10 |

### Tags

| Tag | Uso |
|---|---|
| `BASE` | Deve fazer parte de qualquer projeto |
| `ADAPT` | Padrão reutilizável com variações |
| `SPEC` | Específico do Cadrimil/domínio |
| `ANTI` | Armadilha observada; evitar ativamente |

---

## 1. As 12 regras que mais evitam retrabalho

1. **Verifique o estado externo antes de inferi-lo.** Play Console, Expo/EAS, dispositivo, servidor e credenciais são fontes de verdade; um artefato instalado não é.
2. **Prove o artefato real.** Typecheck e testes verdes não garantem que o build release abre; rode o build que será distribuído.
3. **Trate migração de dados como operação destrutiva.** Se não conseguir resolver um valor histórico, não grave nada.
4. **Serialize todo read-modify-write.** Concorrência de storage é perda de dados silenciosa.
5. **Uma fonte de verdade por configuração.** Versão, IDs e flags não podem divergir entre arquivos/build/runtime.
6. **“Igual ao app X” não é especificação.** Confirme o comportamento observável com o usuário antes de implementar.
7. **Um device/emulador por vez.** Verifique quem mais está usando o aparelho e pare recursos ao terminar.
8. **Feche o loop com ferramenta, não com opinião:** lint, format, testes, bundle, build release, E2E, auditoria.
9. **Ações remotas têm dono:** push, build, submit, env vars e mudanças em repositórios externos exigem intenção clara.
10. **Diferencie “verificado” de “assumido”** no relatório final; assumido é dívida.
11. **Falhe fechado em produção.** Teste/real, schema futuro, storage corrompido e IDs inválidos devem bloquear, não degradar em silêncio.
12. **Deixe rastro:** testIDs, logs, checklists, commits pequenos e documentação atualizada no mesmo fluxo.

---

## 2. Erros de agente e de processo

Formato: **sintoma → causa → prevenção → sinal de alerta**. Os exemplos vêm do Cadrimil, mas o padrão se repete.

### 2.1 Inferência sem evidência

#### 2.1.1 Artefato instalado não representa o estado da loja
- **Sintoma:** o aparelho tinha `versionCode 18`; o agente concluiu que o próximo envio precisava ser ≥19 e documentou isso como bloqueador.
- **Causa:** inferiu o estado do Play a partir do APK instalado, sem consultar Play Console/Expo.
- **Prevenção:** ao lidar com versão/distribuição, peça ou consulte a fonte oficial (Play Console, EAS, dashboard). Registre a evidência (“Expo/Play: 2”).
- **Sinal de alerta:** números “antigos” no device, mensagens de downgrade, builds locais assinados com chave diferente.
- **Tag:** `ANTI`.

#### 2.1.2 Assumir que variáveis de ambiente existem
- **Sintoma:** o usuário afirmou que os IDs do AdMob estavam em variáveis do EAS; o CLI (inclusive a versão mais recente) retornou “No variables found”. Os IDs estavam em `adConfig.js`.
- **Causa:** confiar na memória/descrição sem executar o comando de leitura.
- **Prevenção:** rode `eas env:list --environment <env>`, `git check-ignore`, inspecione o archive (`eas build:inspect -s archive`) e documente onde cada valor realmente está. Não exponha segredos na saída.
- **Sinal de alerta:** “já está configurado”, “está no painel”, “deve estar no `.env`”.
- **Tag:** `BASE`.

#### 2.1.3 “Da mesma forma que o app X” ≠ intenção do usuário
- **Sintoma:** o MySplit ocultava o bloco de anúncio com `realAds: false`; o agente replicou isso. O usuário queria o bloco **sempre visível**, usando unidade de teste quando `false` e real quando `true`.
- **Causa:** inferir produto a partir do código de referência sem confirmar o comportamento desejado.
- **Prevenção:** antes de copiar um padrão de UX, descreva em uma frase o comportamento esperado (“com false aparece anúncio de teste; com true, real”) e peça confirmação. Código de referência informa implementação, não requisito.
- **Sinal de alerta:** palavras vagas (“igual”, “mesmo esquema”, “como no outro app”) sem critério de aceite.
- **Tag:** `ANTI`.

#### 2.1.4 Assumir que a tabela atual contém todos os dados antigos
- **Sintoma:** migração de missões legadas usava a tabela atual para preencher taxa ausente; quando o grupo/localidade não existia mais, a taxa virava `0` e o total histórico era regravado menor, silenciosamente.
- **Causa:** fallback `0` tratado como valor válido; ausência de teste com dado legado incompatível.
- **Prevenção:** migração deve **falhar fechada**: se qualquer valor obrigatório não resolver para um número positivo, não altere nem persista a entidade; tente novamente em outra carga. Teste com combinações removidas/renomeadas.
- **Sinal de alerta:** `getX() || 0`, `?? 0`, defaults silenciosos em dados históricos.
- **Tag:** `ANTI` (encontrado por revisão de código, não por teste comum).

#### 2.1.5 Assumir que o device está livre
- **Sintoma:** E2E falhava de forma intermitente porque outro agente/projeto trazia outro app para o primeiro plano no mesmo aparelho.
- **Causa:** ausência de coordenação de recurso compartilhado.
- **Prevenção:** confirme exclusividade, prefira emulador dedicado, verifique `adb devices` e processos (`expo start`, agentes) antes de rodar. Ao terminar, encerre emulador/Gradle e limpe dados de teste.
- **Sinal de alerta:** app errado no screenshot, falhas em passos aleatórios, “Stream Closed” do Maestro.
- **Tag:** `BASE`.

#### 2.1.6 Precedência de configuração não verificada de ponta a ponta
- **Sintoma:** o build validava um App ID real vindo de `adConfig.js`, mas o runtime lia somente `EXPO_PUBLIC_ADMOB_REWARDED_ID`; sem essa variável, servia anúncio de teste mesmo em produção.
- **Causa:** duas fontes para a mesma configuração e validação em um caminho diferente do consumo.
- **Prevenção:** uma única função de resolução por configuração, usada por build e runtime; teste a matriz de precedência. Se o build aceita uma fonte, o runtime precisa aceitá-la também — ou a fonte deve ser removida.
- **Sinal de alerta:** `.env`, `app.config`, `extra`, `process.env` e arquivos locais dizendo coisas diferentes.
- **Tag:** `BASE`.

#### 2.1.7 Artefato publicado pode estar desatualizado
- **Sintoma:** a política de privacidade “já publicada” no site ainda era a versão de 2024, enquanto o app tinha uma versão de 2026.
- **Causa:** sincronização manual entre app e site, sem verificação da URL ao vivo.
- **Prevenção:** trate documentação publicada como dependência externa: compare conteúdo, atualize a fonte, faça commit no repo do site e valide a URL com `curl`/navegador. Registre a URL canônica.
- **Sinal de alerta:** “já está no ar”, “foi publicado”, sem conferir a página.
- **Tag:** `BASE`.

### 2.2 Verificação insuficiente

#### 2.2.1 Testes verdes, release quebrado
- **Sintoma:** typecheck, lint e 90+ testes passavam; o APK release crashava ao abrir (`Failed to create an instance of androidx.work.impl.WorkDatabase`). O problema só apareceu no build minificado com R8; debug funcionava.
- **Causa:** pipeline validava JS, não o artefato nativo de distribuição.
- **Prevenção:** crie cedo um job/comando de **release build** e um smoke test em emulador/device. Em Android, valide R8/ProGuard, assinatura, manifesto e permissões. Guarde a regra de keep necessária em config plugin para sobreviver ao prebuild.
- **Sinal de alerta:** “só testamos no Metro/debug”; dependências antigas (WorkManager/Room) em apps modernos.
- **Tag:** `BASE`.

#### 2.2.2 Config não versionada escapando do lint
- **Sintoma:** `adConfig.js` tinha `androidAppId` e `adUnitId` duplicados (test e real); por sorte a última chave vencia. O ESLint só acusou quando foi executado depois de uma pergunta do usuário.
- **Causa:** arquivo gitignored tratado como “fora do código”; verificação rodada tarde.
- **Prevenção:** lint/format também em arquivos locais de config; revise diffs e execute `npm run verify` após qualquer mudança de configuração, mesmo que o arquivo não seja versionado. Prefira uma chave por ID e valores de teste em comentário.
- **Sinal de alerta:** chaves repetidas, múltiplos blocos “test/real”, config editada manualmente.
- **Tag:** `ANTI`.

#### 2.2.3 E2E frágil por seletores e estado
- **Sintomas observados:** texto parcial não casava (regex full-match), rolagem na direção errada, alerta de sucesso cobrindo a asserção, `clearState` necessário entre fluxos, fluxo quebrando quando o app era trocado no device.
- **Prevenção:** `testID` estável para controles; regex explícita (`.*texto.*`, escape de `?`, `$`, parênteses); `scrollUntilVisible` na direção correta; trate diálogos (`tapOn: OK`); cada fluxo começa com estado limpo; rode em device exclusivo.
- **Sinal de alerta:** fluxo verde uma vez e vermelho na seguinte sem mudança de código.
- **Tag:** `BASE`.

#### 2.2.4 Guarda de produção testada só no caminho feliz
- **Sintoma:** a validação de IDs de anúncio e o bloqueio de permissão só rodavam com `EAS_BUILD_PROFILE=production`; builds release locais/CI passavam direto.
- **Causa:** a intenção “isto é loja” foi inferida de uma variável que nem todo build define.
- **Prevenção:** crie um marcador explícito (`CADRIMIL_STORE_BUILD=1`) somado ao perfil EAS; teste positivo e negativo (IDs reais → passa; ID de teste → falha) e inspecione o manifesto gerado.
- **Sinal de alerta:** guardas condicionadas a variáveis que o caminho alternativo não define.
- **Tag:** `BASE`.

#### 2.2.5 Revisão de segurança/arquitetura tarde demais
- **Sintoma:** uma revisão de React encontrou um bug **alto** (migração zerando histórico) e uma revisão de segurança encontrou médios (importação sem confirmação, tamanho de `content://`, corrida de storage) **depois** de a feature ser considerada pronta.
- **Causa:** revisão tratada como etapa opcional/final.
- **Prevenção:** rode revisão independente (subagente read-only) antes de declarar concluído, com escopo explícito; corrija achados altos/médios e registre os residuais.
- **Sinal de alerta:** “os testes passam, então está pronto”.
- **Tag:** `BASE`.

#### 2.2.6 Não validar o artefato da nuvem
- **Sintoma:** o APK local passava no E2E, mas o pipeline EAS/artefato assinado diferente ainda não havia sido testado.
- **Prevenção:** baixe o artefato do EAS, confira `versionCode`/`versionName`/App ID no manifesto, instale (assinatura diferente exige desinstalar) e rode o smoke/E2E nesse artefato.
- **Sinal de alerta:** confiar só no build local/Metro.
- **Tag:** `BASE`.

### 2.3 Design e arquitetura

#### 2.3.1 Read-modify-write sem exclusão mútua
- **Sintoma:** salvar missão e migrar/recarregar a lista podiam se sobrepor; uma escrita antiga sobrescrevia a recém-salva.
- **Causa:** leitura fora do lock, mutação em memória, escrita posterior.
- **Prevenção:** ofereça uma operação `update(mutator)` que faça **read → mutate → write dentro do mesmo lock**. Teste com duas operações concorrentes e verifique que ambas persistem.
- **Sinal de alerta:** funções `save` que chamam `read` e depois `write` sem fila.
- **Tag:** `BASE`.

#### 2.3.2 Estado derivado sincronizado por efeito
- **Sintoma:** total da missão era `useState` atualizado em `useEffect`; reset de formulário usava `setState` dentro de `useLayoutEffect`.
- **Causa:** tentar “sincronizar” estado derivado.
- **Prevenção:** derive com `useMemo`/cálculo no render; para reset, remonte o componente com `key` em vez de efeitos de sincronização. `setState` em efeito só para dados externos (após `await`) ou assinaturas.
- **Sinal de alerta:** efeito cuja única função é copiar estado para outro estado.
- **Tag:** `BASE`.

#### 2.3.3 Componente definido dentro do render
- **Sintoma:** `AccordionItem` era recriado a cada render; a identidade mudava, o subtree desmontava e o estado se perdia.
- **Prevenção:** componentes em escopo de módulo; props explícitas (`expanded`, `onToggle`); `useCallback` para handlers. `React.memo` não ajuda se o tipo é recriado.
- **Sinal de alerta:** “componente helper” dentro da função da tela.
- **Tag:** `ANTI`.

#### 2.3.4 Configuração duplicada/fonte de verdade múltipla
- **Sintoma:** versão em `package.json` e `app.config.ts`; IDs de anúncio em env, arquivo local e exemplo; validação em um caminho e consumo em outro.
- **Prevenção:** uma fonte por valor (versão lê `package.json`; IDs com precedência documentada e uma função única); `versionCode` remoto gerenciado pelo EAS.
- **Sinal de alerta:** o mesmo número/ID aparece em dois lugares que podem divergir.
- **Tag:** `BASE`.

#### 2.3.5 Persistência tudo-ou-nada e backup único
- **Sintoma:** um registro inválido marcava todo o payload como corrompido e bloqueava escritas; o backup de corrupção era um único slot e podia ser sobrescrito.
- **Prevenção:** separe “vazio” de “corrompido”; preserve o payload original em chave de recuperação (não sobrescreva a primeira cópia); exponha o problema ao usuário; versione o schema e recuse versões futuras.
- **Sinal de alerta:** erro de parse retornando lista vazia e permitindo sobrescrever.
- **Tag:** `ANTI`.

#### 2.3.6 Importação tratada como confiável
- **Sintomas:** `content://` de qualquer app, cópia antes do limite de tamanho, importação silenciosa com calculadora vazia, chaves herdadas de protótipo em lookups.
- **Prevenção:** limite de bytes e de itens **antes/depois** da cópia; confirmação sempre; valide envelope/IDs/datas; `hasOwnProperty` em mapas vindos do usuário; escape de HTML em relatórios.
- **Sinal de alerta:** “o arquivo é do próprio app, então é seguro”.
- **Tag:** `BASE`.

#### 2.3.7 Fail-safe de anúncios e feature flags
- **Sintoma:** a flag remota `realAds` controla teste/real; a unidade real depende de env de build. Faltando env, o runtime usa teste (seguro), mas o build pode passar validando outro arquivo.
- **Prevenção:** unidade de teste é o default até a configuração carregar; anúncio real só com flag true **e** ID real; consentimento (UMP) apenas no caminho real; cache com timeout; documente a matriz de decisão e teste-a.
- **Sinal de alerta:** flag remota sem default seguro; servidor/config não assinado decidindo algo crítico.
- **Tag:** `ADAPT`.

#### 2.3.8 Error boundary sem estratégia de saída
- **Sintoma:** “tentar novamente” apenas limpa o erro; um erro determinístico re-crasha em loop.
- **Prevenção:** limite tentativas, ofereça ação alternativa e um ponto único para crash reporting; nunca renderize detalhe técnico bruto para o usuário.
- **Sinal de alerta:** fallback com botão que remonta o mesmo subtree sem mudar nada.
- **Tag:** `ADAPT`.

### 2.4 Comunicação dev ↔ agente

#### 2.4.1 Aprovação para ações remotas
- **Sintoma:** o agente commitou e esperou; o usuário precisou dizer “sim” para push. Em outro momento, “sim” autorizou push **e** upgrade de dependências; a intenção exata era ambígua.
- **Prevenção:** separe ações: commit local, push, build na nuvem, submit, alteração de env/segredo, mudança em outro repositório. Peça confirmação específica quando o custo/irreversibilidade for relevante; registre o que foi feito.
- **Sinal de alerta:** “sim” sem objeto explícito; ações de custo (build/submit) tratadas como triviais.
- **Tag:** `BASE`.

#### 2.4.2 Credenciais e ambientes pertencem ao desenvolvedor
- **Sintoma:** IDs reais estavam em arquivo local; variáveis do EAS não existiam; a conta/CLI era do usuário.
- **Prevenção:** nunca invente valores; leia de fontes autorizadas sem imprimir segredos; use comandos não interativos quando possível; se faltar credencial, bloqueie e peça. Não faça `curl | bash`/envio de dados para serviços externos sem consentimento.
- **Sinal de alerta:** “deve ser este ID”; chaves coladas em chat; logs com valores sensíveis.
- **Tag:** `BASE`.

#### 2.4.3 Mudanças do usuário durante a sessão
- **Sintoma:** o usuário alterou cores/splash enquanto o agente trabalhava; havia um asset binário e mudanças não formatadas.
- **Prevenção:** antes de commitar, inspecione `git diff`/status; não sobrescreva trabalho do usuário; rode formatador; agrupe em commit próprio e descreva o que veio do usuário.
- **Sinal de alerta:** arquivos modificados que o agente não tocou; assets binários inesperados.
- **Tag:** `ANTI`.

#### 2.4.4 Mudança de prioridade no meio do caminho
- **Sintoma:** iOS estava no backlog; o usuário determinou Android primeiro e iOS “última prioridade”. O agente precisou parar de investir em validação iOS.
- **Prevenção:** atualize o backlog, docs e checklists na hora; não continue trabalho de baixa prioridade por inércia. Registre a decisão no documento de lições/ADRs.
- **Sinal de alerta:** tarefas antigas ainda marcadas como próximas; esforço em plataforma que o usuário despriorizou.
- **Tag:** `BASE`.

#### 2.4.5 Escopo grande sem checkpoint
- **Sintoma:** sessões longas com build/emulador e servidor reiniciando; risco de perder trabalho e repetir passos.
- **Prevenção:** commits pequenos e push frequente; registre estado em doc/checklist; faça build antes de subir emulador; encerre recursos ao final; se o ambiente cair, continue do último commit em vez de repetir.
- **Sinal de alerta:** horas sem commit; “vou commitar tudo no fim”.
- **Tag:** `BASE`.

---

## 3. O que funcionou (reaproveitar)

| Prática | Por que funcionou | Tag |
|---|---|---|
| Sequência explícita de dívidas (lint → deps → schema → arquivo → iOS → testes) | Evitou saltos e retrabalho; cada passo foi verificável | `BASE` |
| Commits pequenos e convencionais | Reversão fácil, histórico legível, revisão por assunto | `BASE` |
| Validação de contrato em runtime na fronteira | Impediu dados parciais/quebrados na UI; falha clara | `BASE` |
| Fallback em camadas (API → cache → bundled) com banner de origem | Offline funcional e transparente | `ADAPT` |
| Timeout + retry seletivo (só transitórios) | Menos espera e menos tentativas inúteis | `BASE` |
| Cache monotônico por `updatedAt` | Evitou regressão silenciosa de tabela | `BASE` |
| Schemas versionados (storage v2, `.cmil` v1) com leitura legada | Evolução sem quebrar dados antigos | `BASE` |
| Migração que falha fechada | Preservou histórico quando a tabela não tinha a combinação | `BASE` |
| Fila/lock para storage | Eliminou perda por concorrência | `BASE` |
| E2E no APK release real com testIDs | Encontrou crash de R8 e regressões de UI que testes puros não veriam | `BASE` |
| Config plugin para mudança nativa (keep rules) | Sobrevive a `prebuild`/EAS; não depende de pasta gerada | `BASE` |
| Guardas de produção com teste positivo/negativo | Impede publicar ID de teste/permissão indevida | `BASE` |
| Revisões read-only por subagente | Encontraram bug alto de migração e médios de segurança | `BASE` |
| Docs curtas + domínio + checklists | Reduziram reexplicação e erros de inferência | `BASE` |
| CI com lint/format/typecheck/test/audit/doctor/bundle + actions pinadas | Feedback automático e menos supply-chain | `BASE` |
| `npm audit fix` sem `--force`, com verificação posterior | Corrigiu transitivos sem quebrar Expo | `BASE` |
| Build preview na nuvem validado no device antes de produção | Confirmou archive, assinatura e manifesto reais | `BASE` |

---

## 4. Checklists operacionais do agente

### 4.1 Antes de codar
- [ ] Li o `AGENTS.md`/README e os docs de domínio/arquitetura.
- [ ] Identifiquei a fonte de verdade de versão, IDs, flags e dados.
- [ ] Sei quais comandos provam o resultado (typecheck, lint, testes, build, E2E).
- [ ] Se a tarefa copia um padrão de outro app/projeto, descrevi o comportamento esperado e confirmei.
- [ ] Verifiquei device/emulador/credenciais/ambiente disponíveis.

### 4.2 Durante
- [ ] Mudanças pequenas e coesas; sem misturar refactor, feature e formatação.
- [ ] Dados históricos/migrações: nunca regravar sem valor resolvido; teste caso incompatível.
- [ ] Toda leitura-modificação-escrita passa por lock/transação.
- [ ] Toda fronteira (API, storage, arquivo, deep link, env) é validada.
- [ ] Não defini componente dentro de render nem sincronizei estado derivado por efeito.
- [ ] Não adicionei segredo; config local coberta por lint/format.

### 4.3 Antes de dizer “pronto”
- [ ] `npm run verify` (ou equivalente) verde.
- [ ] Bundle/build real gerado.
- [ ] Se mudou UI/fluxo crítico, E2E no device/emulador **release**.
- [ ] Revisei o diff inteiro, incluindo arquivos não versionados e assets.
- [ ] Registrei o que foi verificado vs assumido.
- [ ] Revisão independente (segurança/arquitetura) para mudanças de risco.

### 4.4 Antes de release
- [ ] Versão única e `versionCode`/build number coerentes com a loja.
- [ ] IDs reais; guarda de produção testada (positiva e negativa).
- [ ] Permissões revisadas e manifesto inspecionado.
- [ ] Política/Data Safety publicados e **verificados na URL**.
- [ ] Build EAS instalado em aparelho limpo; fluxo de primeira execução testado.
- [ ] Plano de rollback/feature flag remota documentado.
- [ ] Recursos encerrados (emulador, Gradle, Metro) e dados de teste limpos.

### 4.5 Device/emulador
- [ ] `adb devices` mostra apenas o alvo.
- [ ] Nenhum outro agente/Metro usando o aparelho.
- [ ] Build feito antes de subir emulador; daemons parados quando possível.
- [ ] Ao terminar: `pm clear`, fechar emulador, `gradlew --stop`.

---

## 5. Catálogo de anti-patterns

| Anti-pattern | Sintoma | Prevenção | Tag |
|---|---|---|---|
| Inferir estado da loja pelo device | `versionCode` errado no plano | Consultar Play/EAS | `ANTI` |
| Confiar em “já configurado” | Env vars inexistentes | Ler CLI/arquivo/archive | `ANTI` |
| Copiar UX de outro app sem requisito | Bloco de anúncio oculto quando deveria mostrar teste | Confirmar comportamento | `ANTI` |
| Default `0` em migração | Total histórico zerado | Falhar fechado; não gravar | `ANTI` |
| Read-modify-write sem lock | Save perdido | `update(mutator)` sob lock | `ANTI` |
| `setState` em efeito para estado derivado | Renders em cascata, regressões | `useMemo`/`key` | `ANTI` |
| Componente dentro de render | Estado reseta, subtree remonta | Escopo de módulo | `ANTI` |
| Config/versão duplicada | Divergência build/runtime | Fonte única | `ANTI` |
| Validar em um caminho e consumir em outro | Teste real some em produção | Resolver uma vez e reutilizar | `ANTI` |
| Storage tudo-ou-nada sem backup | Perda/bloqueio definitivo | Vazio ≠ corrompido; backup | `ANTI` |
| Importação confiável/sem limite | DoS, missão forjada, NaN | Limites, confirmação, `hasOwn` | `ANTI` |
| Guarda só no perfil de CI | Release local com ID de teste | Marcador explícito de loja | `ANTI` |
| E2E em debug/Metro | Crash de release não detectado | Build release + device | `ANTI` |
| Testar só build local | Artefato EAS diferente | Baixar e testar o artefato | `ANTI` |
| Revisão no fim | Bug alto descoberto tarde | Revisão antes de concluir | `ANTI` |
| Ações remotas sem objeto | Push/build/env inesperados | Confirmar ação específica | `ANTI` |
| Device compartilhado sem coordenação | E2E intermitente | Emulador dedicado/exclusividade | `ANTI` |
| Publicado ≠ atualizado | Política antiga no ar | Comparar/verificar URL | `ANTI` |
| `curl \| bash` em CI | Supply-chain | Versão fixa + checksum/action pinada | `ANTI` |
| Logar/erro bruto ao usuário | Vazamento/ruído | Mensagem genérica + log | `ANTI` |

---

## 6. Padrões técnicos reutilizáveis

### 6.1 Dados remotos e offline (`BASE`)
- Contrato validado em runtime; nunca `as` na fronteira.
- Fallback API → cache → bundled; mostre fonte e data.
- Timeout por tentativa; retry só para transitórios (rede, timeout, 5xx, 408, 429).
- Cache monotônico por `updatedAt`; descarte cache incompatível.
- Exija matriz completa quando a ausência de uma célula quebra a UI.

### 6.2 Persistência local (`BASE`)
- Repository com `schemaVersion`, `updatedAt`, envelope versionado.
- Leitura de legado com migração; versão futura recusada sem reescrever.
- Operações de escrita serializadas; migração inteira sob o mesmo lock.
- Corrupção: manter original em backup de recuperação, bloquear writes e avisar.
- Preserve snapshots históricos (preço/taxa) e `createdAt`; não recalcule registros antigos.

### 6.3 Arquivos e deep links (`ADAPT`)
- Envelope `format`/`schemaVersion`/`exportedAt`/`appVersion`/`data`.
- Importação aceita formato legado; recusa versão futura com mensagem clara.
- Datas date-only para evitar fuso.
- Limite de bytes e de itens; confirme sempre antes de substituir estado.
- `content://`: copie para cache, valide, apague; cheque tamanho antes se possível.
- Escape de HTML em relatórios; sanitize nome de arquivo; cuidado com chaves de protótipo.

### 6.4 Monetização/feature flags (`ADAPT`)
- Teste é o default seguro; real requer flag remota **e** ID real.
- Config remota com timeout e cache; falha mantém o último estado válido ou default seguro.
- IDs de app em build time; IDs de unidade em env pública documentada.
- Consentimento antes de anúncio real; não carregue anúncio desnecessariamente.
- Guarda de produção com teste positivo/negativo; bloqueie ID de teste/permissão de dev.

### 6.5 Build e nativo (`BASE`)
- Versão única; `versionCode` remoto + autoIncrement.
- `android/`/`ios/` gerados não versionados; mudanças nativas em `app.config.ts`/plugins.
- Release minificado exige regras de keep para libs antigas (Room/WorkManager); valide o build real.
- Bloqueie permissões de dev em produção; inspecione manifesto.
- CI: actions por SHA, `permissions: contents: read`, `persist-credentials: false`, concorrência.

### 6.6 Qualidade (`BASE`)
- Unit/integration para regras puras, storage, import/export e API mockada.
- E2E para fluxo crítico no artefato release, com `clearState` e testIDs.
- `verify` único; lint/format também em config local; audit e doctor no CI.
- Revisão read-only independente para segurança e arquitetura; registre residuais.

### 6.7 UX/arquitetura (`BASE`/`ADAPT`)
- Navegação tipada; safe area; header dentro do navigator quando a tela precisa de header próprio.
- Componentes genéricos com `accessibilityRole/Label/State`.
- Error boundary com retry limitado e ponto de crash reporting.
- Estado derivado calculado, não sincronizado; reset por `key`/remontagem.
- Diálogos e mensagens distintas por tipo de erro (validação, rede, domínio).

### 6.8 Privacidade e loja (`BASE`)
- Mapa de dados: coleta, armazenamento, compartilhamento, retenção.
- Política versionada, publicada e sincronizada com o app; verifique a URL.
- Data Safety/Nutrition Label coerentes com SDKs (ex.: AdMob/AD_ID).
- Exportação de dados sensíveis é ação explícita do usuário; avise.
- Backup automático desligado para dados locais sensíveis quando não houver criptografia.

---

## 7. Qualidade, testes e loops de feedback

### 7.1 Pipeline recomendada
```text
1. typecheck
2. lint + format check
3. unit tests (domínio, validação, storage, import/export)
4. integration tests (API mockada)
5. bundle/export
6. build release (R8/AAB/APK)
7. E2E/smoke no artefato real
8. npm audit / secret scan / permissões
9. revisão independente read-only
10. release + smoke em aparelho limpo
```

### 7.2 Casos que mais encontram bugs
- Migração com dado legado incompatível/renomeado.
- Duas escritas concorrentes no storage.
- Release minificado com libs antigas (R8/ProGuard).
- Importação de arquivo grande, conteúdo errado, chave de protótipo, datas invertidas.
- Config precedência build vs runtime (test/real).
- Primeira execução offline e com cache corrompido.
- Versão futura de schema (deve recusar sem reescrever).
- Seletores E2E com diálogos, scroll e regex.

### 7.3 O que revisões independentes encontraram aqui
- **Alto:** migração podia zerar total histórico.
- **Médio:** corrida de storage; importação sem confirmação; tamanho de `content://`; guarda de produção dependente de perfil.
- **Baixo:** chaves de protótipo, backup único, erro bruto, cache do PDF.
- Conclusão: o agente que escreveu o código tem pontos cegos; revisão separada compensa.

---

## 8. Evidências do Cadrimil (não são troféus, são cobertura)

| Item | Estado |
|---|---|
| Testes unitários/integração | 98 testes em 12 arquivos |
| E2E Android | 5 fluxos Maestro no APK release real |
| Auditoria | `npm audit` 0 vulnerabilidades |
| Builds | preview e produção (AAB) no EAS, testados no device |
| Bugs encontrados por E2E/build real | crash R8/WorkManager; regressões de fluxo |
| Bugs encontrados por revisão | migração histórica (alto), corrida de storage, importação, config |
| Dívidas | UI component tests, observabilidade, iOS pós-lançamento |

---

## 9. Checklist para um novo projeto

### Repositório e processo
- [ ] README real (stack, comandos, requisitos), LICENSE, `.gitignore` e `.easignore` revisados
- [ ] `AGENTS.md` curto, comandos de verificação, docs de domínio/arquitetura
- [ ] Commits convencionais pequenos; PR/issue templates; CONTRIBUTING
- [ ] Fonte única de versão; política de branch/release

### Código
- [ ] TypeScript strict; sem `any`/`@ts-ignore`/`as never`
- [ ] Lint + format + CI; config local também coberta
- [ ] Estrutura por feature; componentes fora do render; estado derivado correto
- [ ] Error boundary; navegação tipada; safe area; acessibilidade básica
- [ ] i18n desde o início se multi-idioma

### Dados
- [ ] Contrato documentado + validação runtime
- [ ] Cache/offline definido; timeout/retry seletivo; cache monotônico
- [ ] Storage versionado + migração; lock de escrita; corrupção com backup
- [ ] Snapshots históricos; export/import com envelope, limites e confirmação
- [ ] Datas date-only quando aplicável; timezone testado

### Monetização e privacidade
- [ ] Modelo definido; teste como default seguro
- [ ] IDs por ambiente; guarda de produção testada (positivo/negativo)
- [ ] Consentimento (UMP) e opções de privacidade
- [ ] Política publicada e verificada; Data Safety/Nutrition Label
- [ ] Mapa de dados e aviso de exportação sensível

### Build e operação
- [ ] Perfis EAS/CI; `versionCode` remoto; assets completos
- [ ] Build release minificado validado em device/emulador
- [ ] Manifesto/permissões inspecionados; permissões de dev bloqueadas
- [ ] CI: lint/format/typecheck/test/audit/doctor/bundle; actions pinadas, token read-only
- [ ] Observabilidade (crash/analytics) com privacidade; runbook de release/rollback

### Agentes
- [ ] `AGENTS.md` com comandos que **provam** o resultado
- [ ] Revisor independente read-only antes de concluir
- [ ] Device/credenciais com dono e confirmação para ações remotas
- [ ] Registrar lições por sintoma→causa→prevenção→evidência

---

## 10. Específico do Cadrimil

> Use esta seção só ao trabalhar neste app. Padrões genéricos estão nas seções 3–6.

### Domínio
- **Diária** por grupo × localidade; **último dia** 0,5 (padrão) ou 1,0.
- **AED** por militar; total = soma de militares dos períodos; individual = por período marcado, quantidade 1.
- **Missão** = períodos + snapshots históricos (`valorUnitario`, `aedValue`, `tabelaMeta`).
- **Minhas Missões** = somente períodos marcados; visão individual.
- Glossário completo: `docs/domain.md`.

### Arquitetura
- `DataContext` (API/cache) separado de `MissionContext` (missão atual/salvas) e `ConfigContext` (`realAds` remoto).
- `src/utils`: cálculos, datas, validação, import/export, PDF, migração.
- `src/services`: API, storage versionado, cache, config remota.
- `src/navigation`: stack/tabs tipados; header dentro das abas; Ajuda com header próprio.
- `plugins/withRoomProguardRules.js`: keep rule obrigatória para release minificado.
- `.maestro/`: 5 fluxos E2E Android (navegação, cálculo/AED, salvar/excluir, Minhas Missões, Ajuda/ads/política).

### Contratos
- API: `meta.schemaVersion=1`, `decretos`, `aed`, `grupos`, `localidades`, matriz completa `diarias`; links https.
- Storage v2: `{ schemaVersion: 2, updatedAt, missions }`; migra array legado; recusa versão futura.
- `.cmil` v1: `{ format: "cadrimil.mission", schemaVersion: 1, exportedAt, appVersion, data }`; importa legado sem envelope.
- Datas persistidas/exportadas: `yyyy-MM-dd` (`DateHelpers.toISOString`).

### Configuração e release
- `version` em `package.json` (1.0.2); `versionCode` remoto EAS (`autoIncrement`), atualmente 2 → próximo 3.
- AdMob: App ID/unidade via `EXPO_PUBLIC_ADMOB_*` no EAS (fallback `ADMOB_*`/`adConfig.js`); `realAds` em `https://apps.mabesi.dev/appconfig.json`; teste por default; UMP só no real.
- `CADRIMIL_STORE_BUILD=1` + `EAS_BUILD_PLATFORM=android` para build de loja local; EAS `production` já ativa.
- Android primeiro; iOS pós-lançamento.
- Comandos: `npm run verify`, `npm run e2e`, `npx expo-doctor`, `npx expo export --platform android`.
- Docs: `docs/admob.md`, `docs/e2e.md`, `docs/store-release.md`, `docs/closed-testing.md`, `docs/observability.md`.

### Dívidas conhecidas
- Sem testes de componentes de UI isolados.
- Sem provedor de observabilidade (plano em `docs/observability.md`).
- Cache da config remota sem expiração; instalador Maestro no CI sem checksum.
- PDFs temporários não são apagados.
- iOS sem validação em dispositivo.

---

## 11. Perguntas de transferência para outro projeto

1. Qual é a fonte de verdade de dados, configuração, versão e feature flags?
2. O app precisa funcionar offline? Qual o fallback e como o usuário sabe a origem?
3. Existem dados históricos? Como evitar recálculo/regressão?
4. Há concorrência de escrita? Qual o lock/transação?
5. Quais fronteiras recebem dados não confiáveis (API, arquivo, deep link, env)?
6. Como o build prova o artefato de distribuição, não só o código?
7. Qual é o default seguro de cada flag e o teste positivo/negativo da guarda de produção?
8. Quem é o dono do device/emulador/credenciais e como ações remotas são aprovadas?
9. O que uma revisão independente deve cobrir antes de “pronto”?
10. Quais documentos externos (política, site, store) precisam ser verificados na fonte?
11. O que é `BASE`, `ADAPT` e `SPEC` neste projeto?
12. Quais erros já se repetiram em outros projetos e podem ser prevenidos por checklist/CI?

---

## 12. Como manter este documento

Ao descobrir um problema relevante, acrescente uma entrada em **2** ou **5** com:

1. **Sintoma observável** (o que quebrou, com evidência).
2. **Causa raiz** (inferência, verificação ausente, design, comunicação).
3. **Prevenção reutilizável** (comando, teste, padrão, pergunta).
4. **Sinal de alerta** para reconhecer cedo.
5. **Tag** (`BASE`/`ADAPT`/`SPEC`/`ANTI`) e data.

Não registre diário de atividades. Se a lição só vale para o Cadrimil, coloque na seção 10. Se vale para qualquer projeto, mantenha nas seções 1–9. Revise este arquivo após cada release e após cada incidente que gerou retrabalho.

---

*Documento refatorado a partir das lições do Cadrimil em 05/12/2026. O antigo `docs/lessons/cadrimil.md` foi substituído por este arquivo.*
