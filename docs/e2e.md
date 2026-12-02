# Testes E2E (Android)

Fluxos de ponta a ponta do Cadrimil com [Maestro](https://maestro.mobile.dev/). Nesta fase o alvo é **somente Android**; iOS fica para depois do lançamento.

## Pré-requisitos

- Android SDK com `adb` no PATH
- Dispositivo físico ou emulador conectado (`adb devices` deve listar um `device`)
- Maestro instalado:

```bash
curl -Ls "https://get.maestro.mobile.dev" | bash
```

- App instalado no dispositivo:

```bash
# build local com bundle embutido (não precisa do Metro durante os testes)
npx expo run:android --variant release --no-bundler
```

> O build release precisa das regras de ProGuard adicionadas pelo plugin `plugins/withRoomProguardRules.js`. Sem elas o R8 remove os membros do `WorkDatabase_Impl` do Room/WorkManager e o app crasha na inicialização. O plugin roda automaticamente no `prebuild`/EAS.

> Para iterar em mudanças de UI, um development build com `npx expo start --dev-client` também funciona; o Maestro só precisa do app aberto e do bundle carregado.

## Execução

```bash
npm run e2e            # roda todos os fluxos no device conectado
npm run e2e:studio     # abre o Maestro Studio para inspecionar a árvore de UI

# com mais de um device conectado (ou para isolar o teste):
maestro --device emulator-5554 test .maestro/flows
```

> Use um device/emulador **exclusivo** durante a execução. Outro development build ativo no mesmo aparelho (por exemplo, outro projeto com `expo start --dev-client`) pode trazer o app dele para o primeiro plano e quebrar os fluxos.

Os fluxos ficam em `.maestro/flows/` e os blocos reutilizáveis em `.maestro/subflows/`.

## Fluxos

| Arquivo | Cobertura |
|---|---|
| `01-navegacao.yaml` | Abre o app limpo, valida as 4 abas, estado vazio de missões, tabelas e decretos |
| `02-calculo.yaml` | Preenche localidade, grupo e quantidade, adiciona período, inclui AED e limpa o formulário com confirmação |
| `03-salvar-missao.yaml` | Salva uma missão, confere na aba Missões, expande o ano e exclui a missão |
| `04-minhas-missoes.yaml` | Marca um período em Minhas Missões, salva e confere a visão individual e o total |
| `05-ajuda.yaml` | Abre a Ajuda, valida a doação, o bloco de anúncio visível (unidade de teste com `realAds: false`) e o link da política de privacidade |

Cada fluxo começa com `launchApp: clearState: true`, então o AsyncStorage é zerado e os testes são independentes.

## Seletores

Prefira `testID` (estável, independente de texto) para controles:

| testID | Componente |
|---|---|
| `tab-calculo`, `tab-missoes`, `tab-tabelas`, `tab-decretos` | Abas inferiores |
| `mission-name-input` | Nome da missão |
| `localidade-select`, `grupo-select` | Seletores nativos |
| `qtd-input` | Quantidade de militares |
| `add-period-button` | Adicionar/atualizar período |
| `incluir-aed-checkbox` | Incluir AED |
| `save-mission-button`, `pdf-report-button`, `reset-calculator-button` | Ações do cálculo |
| `import-mission-button` | Importar `.cmil`/`.json` |
| `help-button` | Abrir ajuda |

Textos visíveis (por exemplo `'Valores de Diárias'`) também podem ser usados, mas exigem escape de regex quando contêm caracteres especiais (`\(`, `\$`).

## Escopo atual

- **Coberto:** navegação, cálculo de período, AED, limpeza do formulário, salvar/excluir missão, a visão de Minhas Missões e a Ajuda com o bloco de anúncio visível (unidade de teste).
- **Fora do escopo automatizado:** importação/exportação de arquivo (share sheet e seletor de documentos do sistema), geração de PDF (share sheet) e consentimento de anúncios (UMP). Esses fluxos continuam manuais até existir uma estratégia estável de mock/stub no dispositivo.

## CI

O workflow manual `.github/workflows/e2e-android.yml` executa `prebuild`, `assembleRelease` e os fluxos Maestro em um emulador Android (API 35). Ele não roda em todo push para não consumir ~20 minutos de runner; dispare em **Actions → E2E Android → Run workflow** antes de releases.

## Problemas comuns

- `adb devices` vazio: autorize a depuração USB no aparelho e reconecte.
- Fluxo para no seletor nativo: confirme que o `testID` do `CustomSelect` está presente e que o diálogo abriu; use `npm run e2e:studio` para inspecionar.
- Texto não encontrado por causa de rolagem: use `scrollUntilVisible` em vez de `assertVisible` para elementos abaixo da dobra.
- App crasha logo após abrir no release: confira se o `proguard-rules.pro` gerado contém `-keep class * extends androidx.room.RoomDatabase { *; }`. Sem isso o R8 quebra o WorkManager (usado pelo Google Mobile Ads).
- `INSTALL_FAILED_UPDATE_INCOMPATIBLE`: o aparelho tem uma instalação assinada com outra chave. Desinstale a versão anterior (`adb uninstall com.mabesi.cadrimil`) e instale de novo.
- `INSTALL_FAILED_VERSION_DOWNGRADE`: existe uma versão com `versionCode` maior instalada; desinstale antes de testar.
- Avast/antivírus alerta "app suspeito" em builds assinados com a chave de debug: é falso positivo comum de sideload. Dispense o alerta ou adicione uma exceção para o Cadrimil antes de rodar os fluxos.
- Build release com IDs reais do AdMob: os fluxos não abrem anúncios, então o consentimento não bloqueia os testes.
- Emulador fecha sozinho (SIGSEGV) durante builds pesados: gere o APK antes de iniciar o emulador; em máquinas sem KVM, use `-gpu swiftshader_indirect` e evite rodar build e emulador ao mesmo tempo.
