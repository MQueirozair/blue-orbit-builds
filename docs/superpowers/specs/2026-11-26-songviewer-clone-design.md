# SongViewer clone design

**Intenção:** deixar a página `/song` do app local com a mesma estrutura visual da tela `SongViewer` do Base44: fundo escuro imersivo, cabeçalho fixo com toolbar horizontal, barra de auto-scroll, título grande, badges de Tom/BPM, cifra em painel central, grade flutuante de partes e botões flutuantes de modo.

**Abordagem escolhida:** adicionar um `layout="clone"` ao `ChordViewer`, que já concentra estado e ações, em vez de criar uma segunda árvore de estado. A tela `/song` passa a usar esse layout e o `App` esconde o cabeçalho/rodapé globais nessa rota. Alternativa descartada: duplicar o estado do visualizador em um novo componente — risco de divergência e mais testes.

**Comportamento das partes:** no modo leitura, a cifra começa inteira; ao selecionar uma parte, mostra apenas daquela parte até a próxima, sem rolagem da música inteira. No modo performance o recorte já é o comportamento atual.

**Fora de escopo:** alterar o Base44, publicar, commitar/push, copiar códigos/assets proprietários ou mudar a identidade visual da marca.
