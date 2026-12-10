# Importação online de cifras — Especificação de publicação

## Objetivo

Publicar o fluxo completo do MRQ Cifras para localizar, importar e revisar
cifras externas antes de salvá-las no acervo local.

## Escopo entregue

- Página `/importer` com busca no acervo e botão **Importar pelo link**.
- Abas no buscador para acervo local, busca na internet, limpeza de letras e sugestões de acordes.
- Importação limitada a links HTTPS de Cifra Club, Cifras.com.br e Banana Cifras.
- Alternativa de copiar e colar quando o site bloquear a leitura automática.
- Prévia editável com título, artista, tom, capotraste, letra e acordes.
- Detecção opcional de referências do YouTube, com miniatura, abertura para conferência e remoção.
- Ações de salvar como nova cifra ou enviar ao editor.
- Nenhum conteúdo externo é salvo antes da confirmação explícita do usuário.

## Restrições

- Não executar scripts ou HTML remoto; somente analisar texto/HTML retornado.
- Não contornar autenticação, captcha, paywall ou bloqueio de acesso.
- Exibir orientação para uso legítimo e conferência do conteúdo externo.
- Falhas de proxy devem oferecer a alternativa de colagem manual.

## Aceitação

- Build de produção e suíte automatizada passam.
- A aplicação publicada responde em `https://mrq-cifras.pages.dev/`.
- A rota `/importer` carrega sem erro de runtime.
