# Hospedagem web (Cloudflare Pages)

A hospedagem é **gratuita e estática**: o bundle em `dist/` roda sem servidor próprio e o banco fica no dispositivo de cada usuário (IndexedDB na web). O Google Drive é o mestre único; o app só envia o que foi autorizado pelo usuário.

## Publicar

Publicar exige **go explícito do usuário**. Este repositório não publica nada automaticamente; os comandos abaixo são somente o procedimento documentado.

```bash
npm run build
npx wrangler pages deploy dist --project-name mrq-cifras
```

`wrangler.toml` define `pages_build_output_dir = "dist"`. No painel do Cloudflare Pages, aponte o projeto para este repositório ou use o comando acima. O domínio definitivo ainda precisa ser escolhido pelo usuário.

## Credenciais

- Crie um OAuth Client no Google Cloud Console com escopo `drive.file`.
- Injete `VITE_GOOGLE_CLIENT_ID` (e, se necessário, `VITE_GOOGLE_REDIRECT_URI`) nas variáveis de ambiente do host — nunca no código, no chat ou no bundle.
- Não existe client secret no bundle: o fluxo é PKCE, com redirect e verifier em `sessionStorage`.
- `.env.example` lista as variáveis sem valores. O `.env` local é ignorado pelo Git e não entra em `dist/`.

## Dados que nunca devem ser publicados

- `data/master.local.json` e `data/backup-raw.local.json` são fixture local, estão no `.gitignore` e não são copiados para `dist/` (o Vite copia somente `public/`).
- `public/_headers` marca `data/*` com `X-Robots-Tag: noindex, nofollow` e `Cache-Control: no-store` como defesa em profundidade.
- Cifras, usuários, grupos, conversas e demais registros ficam apenas no banco local e no Drive do próprio usuário; nada é enviado para a hospedagem.

## Verificação antes de publicar

```bash
npm test
npm run test:e2e
npm run build
```

O teste `tests/deploy/artifacts.test.ts` falha se o mestre local ou o `.env` aparecerem em `dist/`.
