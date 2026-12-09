# MRQ Cifras — a música continua

App de cifras, repertórios e ensaios para **web, Windows, macOS, Android e iOS**, reconstruído em clean-room a partir do nosso próprio mapa de produto em `../replica/`. Nenhum código, asset, logo, texto licenciado ou credencial de terceiros foi copiado. Nome, paleta e conteúdo de exemplo são próprios.

## Rodar

```bash
npm install
npm run dev        # web: http://localhost:5173
npm run build      # checagem TS + bundle em dist/
npm run preview    # serve o bundle
npm run electron   # app desktop (após npm run build)
npm run dist:win   # instalador NSIS (Windows)
npm run dist:mac   # .dmg/.app (macOS, requer runner macOS)
npm run icons      # regenera build/icons/*.ico e *.icns do favicon.svg
npm run db:local   # recria data/mrq-cifras-local.db com dados fictícios
npm run cap:sync   # copia dist/ para android/ e ios/
npm run cap:android # abre o projeto Android no Android Studio
npm run cap:ios    # abre o projeto iOS no Xcode (somente macOS)
```

## Apps mobile

Os projetos `android/` e `ios/` foram gerados pelo Capacitor (`com.mrq.cifras`). O banco do app é um SQLite local (`mrq-cifras.db`) na área privada do dispositivo; a web usa IndexedDB e o Electron usa `mrq-cifras.sqlite`. O adaptador é escolhido em tempo de execução: Capacitor → Electron → navegador.

```bash
npm run build
npm run cap:sync
npm run cap:android   # ou abra ios/App/App.xcworkspace no Xcode
```

O build e a assinatura iOS exigem **macOS** com Xcode; o projeto iOS pode ser gerado no Windows, mas não compilado aqui. O app não guarda credenciais no bundle; a sincronização usa o Supabase configurado no host.

## Hospedagem web

O bundle estático usa Cloudflare Pages (`wrangler.toml`, saída `dist/`). O procedimento, as variáveis injetadas no host (`VITE_GOOGLE_CLIENT_ID`, `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`) e a regra de que **publicar exige go explícito** estão em [`docs/deploy.md`](docs/deploy.md). `data/master.local.json`, `data/backup-raw.local.json` e `.env` nunca entram no bundle.

## Banco local de teste

`npm run db:local` cria `data/mrq-cifras-local.db` (SQLite) com 23 tabelas do schema da arquitetura e 33 registros fictícios — dois usuários locais, três cifras, um repertório com setlist, grupo, evento, escala, notas, comentários, enquete, conversa, auditoria e assinatura `free`. É um fixture isolado: **não é o banco de produção e não é usado pelo app web**, que continua gravando em `localStorage`. Serve para testar consultas, constraints e futura camada de dados.

### Base real ligada na primeira abertura

`imports/mrq-cifras-local-db.json` (233 cifras do backup de 2025-11-05) é carregado por `src/lib/db/imported.ts` no boot. O app mescla essas cifras com o que já existe no dispositivo — repertórios, grupos, notas e perfil locais ficam intactos — e grava a marca `mrqcifras.importedDb` para não repetir a carga. Em builds o JSON vira um chunk separado, carregado sob demanda.


O `.env` deste diretório contém apenas valores locais de teste (`DATABASE_URL` apontando para o SQLite e endpoints do FCC/Ollama já ativos nesta máquina). Nenhum segredo real deve ser colocado nele; em produção, injete as variáveis no host. O `.gitignore` exclui `.env` e `*.db`.

## O que já funciona (vertical slice)

- Home com contadores, recentes, devocional e grade de ferramentas.
- Biblioteca: filtro alfabético, busca por título/artista/trecho, filtros de estilo/artista/tom, ordenação, estimativa local de BPM, editar/excluir.
- Editor: seções, inserção de acordes, recuo, marcadores, preview ao vivo, contadores, checagem de título duplicado, validação de URL.
- Visualizador: transposição em 36 tons, ± semitons, zoom, seções com pedal (← → / Espaço), loop, mostrar/ocultar acordes, imprimir/PDF, notas privadas e comentários.
- Repertórios: criar/editar, categoria, data/local/líder, tags, compartilhamento público/grupo, adicionar e reordenar músicas, transposição por música e global, preview transposto, apresentar (setlist/pedal), baixar JSON.
- Offline: dados no dispositivo, indicador de uso (limite 5 MB), backup e restauração de JSON.
- Groups, conta, transpositor, dicionário de acordes, Bíblia (conteúdo de domínio público), devocional, enquetes, chat, admin, ajuda e galeria.
- `/landing`: página de apresentação com o ângulo “a música continua”, screenshot real, preço e FAQ.
- `/design`: galeria de primitivos e estados.

## Stack

Vite + React + TypeScript + Tailwind (tokens em `src/design/tokens.css`), mesmo bundle para web e Electron. Dados locais em `localStorage` nesta fase; o plano em `../replica/` prevê Supabase + Drizzle + RLS para a versão multiusuário. Rotas reais na web e hash routes no Electron (`file://`).

## Atenção

- Sem anúncios, sem sdk de publicidade e sem login obrigatório para usar o acervo local.
- Não há letras reais, texto bíblico licenciado nem integrações de terceiros copiadas.
- Recursos PRO/Premium mostram a interface e dizem onde plugar um provider próprio.
- Builds desktop são gerados no CI (`.github/workflows/release.yml`); o binário do Electron não foi baixado nesta máquina para economizar disco/RAM.
