# Pure Utils From Base44 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trazer para `src/lib/` do projeto local os utilitários puros do Base44, convertidos para TypeScript e cobertos por testes, sem tocar no modelo de dados, no sync ou nas telas.

**Architecture:** Novos módulos pequenos em `src/lib/`, um por responsabilidade, importando type-only de `types.ts` quando necessário. Nenhum módulo existente é alterado. As funções complementam `src/lib/chords.ts` sem duplicar transposição nem parsing de cifra.

**Tech Stack:** TypeScript strict, Vitest 2 + jsdom, Vite 6. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-11-25-pure-utils-from-base44-design.md`

## Global Constraints

- Não alterar `src/lib/types.ts`, `src/lib/db/repository.ts`, `src/lib/sync/*`, `src/App.tsx` ou `src/screens/*`.
- Não adicionar dependências. Não importar `@base44/sdk`. Não fazer chamadas de rede.
- Não escrever nada no Base44; não copiar tokens; não ler o backup `J:\`.
- Nomes novos não podem colidir com exports de `src/lib/chords.ts`.
- Todo módulo novo deve ter teste em `tests/` e passar em `npm test`.
- Cada task termina com commit own.

## Review Focus

- Texto com acentos, caixa mista e artigos iniciais em `normalizeText`/`normalizeForSort` — esperado: busca estável. Teste em Task 1 (`normaliza acentos e caixa`, `remove artigos iniciais`).
- Termos vazios e campos ausentes em `searchInMultipleFields` — esperado: `true` para termo vazio e `false` sem match. Teste em Task 1 (`termo vazio casa tudo`, `busca em vários campos`).
- Seções repetidas e nomes vazios em `parseSongSections` — esperado: chave única por ocorrência e nenhuma entrada vazia. Teste em Task 2 (`seções repetidas`, `ignora marcador vazio`).
- Nomes alternativos de seção e opacidade fora da faixa em `sectionNav` — esperado: cor/abreviação consistente e clamp 10–100. Teste em Task 3 (`cores por nome`, `abreviações`, `limita opacidade`).
- Tons enarmônicos e offsets negativos em `semitoneOffset` — esperado: módulo 12 correto. Teste em Task 4 (`enarmônicos`, `offset negativo`).
- `localStorage` indisponível ou corrompido — esperado: fallback seguro sem lançar. Testes em Task 3 (`localStorage com JSON inválido`) e Task 5 (`flag inválida cai no fallback`).

---

### Task 1: Utilitários de texto

**Files:**
- Create: `src/lib/textUtils.ts`
- Test: `tests/textUtils.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `normalizeText(text: string): string`, `normalizeForSort(text: string): string`, `searchInMultipleFields(term: string, ...fields: Array<string | undefined | null>): boolean`, `isSectionLine(line: string): boolean`, `isChordToken(token: string): boolean`, `isChordLineLoose(line: string): boolean`.

- [ ] **Step 1: Escrever teste que falha em `tests/textUtils.test.ts`**

Cobrir: `normalizeText('  Olá, Música  ')` → `'ola, musica'`; `normalizeForSort('O Amor')` → `'amor'`; termo vazio → `true`; busca encontrando em segundo campo; `isSectionLine(' [Refrão] ')` → `true`; `isChordToken('C#m7/B')` → `true`; `isChordLineLoose('C  G  Am')` → `true` e `isChordLineLoose(' Jesus Cristo ')` → `false`.

- [ ] **Step 2: Rodar e verificar que falha**

Run: `npm test -- --run tests/textUtils.test.ts`
Expected: FAIL, módulo não encontrado.

- [ ] **Step 3: Implementar `src/lib/textUtils.ts`**

`normalizeText`: lowercase + NFD + remove diacríticos + trim. `normalizeForSort`: usá-la, remover símbolos e artigos iniciais (`os`, `as`, `uns`, `umas`, `uma`, `um`, `the`, `an`, `a`, `o`). `searchInMultipleFields`: termo normalizado vazio ⇒ `true`; campos normalizados. `isSectionLine`: `/^\s*\[.*\]\s*$/`. `isChordToken`: regex de raiz A–G com acidente, qualidades (`m`,`min`,`Maj`,`maj`,`Δ`,`dim`,`°`,`aug`,`+`,`ø`,`sus2`,`sus4`), extensões (`5`,`6`,`7`,`9`,`11`,`13`), `add`, `no`, `alt`, parênteses e baixo dopo `/`. `isChordLineLoose`: todos os tokens são acordes, ou ≥70% com pelo menos um, ou ≤4 tokens com ≥50%.

- [ ] **Step 4: Rodar e verificar que passa**

Run: `npm test -- --run tests/textUtils.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/textUtils.ts tests/textUtils.test.ts
git commit -m "feat: add pure text utilities from Base44"
```

### Task 2: Parsing de seções de cifra

**Files:**
- Create: `src/lib/songSections.ts`
- Test: `tests/songSections.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `parseSongSections(lyrics: string): Array<{ key: string; name: string; occurrence: number; label: string }>`.

- [ ] **Step 1: Escrever teste que falha em `tests/songSections.test.ts`**

Cobrir: `[Refrão]` duas vezes gera `refrao#1` e `refrao#2` com labels `'Refrão'` e `'Refrão 2'`; `[ ]` é ignorado; linhas normais ignoradas; nome com espaços preservado.

- [ ] **Step 2: Rodar e verificar que falha**

Run: `npm test -- --run tests/songSections.test.ts`
Expected: FAIL, módulo não encontrado.

- [ ] **Step 3: Implementar `src/lib/songSections.ts`**

Split por `\n`; só linhas trimadas casando `/^\[.*\]$/`; nome = conteúdo entre colchetes; ignora nome vazio; conta ocorrências por nome exato; `key = nome + '#' + occurrence`; `label = occurrence === 1 ? nome : nome + ' ' + occurrence`.

- [ ] **Step 4: Rodar e verificar que passa**

Run: `npm test -- --run tests/songSections.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/songSections.ts tests/songSections.test.ts
git commit -m "feat: add song section parser from Base44"
```

### Task 3: Navegação de seções

**Files:**
- Create: `src/lib/sectionNav.ts`
- Test: `tests/sectionNav.test.ts`

**Interfaces:**
- Consumes: `normalizeText` de Task 1.
- Produces: `sectionColor(name: string): string`, `abbreviateSection(section: { name: string; occurrence?: number }): string`, `withOpacity(hex: string, percent: number): string`, `getSectionNavOpacity(): number`.

- [ ] **Step 1: Escrever teste que falha em `tests/sectionNav.test.ts`**

Cobrir: `sectionColor('Intro')`, `sectionColor('Refrão')`, `sectionColor('Ponte')` retornam cores distintas e `sectionColor('xyz')` retorna `#2b313a`; `abbreviateSection({name:'Refrão 2'})` → `'REF 2'`; `abbreviateSection({name:'Verso'})` → `'V'`; `withOpacity('#00FF7F', 50)` → `'rgba(0, 255, 127, 0.5)'`; `withOpacity('#00FF7F', 0)` → `'rgba(0, 255, 127, 0.1)'`; `localStorage` com JSON inválido → `getSectionNavOpacity()` = 85.

- [ ] **Step 2: Rodar e verificar que falha**

Run: `npm test -- --run tests/sectionNav.test.ts`
Expected: FAIL, módulo não encontrado.

- [ ] **Step 3: Implementar `src/lib/sectionNav.ts`**

`SECTION_COLORS`: regex para intro, refr|coro, ponte|bridge|passagem, instrumental|solo|interludio|interlude, verso|parte|estrofe|verse; default `#2b313a`, ativo `#00FF7F`. `ABBREVIATIONS`: `pre.?refr`→PR, `refr|coro`→REF, `intro`→INT, `ponte`→PON, `instrumental`→SOL, `final|outro|coda`→FIN, `verso`→V; occurrence padrão 1; numerar só `/^(V|REF|PR|PON)$/`. `withOpacity`: clamp 10–100 e converte hex em rgba. `getSectionNavOpacity`: lê `localStorage['mrqCifrasSettings']`, usa `.opacity ?? 85`, try/catch → 85.

- [ ] **Step 4: Rodar e verificar que passa**

Run: `npm test -- --run tests/sectionNav.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/sectionNav.ts tests/sectionNav.test.ts
git commit -m "feat: add section navigation helpers from Base44"
```

### Task 4: Nomes de tons enarmônicos

**Files:**
- Create: `src/lib/keyNames.ts`
- Test: `tests/keyNames.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `ALL_KEYS: string[]`, `keyToIndex(key: string): number`, `normalizeKey(key: string): string`, `semitoneOffset(from: string, to: string): number`.

- [ ] **Step 1: Escrever teste que falha em `tests/keyNames.test.ts`**

Cobrir: `ALL_KEYS.length === 12` e contém `'C#/Db'`; `keyToIndex('A#/Bb') === 10`; `keyToIndex('') === 0`; `normalizeKey('Db')` → `'C#/Db'`; `semitoneOffset('C','G') === 7`; `semitoneOffset('G','C') === 5`; `semitoneOffset('C','C') === 0`.

- [ ] **Step 2: Rodar e verificar que falha**

Run: `npm test -- --run tests/keyNames.test.ts`
Expected: FAIL, módulo não encontrado.

- [ ] **Step 3: Implementar `src/lib/keyNames.ts`**

`ALL_KEYS` = 12 pares enarmônicos do Base44. `NOTE_TO_INDEX` mapeia sustenidos, bemóis e enarmônicos (`Db`,`Eb`,`Fb`,`E#`,`Gb`,`Ab`,`Bb`,`Cb`,`B#`). `keyToIndex`: split `'/'`, primeira parte, default 0. `normalizeKey`: devolve `ALL_KEYS[index]`. `semitoneOffset`: `(to - from + 12) % 12`.

- [ ] **Step 4: Rodar e verificar que passa**

Run: `npm test -- --run tests/keyNames.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/keyNames.ts tests/keyNames.test.ts
git commit -m "feat: add enharmonic key names from Base44"
```

### Task 5: Leitura de flags locais

**Files:**
- Create: `src/lib/featureFlags.ts`
- Test: `tests/featureFlags.test.ts`

**Interfaces:**
- Consumes: nada.
- Produces: `isFeatureEnabled(key: string, fallback?: boolean): boolean`.

- [ ] **Step 1: Escrever teste que falha em `tests/featureFlags.test.ts`**

Cobrir: sem `localStorage` → `isFeatureEnabled('x') === true`; flag `false` salva em `mrqCifrasSettings` → `false`; flag ausente com fallback `false` → `false`; JSON inválido → fallback.

- [ ] **Step 2: Rodar e verificar que falha**

Run: `npm test -- --run tests/featureFlags.test.ts`
Expected: FAIL, módulo não encontrado.

- [ ] **Step 3: Implementar `src/lib/featureFlags.ts`**

Ler `localStorage['mrqCifrasSettings']`, fazer parse com try/catch, devolver `settings[key] ?? fallback`. `fallback` padrão `true`. Nunca escrever no storage.

- [ ] **Step 4: Rodar e verificar que passa**

Run: `npm test -- --run tests/featureFlags.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/lib/featureFlags.ts tests/featureFlags.test.ts
git commit -m "feat: add local feature flag reader from Base44"
```

### Task 6: Verificação final

**Files:**
- Modify: nenhum.

**Interfaces:**
- Consumes: todos os módulos das Tasks 1–5.

- [ ] **Step 1: Rodar suíte completa e build**

Run: `npm test && npm run build`
Expected: todos os testes passam e `tsc --noEmit && vite build` termina sem erro.

- [ ] **Step 2: Confirmar que nada de proibido foi tocado**

Run: `git --no-pager diff --stat HEAD~5 HEAD`
Expected: apenas `src/lib/*.ts` novos, `tests/*.test.ts` novos e os dois documentos de spec/plano; nenhuma mudança em `types.ts`, `db/`, `sync/`, `screens/`, `App.tsx`.

- [ ] **Step 3: Commit final (se houver documentos pendentes)**

```bash
git add docs/superpowers/specs/2026-11-25-pure-utils-from-base44-design.md docs/superpowers/plans/2026-11-25-pure-utils-from-base44.md
git commit -m "docs: add pure utils import design and plan"
```
