# Graus harmônicos e campo harmônico Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expor graus romanos e o campo harmônico da tonalidade no visualizador de cifras local, como no SongViewer original.

**Architecture:** Um módulo puro `src/lib/harmony.ts` concentra tabelas maior/menor, conversão de acorde para grau e extração de acordes da cifra. `ChordViewer` consome essas funções com o tom já transposto e adiciona um botão e um painel; nenhum estado global novo é necessário.

**Tech Stack:** TypeScript, React, Vitest + jsdom, padrões existentes do projeto.

**Spec:** `docs/superpowers/specs/2026-11-25-harmonic-field-degrees-design.md`

## Global Constraints

- Offline-first; sem dependências novas e sem chamadas de rede.
- Clean room: escrever código novo a partir do recon, sem copiar JSX/CSS original.
- Nada de commit, push ou publicação.
- Nenhuma chave, ID ou segredo no chat.
- Verificação obrigatória: `npm test` e `npm run build`.
- TDD: todo comportamento novo começa com teste vermelho.

## Review Focus

- Tom menor deve usar graus minúsculos e `°` no grau VII — teste em `tests/harmony.test.ts`.
- Acorde fora do campo não deve receber grau errado — teste em `tests/harmony.test.ts`.
- Slash chords (`D/F#`) devem ser reconhecidos pelo acorde base — teste em `tests/harmony.test.ts`.
- O tom transposto, não o tom original da música, deve governar o campo — teste em `tests/chordviewer-harmony.test.ts`.
- Desligar os graus deve restaurar os nomes dos acordes — teste em `tests/chordviewer-harmony.test.ts`.

---

### Task 1: Módulo de harmonia

**Files:**
- Create: `src/lib/harmony.ts`
- Test: `tests/harmony.test.ts`

**Interfaces:**
- Consumes: `CHORD_RE` de `src/lib/chords.ts`.
- Produces: `harmonicField(key: string): Array<{ degree: string; chord: string }>`, `chordToDegree(chord: string, key: string): string | null`, `extractSheetChords(content: string): string[]`.

- [ ] **Step 1: Escrever testes vermelhos para campo maior, menor, conversão e extração**
  - `harmonicField('C')` → I C, ii Dm, iii Em, IV F, V G, vi Am, vii° Bdim.
  - `harmonicField('Am')` → i Am, ii° Bdim, III C, iv Dm, v Em, VI F, VII G.
  - `chordToDegree('G7', 'C')` → `V`; `chordToDegree('Bdim', 'C')` → `vii°`; `chordToDegree('D/F#', 'C')` → `ii`; `chordToDegree('H7', 'C')` → `null`.
  - `extractSheetChords('C G\nletra\nAm')` → `['C', 'G', 'Am']`.

- [ ] **Step 2: Rodar o teste e conferir falha por módulo ausente**
  - Run: `npm test -- --run tests/harmony.test.ts`
  - Expected: FAIL com "Cannot find module '../src/lib/harmony'".

- [ ] **Step 3: Implementar `src/lib/harmony.ts`**
  - Tabelas diatônicas para tons maiores e menores; normalizar bemóis para sustenidos apenas para lookup; preservar o nome original do acorde no campo.
  - `chordToDegree` ignora sufixo de sétima ao comparar com o acorde base do campo.
  - `extractSheetChords` usa `CHORD_RE` sem duplicatas, preservando a ordem de aparição.

- [ ] **Step 4: Rodar o teste e conferir verde**
  - Run: `npm test -- --run tests/harmony.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Não executar: o usuário não autorizou commit.

### Task 2: Integração no ChordViewer

**Files:**
- Modify: `src/components/ChordViewer.tsx`
- Test: `tests/chordviewer-harmony.test.ts`

**Interfaces:**
- Consumes: `harmonicField`, `chordToDegree`, `extractSheetChords` da Task 1; `keyName` de `src/lib/chords.ts`.
- Produces: botão com `aria-label="Mostrar graus harmônicos"` e painel com `aria-label="Campo harmônico"`.

- [ ] **Step 1: Escrever teste vermelho de integração**
  - Renderizar `ChordViewer` com cifra em C contendo `C G Am`.
  - Clicar no botão de graus e conferir que aparece `I` no lugar de `C` e `V` no lugar de `G`.
  - Conferir que o painel mostra `Campo harmônico de C` e os 7 acordes.
  - Clicar de novo e conferir que `C` volta.

- [ ] **Step 2: Rodar o teste e conferir falha por botão/painel ausentes**
  - Run: `npm test -- --run tests/chordviewer-harmony.test.ts`
  - Expected: FAIL com elemento não encontrado.

- [ ] **Step 3: Integrar ao ChordViewer**
  - State local `showDegrees`; botão com texto `#`/`I` e `aria-label="Mostrar graus harmônicos"`.
  - Renderizar grau quando `showDegrees` e `chordToDegree` retornar valor; manter `data-chord-line` e o clique para diagrama.
  - Painel com `aria-label="Campo harmônico"`, título `Campo harmônico de {tom}` e badges dos 7 acordes; incluir `Acordes usados na música`.
  - Usar `keyName(song.key, semitones + capo, notation)` como tom do campo.

- [ ] **Step 4: Rodar o teste e conferir verde**
  - Run: `npm test -- --run tests/chordviewer-harmony.test.ts`
  - Expected: PASS.

- [ ] **Step 5: Commit**
  - Não executar: o usuário não autorizou commit.

### Task 3: Verificação final

**Files:** nenhum.

- [ ] **Step 1: Rodar a suíte completa**
  - Run: `npm test`
  - Expected: todos os arquivos verdes, incluindo os novos testes.

- [ ] **Step 2: Rodar o build**
  - Run: `npm run build`
  - Expected: `tsc --noEmit` e `vite build` sem erros.

- [ ] **Step 3: Verificar no navegador local**
  - Abrir `http://localhost:5173/song?id=<id local>`, conferir botão de graus e painel de campo harmônico, alternar o botão e fechar a aba aberta.

- [ ] **Step 4: Commit**
  - Não executar: o usuário não autorizou commit.
