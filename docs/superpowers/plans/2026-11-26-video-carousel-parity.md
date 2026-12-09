# Carrossel de Vídeos com Loops — Implementation Plan

> Implementação nativa nesta sessão (o repo não é git e o usuário não autorizou commit).

**Goal:** Recriar no app local a tela de carrossel de vídeos demonstrada no Base44, com player, cifra, trechos/loops salvos por vídeo, partes nomeadas e modos Normal/Repetir/Automático.

**Architecture:** Lógica de tempo, persistência e transições de reprodução fica nos módulos puros `src/lib/videoCarousel.ts` e `src/lib/videoPlayback.ts`, testados sem iframe. A tela `src/screens/RepertoireVideoCarousel.tsx` é fina: lê o repertório via `useDb()`/`useSearchParams`, usa `getYouTubeId`/`youtubeEmbedUrl`, reusa `ChordViewer` para cifra/letra e `parseSongSections` para as partes. Nada é enviado ao Base44.

**Tech Stack:** React 18 + TypeScript + Vite + Vitest/jsdom + `react-router-dom` + `lucide-react`; sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-11-26-video-carousel-parity-design.md` (autoridade; reconciliações registradas no ledger).

## Global Constraints

- Responder em português; usuário delega execução e optou por não fazer perguntas.
- Clean room: escrever código novo a partir do recon, sem colar JSX/CSS original.
- Base44 é somente leitura; nada de push, publicação, commit ou segredo no chat.
- Sem dependências novas; usar React/TypeScript/Vitest já presentes.
- Verificação obrigatória: `npm test` e `npm run build`.
- Sem commits: repo não é git e o usuário não autorizou commit.

## Review Focus

- Vídeo sem ID do YouTube: mostrar mensagem e manter cifra/controles utilizáveis — teste em Task 4.
- Início/Fim invertidos ou iguais: não criar loop; avisar — teste em Task 1 e Task 4.
- Storage corrompido: ignorar e usar lista vazia — teste em Task 1.
- Automático no último vídeo: volta ao primeiro — teste em Task 2.
- Loop ativo tem prioridade sobre repeat/auto — teste em Task 2.
- Sem seções na cifra: grade de partes vazia sem quebrar — teste em Task 4.
- Autoplay bloqueado: não travar interface; aguardar interação — teste em Task 4.

---

### Task 1: Módulo puro de loops e storage

**Files:**
- Create: `src/lib/videoCarousel.ts`
- Test: `tests/video-carousel.test.ts`

**Interfaces:**
- `type LoopMode = 'off' | 'repeat' | 'auto'`
- `type VideoLoop = { id: string | number; start: number; end: number; label: string; sectionKey?: string }`
- `loopsStorageKey(videoId: string): string` → `video_loops_${videoId}`
- `normalizeLoops(raw: unknown): VideoLoop[]`
- `loadLoops(videoId: string, storage?: StorageLike): VideoLoop[]`
- `saveLoops(videoId: string, loops: VideoLoop[], storage?: StorageLike): void`
- `createLoop(loops: VideoLoop[], start: number, end: number, options?: { id?: string | number; label?: string; sectionKey?: string }): VideoLoop[]`
- `deleteLoop(loops: VideoLoop[], id: string | number): VideoLoop[]`
- `loopAt(loops: VideoLoop[], time: number): VideoLoop | undefined`
- `type StorageLike = { getItem(key: string): string | null; setItem(key: string, value: string): void }`

**Steps:**
1. RED — `tests/video-carousel.test.ts`: storage corrompido devolve `[]`; chave é `video_loops_abc`; `createLoop` com `end <= start` não acrescenta; `createLoop` com duração limite? (sem duração aqui — limitar em `loopAt` não); label padrão `Trecho N`; `sectionKey` preservado; `deleteLoop` remove; `loopAt` encontra intervalo `[start,end)` e ignora fim exato; `saveLoops`/`loadLoops` preservam por ID.
2. Rodar `npm test -- --run tests/video-carousel.test.ts`; esperado FAIL por módulo ausente.
3. GREEN — implementar validação de números finitos, `end > start`, cópia manual, sem lançar em storage ausente/corrompido.
4. Rodar novamente; esperado PASS.

### Task 2: Módulo puro de reprodução e cronômetro

**Files:**
- Create: `src/lib/videoPlayback.ts`
- Test: `tests/video-playback.test.ts`

**Interfaces:**
- `formatTime(seconds: number): string` (`0:15`, `5:17`, `0:00` para inválido)
- `endOfVideo(index: number, count: number, mode: LoopMode): { index: number; action: 'play' | 'restart' | 'stop' }`
- `clamp(value: number, min: number, max: number): number`

**Steps:**
1. RED — testes: `formatTime(75) === '1:15'`; `formatTime(NaN) === '0:00'`; `endOfVideo(0,3,'off')` → stop; `'repeat'` → restart; `'auto'` no índice 1 de 3 → índice 2/`play`; `'auto'` no último → índice 0/`play`; `count<=0` → stop; `clamp`.
2. Rodar `npm test -- --run tests/video-playback.test.ts`; esperado FAIL.
3. GREEN — implementar sem efeitos, índice seguro.
4. Rodar novamente; esperado PASS.

### Task 3: Rota, cards e navegação do carrossel

**Files:**
- Modify: `src/App.tsx`
- Modify: `src/screens/Repertoires.tsx` (ação `Carrossel de Vídeos` em `ViewRepertoire`)
- Create: `src/screens/RepertoireVideoCarousel.tsx`
- Test: `tests/video-carousel-screen.test.ts`

**Interfaces:**
- `export default function RepertoireVideoCarousel()`
- Rota `/videocarousel?id=<repertoireId>`
- Cards com `aria-label={`Selecionar vídeo de ${song.title}`}`; botões `aria-label="Anterior"` / `"Próximo"`.

**Steps:**
1. RED — montar com `MemoryRouter initialEntries={['/videocarousel?id=rep-1']}` + `ToastProvider`, repertório semeado com 2 músicas com `youtubeUrl`; esperar `Carrossel de Vídeos • 2 vídeo(s)`, cards, setas e `EmptyState` para id inexistente.
2. Rodar `npm test -- --run tests/video-carousel-screen.test.ts`; esperado FAIL.
3. GREEN — ler `?id=`, resolver songs, `useState` do índice com navegação circular, link em `ViewRepertoire`, rota em `App.tsx`.
4. Rodar novamente; esperado PASS.

### Task 4: Player, controles, trechos e partes

**Files:**
- Modify: `src/screens/RepertoireVideoCarousel.tsx`
- Test: `tests/video-carousel-controls.test.ts`

**Interfaces / rótulos:**
- `Pedal`, `Ant.`, `Próx.`, `Letra`, `Normal`, `Repetir`, `Automático`, `Tom`, `Cifras`, `Só Letra`, `Metrônomo`, `Início`, `Fim`, `Criar Loop`, `PARTES DA MÚSICA`, `Parar`, `Excluir trecho`, `Ir para o início do trecho`, `Abrir vídeo em nova aba`, `Vídeo sem ID do YouTube`.

**Steps:**
1. RED — montar tela: vídeo sem ID mostra aviso sem quebrar controles; vídeo válido tem iframe com `enablejsapi=1`; marcar Início/Fim e clicar `Criar Loop` cria `Trecho 1`; clicar parte com marcas salva loop com `label` da parte; `Parar` e `Excluir trecho` atualizam a lista; alternar `Repetir`/`Automático` muda estado; `Tom` transpõe a cifra exibida.
2. Rodar `npm test -- --run tests/video-carousel-controls.test.ts`; esperado FAIL.
3. GREEN — estado de `currentTime`, `markA/B`, `duration`, `mode`, `loops`, `activeLoopId`, `displayKey`, `hideChords`, `showLyrics`, `fontSize`, `showMetronome`; `postMessage` ao iframe + timer local de 200 ms; persistir via `saveLoops`; partes via `parseSongSections`.
4. Rodar novamente; esperado PASS.

### Task 5: Verificação final

1. `npm test` — todos os arquivos/testes PASS, incluindo `Linha atual / Linha X`.
2. `npm run build` — `tsc --noEmit && vite build` PASS.
3. Confirmar nada commitado/publicado e nenhum segredo exibido.

### Final review

Revisão de todo o diff feita por subagent fresco (modelo mais capaz), com o Review Focus acima e os `Ruling:` do ledger. Corrigir Critical/Important em um passe com RED→GREEN; minors vão para o ledger.
