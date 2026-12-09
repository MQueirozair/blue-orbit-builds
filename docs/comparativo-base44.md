# Comparativo: código importado do Base44 × projeto local

Importado em `imports/base44-code/` (237 arquivos, 2.084.631 bytes, 0 vazios).
Nada foi alterado no app publicado; nenhuma credencial foi copiada.

## Números

| | Base44 (importado) | Projeto local |
|---|---|---|
| Arquivos de código | 237 | 36 fontes + testes |
| Páginas/telas | 57 | 26 rotas |
| Componentes | 131 | ~10 |
| Entidades/tabelas | 19 | 6 centrais + 17 em `extraTables` |
| Stack | React 18 + Vite 6 + `@base44/sdk`, Radix, Tailwind, Stripe, react-query | React + Vite, TypeScript, sql.js / SQLite nativo / IndexedDB |

## O que o Base44 tem e o local não tem (ou tem simplificado)

- **Páginas extras**: Bible (versículos), Devotional, HarmonyGenerator, MusicTranscriber (transcrição), MusicPractice, AISongFinder, RepertoireVideoCarousel, RepertoireHistory, Downloads/DownloadedSongs, Plans/Subscription/Security, GroupInvite, GroupStats, Search, SongEditor, SongList, WebImporter, OAuthConsent.
- **Componentes ricos**: editor de cifras (`CifraEditor`), detectores de BPM (`BpmDetectModal`, `BpmSingleDetectDialog`, `BpmBadge`), diagramas de acordes interativos (`InteractiveCircleOfFifths`, `ChordDiagramPopup`), visualização de cifra (`SongViewer`), navegação de seções (`sectionNavHelpers`, `SectionNavGrid/Compact`), listas virtualizadas (`VirtualList`), lazy loading (`LazyImage`, `LazyPages`).
- **Modelo de dados mais fundo** nas entidades: `Song` tem BPM, dificuldade, rating, gênero, capo, revisão; há `SongVersion`, `SongComment`, `Poll`/`PollOption`, `PracticeRoutine`/`PracticeSession`, `RehearsalSuggestion`, `SetlistSession`, `GroupEvent`, `Conversation`/`Message`, `PersonalNote`, `BibleVerse`, `ChordReference`, `Scale`.
- **Offline no Base44**: `offlineDB.jsx`, `cacheManager.jsx`, `backgroundCache.jsx`, `downloadManager.jsx`, `offlineSync.jsx` com fila de operações pendentes (`mrq_pending_operations`), retry e detecção de conexão — mas tudo em `localStorage`, limitado e dependente do backend do Base44.

## O que o projeto local tem e o Base44 não tem

- **SQLite local real**, com três repositórios: `webRepository` (IndexedDB), `nativeRepository` (`@capacitor-community/sqlite`), `webRepository` do Electron via `sql.js`. `resolveRepository()` prioriza Mobile > Native > Web.
- **Sincronização com Supabase** (`src/lib/cloud/`): registros por entidade na tabela `mrq_records`, protegidos por RLS (`auth.uid()`), com 6 tabelas centrais no snapshot e tabelas extras em `sync.extraTables`.
- **Fila de edições preservada** e merge por `updatedAt`/`deletedAt` em conflito (`src/lib/cloud/sync.ts`, `src/lib/sync/merge.ts`).
- **Builds multiplataforma**: instalador Windows (`dist/MRQ-Cifras-Setup-0.1.0.exe`), projeto Xcode/iOS, Android via Capacitor, PWA via Cloudflare Pages.
- **Marca própria** e script `brand:sweep` que varre nomes/domínios/cores originais.
- **Testes**: 33 testes unitários + 78 E2E cobrindo as 26 rotas e o fluxo offline/sync.

## Riscos / limitações do import

- O código importado depende de `@base44/sdk`, `@base44/vite-plugin` e do backend do Base44 (banco, auth, funções). Copiar arquivos não reproduz o comportamento sem esse backend.
- As entidades em `base44/entities/*.jsonc` são schemas — os **dados reais** (as 236 músicas vistas no app publicado) não vieram no código e continuam na nuvem do Base44.
- O backup real em `J:\mrq-cifras-backup-2026-02-19.json` continua inacessível.

## decisão pendente

O que importar para o projeto local? Sugestão, em ordem de valor:

1. Entidades (`Song`, `SongVersion`, `SongComment`, `Poll`, `Practice*`, `GroupEvent`, `SetlistSession`) → ampliar `extraTables` e os schemas locais.
2. Utilitários puros (`transposeUtils.jsx`, `songSections.js`, `textUtils.jsx`, `searchSettings.js`, `ChordParser.js`, `sectionNavHelpers.js`) → reforçar cifras e navegação.
3. Componentes de UI (`InteractiveCircleOfFifths`, `ChordDiagramPopup`, `BpmBadge`, `VirtualList`) → recursos visuais.
4. Páginas inteiras (Bible, Devotional, MusicTranscriber, MusicPractice, AISongFinder) → só se quiser paridade funcional completa; exigem backend próprio.
