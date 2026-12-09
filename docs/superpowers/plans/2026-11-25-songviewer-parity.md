# Paridade do SongViewer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levar o visualizador local à paridade funcional com o SongViewer do Base44, mantendo offline-first e clean room.

**Architecture:** Módulos puros (`display`, `stagePedal`, `songDownload`, `autoScroll`, `songLoop`) concentram a lógica; componentes pequenos (`SongToolbar`, `SectionNavGrid`, `SongLoopPanel`, `SongPrintExport`) encapsulam a UI; `ChordViewer` orquestra estados e eventos. Nenhuma dependência nova.

**Tech Stack:** TypeScript, React, Vitest + jsdom, CSS do projeto.

**Spec:** `docs/superpowers/specs/2026-11-25-songviewer-parity-design.md`

## Global Constraints

- Offline-first; sem dependências novas e sem chamadas de rede ao Base44/Supabase.
- Clean room: escrever código novo a partir do recon, sem copiar JSX/CSS original.
- Nada de commit, push ou publicação.
- Nenhuma chave, ID ou segredo no chat.
- TDD: todo comportamento novo começa com teste vermelho.
- Verificação obrigatória: `npm test` e `npm run build`.

## Review Focus

- `renderColoredText` não deve renderizar os delimitadores `{}`, `()`, `<>`, `*` — teste em `tests/display.test.ts`.
- `speedDelay(8)` deve ser o mais rápido e `speedEmoji(4)` deve existir — teste em `tests/display.test.ts`.
- Pedal desconectado/duplo toggle não deve deixar listeners duplicados — teste em `tests/stage-pedal.test.ts`.
- Download offline deve sobreviver a recarregamento e `isSongDownloaded` deve ser estável — teste em `tests/song-download.test.ts`.
- Alternar modo leitura/performance não deve perder o tom transposto nem os acordes — teste em `tests/chordviewer-parity.test.ts`.

---

### Task 1: Utilitários de exibição

**Files:**
- Create: `src/lib/display.ts`
- Test: `tests/display.test.ts`

**Interfaces:**
- Produces: `renderColoredText(text: string): Array<{ text: string; color?: string; bold?: boolean }>`, `speedEmoji(speed: number): string`, `speedDelay(speed: number): number`, clamp helpers `clampFontSize(value: number): number`.

- [ ] **Step 1: Escrever testes vermelhos**
  - `renderColoredText('a {RED} b (YELLOW) c <BLUE> d *BOLD* e')` → segments sem delimitadores, com cores `#ef4444`, `#eab308`, `#38bdf8` e `bold: true` no último.
  - Texto sem marcação → um segmento com o texto inteiro e sem cor.
  - `clampFontSize(4)` → 10; `clampFontSize(99)` → 48.
  - `speedEmoji(1)` → `🐢`; `speedEmoji(4)` → `🚶‍♂️`; `speedEmoji(8)` → `⚡`; `speedDelay(1) > speedDelay(8)`.

- [ ] **Step 2: Rodar o teste e conferir falha por módulo ausente**
  - Run: `npm test -- --run tests/display.test.ts`
  - Expected: FAIL com "Cannot find module '../src/lib/display'".

- [ ] **Step 3: Implementar `src/lib/display.ts`**
  - Parser sequencial com regex `/\{([^}]*)\}|\(([^)]*)\)|<([^>]*)>|\*([^*]+)\*/g`, preservando texto entre marcadores.
  - Cores exatas acima; `speedDelay` usa progressão 200,140,100,70,45,28,16,10; `clampFontSize` limita 10–48.

- [ ] **Step 4: Rodar o teste e conferir verde**
  - Run: `npm test -- --run tests/display.test.ts`
  - Expected: PASS.

### Task 2: Download offline e pedal

**Files:**
- Create: `src/lib/songDownload.ts`, `src/lib/stagePedal.ts`
- Test: `tests/song-download.test.ts`, `tests/stage-pedal.test.ts`

**Interfaces:**
- Produces: `isSongDownloaded(id: string): boolean`, `downloadSong(song: { id: string; title: string; content: string }): boolean`, `removeDownload(id: string): void`; `pedalStatus(): 'off'|'connecting'|'on'|'error'`, `togglePedal(): Promise<'on'|'off'>`, `subscribePedal(listener: (action: string, status?: PedalStatus) => void): () => void`.

