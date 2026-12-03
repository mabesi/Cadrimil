# Teste fechado — Android

Guia para a faixa de teste fechado do Play. O build de produção é gerado pelo EAS com `version` `1.0.2` e `versionCode` gerenciado remotamente (`3` no primeiro build).

## Estado deste build

| Item | Valor |
|---|---|
| Pacote | `com.mabesi.cadrimil` |
| Versão | `1.0.2` (`versionCode` remoto) |
| Anúncios | **teste** (`realAds: false` no `appconfig.json`) |
| iOS | fora do escopo desta fase |
| Dados | locais no aparelho; sem conta/servidor |

> Os anúncios exibidos nesta fase são os **de teste do Google**. Não é falha o rótulo “Test Ad”.

## O que os testadores devem validar

1. **Cálculo básico:** localidade, grupo, QTD, período de 1 dia e de vários dias; último dia 0,5 e 1,0.
2. **AED:** incluir/remover o adicional e conferir o total.
3. **Minhas Missões:** marcar um período, salvar e conferir o valor individual e o total do ano.
4. **Missões salvas:** salvar, editar, excluir, reabrir o app e confirmar persistência.
5. **Importação/exportação:** exportar `.cmil`, importar de volta, abrir `.cmil` compartilhado por WhatsApp/gerenciador (deve pedir confirmação).
6. **PDF:** gerar relatório e compartilhar; conferir nome, valores e referências legais.
7. **Offline:** ativar modo avião, reabrir o app e confirmar cálculo com a tabela em cache/embutida + aviso de origem.
8. **Ajuda:** abrir a Ajuda, rolar até o fim, conferir o link **Política de Privacidade** e os créditos.
9. **Anúncio:** abrir a Ajuda e tocar em “VER ANÚNCIO”; confirmar que carrega um anúncio de teste e que o app continua funcional.
10. **Regressões gerais:** navegação entre abas, voltar, rotação bloqueada, fonte grande do sistema.

## Como reportar

Enviar com:

- versão do app (`1.0.2`) e `versionCode` (Configurações → Apps → Cadrimil);
- modelo e versão do Android;
- passos para reproduzir;
- print/vídeo;
- se estava online ou offline.

## Roteiro de release notes (Play Console)

```text
Primeira versão do Cadrimil para teste fechado.

• Cálculo de diárias por período, grupo, localidade e quantidade de militares.
• Adicional de Embarque e Desembarque (AED) opcional.
• Minhas Missões com valores individuais.
• Histórico local com edição, exclusão e valores preservados.
• Exportação/importação de missões em .cmil e relatórios em PDF.
• Tabelas de valores, decretos e funcionamento offline.
• Ajuda com passo a passo e link da política de privacidade.

Anúncios nesta fase são de teste.
```

## Antes de promover para produção

- [ ] Corrigir os problemas reportados no teste fechado.
- [ ] Publicar `realAds: true` no `appconfig.json` e validar um anúncio real.
- [ ] Confirmar que o aviso de consentimento (UMP) aparece quando exigido.
- [ ] Revisar Data Safety e classificação de conteúdo no Play Console.
- [ ] Gerar o build final de produção e instalar em aparelho limpo.
- [ ] Verificar `versionCode` remoto (deve ser maior que o do teste fechado).

## Limitações conhecidas

- Dados ficam apenas no aparelho; não há sincronização entre dispositivos.
- O `.cmil`/PDF é compartilhado pelo app escolhido pelo usuário.
- AsyncStorage não tem criptografia adicional; a proteção depende do bloqueio do aparelho.
- iOS fica para depois do lançamento Android.
