# Sweep invertido de marca — MRQ Cifras

Este diretório guarda a configuração do sweep que **protege a marca atual**. A reconstrução
nasceu de um mapa de produto próprio; nenhum código, asset, texto licenciado ou credencial
da origem foi copiado. O sweep abaixo garante que nada da identidade antiga continue no
projeto publicável.

## Configuração

`brand.json` lista:

- nomes proibidos: `Nota Franca`, `notafranca` e a tagline antiga `Cifras sem interrupção`;
- domínios proibidos: `notafranca.com` e `notafranca.com.br`;
- cor proibida: `#A78BFA`.

A pasta `replica/` é ignorada pelo sweep por padrão: nela, os nomes originais são
documentação de planejamento e não fazem parte do bundle.

## Como rodar

```bash
npm run brand:sweep
```

Ou diretamente:

```bash
python ../../../.agents/skills/replica-brand/sweep.py . --config replica/mrq-cifras-local/brand.json
```

Saída esperada: `Clean`. Qualquer ocorrência nos fontes, testes, assets ou projetos nativos
falha o comando e bloqueia a publicação. O resultado é registrado no ledger canônico do
plano antes de qualquer deploy.