- [ ] **Step 1: Escrever testes vermelhos**
  - `downloadSong` grava em `localStorage['mrqcifras.downloads']`; `isSongDownloaded(id)` passa a `true`; `removeDownload(id)` volta a `false`.
  - `downloadSong` com `id` vazio retorna `false` e não grava.
  - `subscribePedal` recebe ações de eventos `CustomEvent('pedal:action', { detail: { action } })`; unsubscribe remove o listener.
  - `togglePedal()` alterna `on`/`off` e emite `pedal:status`.

- [ ] **Step 2: Rodar os testes e conferir falha por módulos ausentes**
  - Run: `npm test -- --run tests/song-download.test.ts tests/stage-pedal.test.ts`
  - Expected: FAIL com módulos não encontrados.

- [ ] **Step 3: Implementar os dois módulos**
  - `songDownload`: JSON `{ [id]: { title, content, savedAt } }`, leitura tolerante a JSON inválido.
  - `stagePedal`: singleton com `Set` de listeners, status em memória, `togglePedal` assíncrono curto (`connecting` → `on`), sem WebBluetooth obrigatório;teclado/MIDI opcional apenas se disponível.

- [ ] **Step 4: Rodar os testes e conferir verde**
  - Run: `npm test -- --run tests/song-download.test.ts tests/stage-pedal.test.ts`
  - Expected: PASS.

### Task 3: Auto-scroll e loop com velocidade

**Files:**
- Create: `src/lib/autoScroll.ts`, `src/lib/songLoop.ts`
- Test: `tests/auto-scroll.test.ts`, `tests/song-loop.test.ts`

**Interfaces:**
- Produces: `scrollDelay(speed: number): number`, `loopDelays: Record<number, number>`, `buildLoopSegments(lines: Array<{ kind: string; text: string }>, start: number, end: number): number[]`, `sectionRanges(lines: Array<{ kind: string; text: string }>): Array<{ name: string; start: number; end: number }>`.

- [ ] **Step 1: Escrever testes vermelhos**
  - `scrollDelay(1)=200`, `scrollDelay(8)=10`, fora da faixa faz clamp.
  - `sectionRanges` de `[Intro]\nC\nena\n[Verso]\nG\nlena` devolve `{name:'Intro',start:0,end:3}` e `{name:'Verso',start:3,end:6}` (fim exclusivo, pronto para `slice`).
  - `buildLoopSegments` com `start=1,end=2` devolve `[1,2]` e ignora índices fora do intervalo.

- [ ] **Step 2: Rodar os testes e conferir falha por módulos ausentes**
  - Run: `npm test -- --run tests/auto-scroll.test.ts tests/song-loop.test.ts`
  - Expected: FAIL com módulos não encontrados.

- [ ] **Step 3: Implementar os módulos**
  - `scrollDelay` reusa `speedDelay` de `display.ts`; `loopDelays = {1:3000,2:2000,3:1200,4:700,5:400,6:250,7:150,8:80}` com clamp 1–5 no painel.
  - `sectionRanges` usa `^\[(.+)\]$` em cada linha e fecha no índice anterior à próxima seção.
  - `buildLoopSegments` devolve índices inteiros dentro de `[start,end]`.

- [ ] **Step 4: Rodar os testes e conferir verde**
  - Run: `npm test -- --run tests/auto-scroll.test.ts tests/song-loop.test.ts`
  - Expected: PASS.

### Task 4: Componentes de UI novos

**Files:**
- Create: `src/components/SongToolbar.tsx`, `src/components/SectionNavGrid.tsx`, `src/components/SongLoopPanel.tsx`, `src/components/SongPrintExport.tsx`
- Test: `tests/song-ui.test.ts`

**Interfaces:**
- Consumes: `renderColoredText`, `speedEmoji`, `sectionRanges`, `loopDelays`, `isSongDownloaded`.
- Produces: componentes com props explícitas e `aria-label` estáveis: `Baixar cifra`, `Reiniciar visualização`, `Tela cheia`, `Pedal`, `Iniciar auto-scroll`, `Grade de seções`, `Esconder partes da música`, `Exportar cifra`.

