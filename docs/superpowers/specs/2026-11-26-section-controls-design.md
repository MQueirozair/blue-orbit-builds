#_controle de partes da cifra — desenho

## Intenção

O usuário observou o Presentation Mode do Base44 e pediu duas coisas: (1) levar o menu flutuante de partes da música para todos os lugares do app que exibem cifra; (2) criar uma barra de versos/partes no fundo da tela, com a parte selecionada destacada quando o usuário clica numa parte. No Base44, clicar numa parte (por exemplo `INT`) pinta o botão ativo de verde-água (`rgba(0,255,127,0.85)`), usa abreviações (`INT`, `REF1`, `PR1`, `SOL`, `V1`), mostra o nome completo no `title` e rola a cifra até essa parte. Não existe barra inferior no Base44 — ela é uma adição pedida pelo usuário.

## Objetivos

- Criar um componente reutilizável de barra inferior de partes, fixo ao fundo, com rolagem horizontal quando houver muitas partes.
- Reunir menu flutuante e barra inferior num único controle compartilhado, para que todas as telas com cifra tenham o mesmo comportamento e visual.
- Ao selecionar uma parte: destacar o botão correspondente tanto no menu flutuante quanto na barra inferior, e rolar a cifra até a seção escolhida (quando a tela tiver um container rolável).
- Preservar o vocabulário visual já usado pelo app: abreviações, cores por tipo de seção, ativo em `#00FF7F`/`rgba(0,255,127,0.85)` com borda branca e texto escuro, nome completo no `title`.

## Não objetivos

- Alterar, publicar ou "commitar" nada no Base44; ele é apenas referência visual, somente leitura.
- Mudar as regras de cor da cifra já concluídas (`[]` verde, `{}` vermelho, `()` amarelo, `;` cinza claro itálico, acordes laranja `#fb923c`).
- Mudar `SongPrintExport`/`sheetHtml`: a impressão é estática e não deve ganhar controles flutuantes.
- Introduzir dependências externas ou refatorar o player de vídeo.

## Restrições

- Projeto local `mrq-cifras-local`, React + TypeScript + Vitest, sem git.
- Responder em português; o usuário delegou a execução e não quer perguntas.
- Nenhuma chave, client ID ou segredo deve aparecer na conversa.
- Código novo em clean room; nada do JSX/CSS do Base44 é copiado.
- Validação obrigatória: testes direcionados, `npm test` completo e `npm run build`.

## Abordagens consideradas

1. **Controle compartilhado separado da cifra (escolhida).** Um componente `SheetSectionControls` recebe as seções e o estado ativo e renderiza `SectionNavGrid` + nova `SectionVerseBar`. Cada tela continua renderizando seu `ChordSheet` e seu próprio container de rolagem, mas passa a usar o mesmo par de controles. Mantém os comportamentos específicos de `ChordViewer` (playback) e `VideoCarouselPlayer` (loop) intactos e evita duplicação de UI.
2. **Colocar os controles dentro de `ChordSheet`.** Menos alteração nos call sites, mas transformaria o renderizador puro da cifra num componente com estado e lógica de navegação, misturando responsabilidades e atrapalhando o HTML de impressão.
3. **Duplicar os controles em cada tela.** Rejeitada: seis consumidores, alta chance de divergência visual e comportamental.

## Decisões de implementação

- `SectionVerseBar` é presentacional: props `sections`, `activeKey?`, `activeLine?`, `compact?`, `opacity?`, `onSelect`. Usa os helpers existentes de abreviação e cor de seção, `role="tablist"` com `aria-selected`, e aplica o destaque ativo.
- `SheetSectionControls` compõe `SectionNavGrid` (já existente, à direita) e `SectionVerseBar` (nova, ao fundo), compartilhando as mesmas props de seleção e opacidade.
- Cada consumidor continua dono do estado ativo e da função de seleção/rolagem, pois `ChordViewer` e `VideoCarouselPlayer` já têm lógica própria de playback/loop.
- Telas sem seções não renderizam controles. Impressão permanece sem controles.
- Os testes devem cobrir: abreviação e título completo, destaque da parte ativa nos dois controles, chamada de `onSelect`, ausência de controle quando não há seções, e integração em cada consumidor que exibe cifra.
