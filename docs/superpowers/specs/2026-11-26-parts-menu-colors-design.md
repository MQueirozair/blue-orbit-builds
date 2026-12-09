# Menu de partes e cores da cifra — design curto

## Intenção
O usuário apontou, clicando no Base44, duas diferenças no app local: o menu de partes precisa ser a coluna compacta e colorida da direita, e as cores da cifra precisam ser as mesmas do Base44. Nada será alterado no Base44.

## Abordagens consideradas
1. **Reaproveitar `SectionNavGrid` (escolhida)** — transformar o painel existente na coluna compacta, mantendo props e aria-labels. Evita duplicar estado de abertura e integração com `ChordViewer`.
2. Criar um componente novo `SectionNavCompact` e manter o grid antigo — duplicaria a lógica de seleção e deixaria dois menus competindo na mesma tela. Descartada.
3. Cores fixas no CSS — descartada: o app já permite personalização em Configurações; mudar só o CSS deixaria as cores salvas sobrescrevendo o novo padrão.

## Decisões
- Menu vertical fixo à direita, centrado, com abreviações (`INT`, `V1`…`V5`, `REF1`, `FIN`), largura pequena, altura máxima `70vh`, rolagem quando necessário. Botão ativo com `#00FF7F` opaco a `sectionNavOpacity`, texto preto e borda branca; inativo com a cor da seção, texto branco e borda branca 15%. Nome completo permanece no `title`.
- `abbreviateSection` segue o Base44: `V`/`REF`/`PR`/`PON` sempre com número (`V1`), demais só com número quando > 1.
- Paleta da cifra: `{}` `#f87171`, `()` `#fde047`, `<>` `#38bdf8`, `*...*` `#d8b4fe` em negrito; acordes `#fb923c`; cabeçalhos de seção `#4ade80`.
- Novos padrões em `DEFAULT_SETTINGS`. Configurações já salvas com os valores antigos exatos são migradas uma vez em `loadSettings`; qualquer personalização diferente é preservada.
- Aplicação via TDD: testes das abreviações, do menu, da paleta e da migração primeiro.

## Limites
- Não alterar Base44, não publicar, não commitar.
- Manter a funcionalidade atual de esconder/mostrar o menu e os aria-labels usados pelos testes existentes.
