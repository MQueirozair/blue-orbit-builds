# SongViewer Clone Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Recriar visualmente a tela SongViewer do Base44 no app local sem perder funcionalidade.

**Architecture:** `ChordViewer` ganha `layout="clone"` com cabeçalho fixo, barra de auto-scroll, título/badges, painel da cifra e botões flutuantes; `SongViewer` usa esse layout; `App` remove chrome global na rota `/song`. Seleção de parte também recorta a cifra no modo leitura.

**Tech Stack:** React + TypeScript + Vite + Tailwind + Vitest.

**Spec:** `docs/superpowers/specs/2026-11-26-songviewer-clone-design.md`

## Global Constraints
- Base44 somente leitura; nada de publicar/commitar/push.
- Código novo em clean room; sem segredos.
- Validar com `npm test -- --run` e `npm run build`.
- Manter cores atuais: `[]` verde, `{}` vermelho, `()` amarelo, `;` cinza itálico, acordes laranja.

## Review Focus
- Cabeçalho fixo não deve cobrir a cifra: teste de padding do main.
- Modo leitura recortar até próxima parte: teste de clique na barra inferior.
- Botões flutuantes devem alternar leitura/performance: teste com `onModeChange`.
- Toolbar antiga continua disponível em telas que não usam clone: testes existentes.
- Impressão não deve incluir controles: teste existente.

---

### Task 1: Testes RED do layout clone

**Files:** Create `tests/songviewer-clone.test.ts`

- [ ] **Step 1:** escrever teste de mount do `ChordViewer` com `layout="clone"` verificando `aria-label="Cabeçalho da cifra"`, `aria-label="Barra de auto-scroll"`, `aria-label="Modo Leitura"`, `aria-label="Modo Performance"` e badge do tom.
- [ ] **Step 2:** escrever teste clicando em `Selecionar parte Verso` e verificando que a cifra não contém mais `[Intro]`.
- [ ] **Step 3:** escrever teste clicando em `Modo Performance` e verificando `onModeChange('performance')`.
- [ ] **Step 4:** rodar `npm test -- --run tests/songviewer-clone.test.ts`; esperado FAIL.

### Task 2: Implementar layout clone

**Files:** Modify `src/components/ChordViewer.tsx`, `src/screens/SongViewer.tsx`, `src/App.tsx`, `src/styles.css`

- [ ] **Step 1:** adicionar props `layout?: 'default' | 'clone'` e `onModeChange?: (mode) => void`.
- [ ] **Step 2:** trocar `visible` para recortar também em leitura quando uma parte foi selecionada.
- [ ] **Step 3:** renderizar o cabeçalho/barra/título/botões quando `layout === 'clone'`, mantendo controles antigos no default.
- [ ] **Step 4:** esconder Header/footer do App e usar `<main>` sem padding em `/song`.
- [ ] **Step 5:** rodar teste específico; esperado PASS.

### Task 3: Verificação completa

- [ ] **Step 1:** `npm test -- --run`
- [ ] **Step 2:** `npm run build`
