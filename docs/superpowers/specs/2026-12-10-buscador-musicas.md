# Buscador de Músicas — Especificação

## Objetivo

Completar a página **Buscador de Músicas** do MRQ Cifras para pesquisar cifras na internet, importar uma cifra por link, conferir a prévia com vídeo e fonte, salvar na base local e abrir o resultado no editor.

## Escopo aprovado

- Manter a base local existente (`store.addSong`) como fonte de persistência.
- Adicionar na página do buscador um botão visível **Importar pelo link**.
- Reutilizar o `ImportLinkDialog` e os parsers existentes, sem duplicar lógica de importação.
- Exibir na prévia online:
  - título, artista, tom e capotraste;
  - cifra editável;
  - link da página de origem;
  - vídeo do YouTube quando a página fornecer uma referência válida;
  - link para abrir o vídeo original.
- Manter as ações **Salvar como nova cifra** e **Enviar para o editor**.
- Preservar a confirmação antes de salvar e a validação de URLs.
- Não executar HTML remoto, não expor segredos e respeitar as fontes permitidas pelo importador atual.

## Fora do escopo

- Criar backend ou nova tabela.
- Baixar vídeos ou letras protegidas.
- Garantir que todo resultado de busca tenha vídeo.
- Alterar o formato da entidade `Song`, que já suporta `youtubeUrl`, `sourceUrl` e `importedAt`.
