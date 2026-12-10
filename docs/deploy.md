# Hospedagem web (Cloudflare Pages)

A hospedagem é **gratuita e estática**: o bundle em `dist/` roda sem servidor próprio. Cada dispositivo mantém o acervo local (IndexedDB na web) e sincroniza com o **Supabase** quando o usuário conecta a conta.

## Publicar

Publicar exige **go explícito do usuário**. Este repositório não publica nada automaticamente; os comandos abaixo são somente o procedimento documentado.

```bash
npm run build
npx wrangler pages deploy dist --project-name mrq-cifras
```

`wrangler.toml` define `pages_build_output_dir = "dist"`. No painel do Cloudflare Pages, aponte o projeto para este repositório ou use o comando acima. O domínio definitivo ainda precisa ser escolhido pelo usuário.

O projeto `mrq-cifras` **não tem repositório Git conectado** no painel, então um push na `main` não publica o site. Alternativa usada quando o terminal não está autenticado no Wrangler: gere o zip do `dist/` **sem** os instaladores grandes de `downloads/` (limite de 5 MiB no upload pelo painel) e envie em *Workers & Pages → mrq-cifras → Deployments → Create deployment*.

## Credenciais

- Crie um projeto no Supabase e rode a migração `supabase/migrations/20261206000000_create_mrq_records.sql` no SQL Editor.
- Injete `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` nas variáveis de ambiente do host. A chave **anon** é pública por desenho; a segurança vem das políticas RLS por `auth.uid()`.
- Nunca coloque a `service_role` no bundle, no host ou no chat: ela ignora RLS e só é usada por scripts locais de seed.
- Para o login Google, ative o provedor Google no Supabase com o Client ID e o Secret do Google Cloud, e adicione `https://<ref>.supabase.co/auth/v1/callback` às redirect URIs do Google Cloud.
- No Supabase, cadastre as Redirect URLs do app: `https://mrq-cifras.pages.dev/**` e `http://localhost:5173/**`.
- No Google Cloud (cliente OAuth usado pelo `VITE_GOOGLE_CLIENT_ID`), cadastre as **origens JavaScript autorizadas**: `https://mrq-cifras.pages.dev` e `http://localhost:5173`. Sem isso, o login direto mostra "Erro 400: origin_mismatch". Prévias pelo IP da rede local (ex.: `http://192.168.x.x:5174`) não funcionam para o login Google — o app mostra um aviso e sugere o site oficial ou "Entrar neste dispositivo".
- `VITE_GOOGLE_CLIENT_ID` continua opcional para o login de identidade local (nome, e-mail e foto).
- `.env.example` lista as variáveis sem valores. O `.env` local é ignorado pelo Git e não entra em `dist/`.

## Dados que nunca devem ser publicados

- `data/master.local.json` e `data/backup-raw.local.json` são fixture local, estão no `.gitignore` e não são copiados para `dist/` (o Vite copia somente `public/`).
- `public/_headers` marca `data/*` com `X-Robots-Tag: noindex, nofollow` e `Cache-Control: no-store` como defesa em profundidade.
- Cifras, usuários, grupos, conversas e demais registros ficam no banco local e na conta Supabase do próprio usuário; nada é enviado para a hospedagem.

## Verificação antes de publicar

```bash
npm test
npm run test:e2e
npm run build
```

O teste `tests/deploy/artifacts.test.ts` falha se o mestre local ou o `.env` aparecerem em `dist/`.
