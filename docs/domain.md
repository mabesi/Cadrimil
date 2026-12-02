# Domínio — Cadrimil

Glossário curto para manter cálculo, UI e documentação falando a mesma língua.

| Termo | Significado no app |
|---|---|
| **Diária** | Valor devido por dia de missão para um militar, definido por grupo × localidade. |
| **Período (trecho)** | Intervalo (`dataInicio`–`dataFim`) com grupo, localidade e quantidade de militares. Uma missão tem um ou mais períodos. |
| **Missão** | Agrupamento de períodos com nome, data de criação, AED opcional e valores históricos. |
| **Grupo** | Círculo hierárquico (ex.: `A` — Comandantes, `B` — Oficiais-Generais). Chave da matriz de diárias. |
| **Localidade** | Faixa de destino (`1` — BR, MN, RJ e SP; `2` — Demais capitais; `3` — Demais cidades). |
| **Último dia** | Regra de contagem do último dia do período: **0,5** por padrão; **1,0** quando “Contar último dia como diária inteira” está marcado. |
| **QTD** | Quantidade de militares do grupo naquele período. Multiplica o valor das diárias do trecho. |
| **AED** | Adicional de Embarque e Desembarque. No app é **por militar** e, quando incluído, multiplica pela soma de militares de todos os períodos da missão. |
| **Valor total** | Soma de todos os períodos + AED (quando incluído), considerando todos os grupos/militares. |
| **Minhas Missões / valor individual** | Visão apenas dos períodos marcados com `registrarEmMinhasMissoes`, calculada com quantidade 1 e AED por período. Não herda a quantidade do grupo. |
| **Valores históricos** | Snapshots gravados na missão (`valorUnitario` por período, `aedValue`, `tabelaMeta`) para não recalcular registros antigos com a tabela atual. |
| **Tabela** | JSON remoto (`api.json`) com `meta`, decretos, AED, grupos, localidades e matriz de diárias. Fallback: cache local → JSON embutido. |
| **`.cmil`** | Arquivo de missão do Cadrimil. Envelope versionado (`format`, `schemaVersion`, `exportedAt`, `appVersion`, `data`); importação aceita o formato legado sem envelope. |
| **Storage v2** | Envelope local `{ schemaVersion: 2, updatedAt, missions }` no AsyncStorage; o array legado é migrado na primeira leitura. |
| **Schema remoto** | `schemaVersion: 1`; a validação exige todas as combinações grupo × localidade. |
| **Decretos** | Base legal exibida na aba Decretos e referenciada no PDF. |

## Regras que não podem regredir

1. Histórico é imutável: editar tabela não altera missões já salvas.
2. Importação/exportação usam datas `yyyy-MM-dd` para evitar deslocamento de fuso.
3. Missão editada preserva `dataCriacao`.
4. Storage corrompido não é sobrescrito.
5. Payload remoto/local de versão futura não é lido nem reescrito.
6. AED individual é por período marcado; AED total é pela soma de militares dos períodos (regra ainda pendente de validação formal).
7. O cálculo bloqueia períodos sem valor de diária para o par grupo × localidade.

## Fora do escopo

- O app não processa pagamento, não substitui a norma oficial e não valida a elegibilidade do militar.
- Não há conta de usuário nem sincronização entre dispositivos; o intercâmbio é por arquivo.
