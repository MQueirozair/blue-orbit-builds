# Importar dados para banco online gratuito — desenho curto

## Intenção

O usuário pediu: “traga a base de dados base44-code.json fasa caregar crie uma base de dado gratuita para ele online”.

`base44-code.json` é um dump de **código** (237 arquivos), não o banco de músicas. As cifras reais estão em `C:\Users\EST\Documents\mrq-cifras-backup-2026-11-05.json` (233 músicas). Vou preparar a carga dos dois conjuntos para um banco online gratuito, sem mexer no app local nem publicar nada.

## Objetivos

- Banco online gratuito com duas tabelas: `songs` (233 cifras) e `base44_source_files` (237 arquivos de código, como referência).
- Migração SQL versionada com RLS: leitura pública, escrita apenas pela chave de serviço.
- Script de seed local com `--dry-run` para validar contagens e mapeamento sem credenciais.
- Nenhuma chave no chat, no git ou no bundle do cliente.

## Não-objetivos

- Não criar conta, projeto ou credenciais no Supabase — isso é do usuário.
- Não trocar SQLite/Drive do app local nem ligar o app ao banco online nesta etapa.
- Não publicar, fazer push ou escrever no Base44.
- Não importar `level`, `capo`, `duration` e `sync` para campos inexistentes no modelo local; ficam como colunas extras no banco online.

## Abordagens

1. **Supabase free (escolhida).** Postgres gerenciado, REST, RLS e plano gratuito sem cartão. O seed usa a chave de serviço somente no terminal; o app, se for ligado depois, usa a chave anônima com RLS.
2. Firebase Firestore — gratuito, mas sem RLS/Postgres e com modelo de consulta diferente do existente. Descartada.
3. Neon/Postgres puro — bom banco, mas sem camada REST/RLS pronta para o cliente; exigiria mais infra. Descartada.

## Restrições

- Usuário cria o projeto Supabase e coloca `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` em `.env.local` (git-ignorado). Nunca colar valores no chat.
- `.env.example` fica só com nomes de variáveis, sem valores.
- `npm test` e `npm run build` precisam continuar passando.

## Partes

- `supabase/migrations/20261125000000_create_base44_import.sql` — tabelas, índices e políticas.
- `scripts/import-mapper.mjs` — funções puras de conversão (epoch ms → ISO, `meter` → `time_signature`, `youtube` → `youtube_url`, `type Normal` → `normal`).
- `scripts/seed-supabase.mjs` — lê os dois JSON, valida contagens e envia por REST em lotes; `--dry-run` não faz requisição.
- `tests/import-mapper.test.ts` — cobertura do mapeamento.
- `.env.example` e `package.json` — nomes de variáveis e scripts.

## Aceitação

- `npm run db:seed:supabase:dry` imprime `233 songs` e `237 source files` sem precisar de credenciais.
- Com `.env.local` preenchido, `npm run db:seed:supabase` termina sem erro e as contagens no Supabase batem com o dry-run.
- `npm test` e `npm run build` continuam verdes.

## Pendência do usuário

Criar projeto Supabase gratuito e preencher `.env.local`. Até isso, a carga real não pode ser executada — não vou pedir nem aceitar chave colada no chat.