- [ ] **Step 1: Escrever testes vermelhos**
  - Renderizar cada componente com props mínimas e conferir presença dos `aria-label` acima.
  - `SectionNavGrid` com seções `Intro/Verso` mostra ambos os nomes e aplica `aria-current="true"` na seção ativa.
  - `SongPrintExport` abre modal ao clicar em `Exportar cifra` e contém `Imprimir / Salvar como PDF`.

- [ ] **Step 2: Rodar o teste e conferir falha por componentes ausentes**
  - Run: `npm test -- --run tests/song-ui.test.ts`
  - Expected: FAIL com módulos não encontrados.

- [ ] **Step 3: Implementar os componentes**
  - `SongToolbar`: props de callbacks e valores atuais, ícones `lucide-react`, `title`/`aria-label` iguais aos do recon funcional.
  - `SectionNavGrid`: grade fixa no canto, botão `Esconder` e botão flutuante `Partes` para reabrir.
  - `SongLoopPanel`: botões de seções, início/fim, play/pause/stop/reset e velocidade 1–5.
  - `SongPrintExport`: modal com impressão via `window.open` escrevendo HTML simples (sem jsPDF), e botão de fechar.

- [ ] **Step 4: Rodar o teste e conferir verde**
  - Run: `npm test -- --run tests/song-ui.test.ts`
  - Expected: PASS.

### Task 5: Integração no ChordViewer

**Files:**
- Modify: `src/components/ChordViewer.tsx`
- Test: `tests/chordviewer-parity.test.ts`

**Interfaces:**
- Consumes: todos os módulos e componentes anteriores; `useSettings`, `store`, `parseSongSections`.
- Produces: cifra com toolbar completo, auto-scroll, pedal, wake lock, modos leitura/performance, painéis e coloração.

- [ ] **Step 1: Escrever testes vermelhos**
  - Renderizar `ChordViewer` com cifra em `[Intro]\n{Red}\nC\n[Verso]\nG` e conferir: toolbar presente, `Acordes usados na música`, `Intro`/`Verso` na grade, segmento `Red` sem chaves, destaque da seção ativa após clique.
  - Alternar `Mostrar loop` exibe o painel de loop; alternar `Exportar cifra` abre o modal.
  - Disparar `pedal:action` com `toggleChords` alterna os acordes exibidos.

- [ ] **Step 2: Rodar o teste e conferir falha por elementos ausentes**
  - Run: `npm test -- --run tests/chordviewer-parity.test.ts`
  - Expected: FAIL.

- [ ] **Step 3: Integrar ao ChordViewer**
  - State local: `fontSize=18`, `showLoopPanel`, `showPrint`, `gridHidden`, `activeSection`, `readingMode`, `performanceMode`, `autoRunning`, `autoSpeed=4`, `loopRange`.
  - Toolbar no topo com todos os botões; callbacks para tom, fonte, download, reset, tela cheia, pedal, vídeo, auto-scroll.
  - Corpo usa `renderColoredText` para letras; painel `Acordes usados na música`; grade flutuante; loop; modal de exportação.
  - `useEffect` de auto-scroll com `scrollDelay(autoSpeed)`; `useEffect` de `pedal:action`; wake lock via `navigator.wakeLock` opcional; atalhos Espaço/Setas/Home/Esc.
  - Modo leitura/performance oculta a toolbar e aplica fonte maior em performance, preservando tom e acordes.

- [ ] **Step 4: Rodar o teste e conferir verde**
  - Run: `npm test -- --run tests/chordviewer-parity.test.ts`
  - Expected: PASS.

### Task 6: Verificação final

- [ ] **Step 1: Rodar a suíte completa**
  - Run: `npm test`
  - Expected: todos os arquivos verdes.

- [ ] **Step 2: Rodar o build**
  - Run: `npm run build`
  - Expected: `tsc --noEmit` e `vite build` sem erros.

- [ ] **Step 3: Verificar no navegador local**
  - Abrir cifra local, conferir toolbar, grade, loop, exportação, auto-scroll e modos; fechar a aba aberta.

- [ ] **Step 4: Commit**
  - Não executar: o usuário não autorizou commit.
