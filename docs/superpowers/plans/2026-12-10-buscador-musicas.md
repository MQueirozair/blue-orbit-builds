# Buscador de Músicas Enhancement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Completar o Buscador de Músicas com importação por link e prévia explícita de vídeo/fonte, salvando os resultados na base existente.

**Architecture:** Reutilizar `ImportLinkDialog`, `lib/importLink.ts`, `lib/aiSearch.ts` e `store.addSong`. A página `AISongFinder` será apenas a composição visual e de navegação; não haverá novo mecanismo de persistência nem nova entidade.

**Tech Stack:** React 18, TypeScript, React Router, Vitest/jsdom, componentes locais em `src/components/ui.tsx`, Tailwind CSS.

**Spec:** `docs/superpowers/specs/2026-12-10-buscador-musicas.md`

## Global Constraints

- Salvar músicas com `store.addSong`, preservando `sourceUrl`, `youtubeUrl` e `importedAt`.
- Nada é salvo antes de o usuário confirmar.
- Aceitar somente links HTTPS das fontes já permitidas pelo importador.
- Não executar HTML remoto nem baixar vídeos.
- Manter a interface em português e responsiva.

## Review Focus

- Resultado sem vídeo: a prévia continua utilizável e mostra apenas a fonte.
- Resultado com vídeo inválido: nenhum iframe/link perigoso é renderizado.
- Importação duplicada: mantém a confirmação existente antes de criar outra cifra.
- Erro de busca/importação: exibe estado de erro sem apagar a busca anterior indevidamente.
- Ação “Enviar para o editor”: salva os metadados e navega para `/newsong?id=...`.

---

### Task 1: Testar a representação segura do vídeo importado

**Files:**
- Modify: `tests/ai-search.test.ts`
- Test: `tests/ai-search.test.ts`

**Interfaces:**
- Consumes: `importOnlineResult` de `src/lib/aiSearch.ts`.
- Produces: cobertura que garante que uma referência YouTube válida é normalizada e uma referência externa não é usada como `youtube`.

- [ ] **Step 1: Write the failing tests**

Adicionar testes separados para:

```ts
test('preserva vídeo YouTube normalizado na prévia importada', async () => {
  // HTML contém iframe YouTube e cifra válida.
  // Espera prepared.formato.youtube === URL watch normalizada.
})

test('ignora vídeo que não seja YouTube', async () => {
  // HTML contém iframe de domínio externo e cifra válida.
  // Espera prepared.formato.youtube === '' e videos === [].
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npm test -- tests/ai-search.test.ts`

Expected: o primeiro teste falha se o parser ainda não expõe o vídeo no formato esperado; o segundo deve falhar apenas se alguma normalização insegura for introduzida. Ajustar o caso de teste para provar o comportamento ausente sem relaxar a validação existente.

- [ ] **Step 3: Implement the minimal parser adjustment if required**

Modificar somente `src/lib/importLink.ts` ou `src/lib/aiSearch.ts` se os testes demonstrarem que a referência YouTube válida não chega a `PreparedChord.formato.youtube`. Reutilizar `youtubeUrl()` e manter a rejeição de domínios externos.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npm test -- tests/ai-search.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add tests/ai-search.test.ts src/lib/importLink.ts src/lib/aiSearch.ts
git commit -m "test: cover imported video references"
```

### Task 2: Conectar importação por link ao Buscador de Músicas

**Files:**
- Modify: `src/screens/Misc.tsx:890-1037`
- Modify: `tests/ai-search.test.ts` or the existing screen test covering `/ai-songs`

**Interfaces:**
- Consumes: `ImportLinkDialog` com `open` e `onClose`.
- Produces: botão acessível `Importar pelo link` na página `AISongFinder`, abrindo o diálogo existente.

- [ ] **Step 1: Write the failing test**

Adicionar uma asserção de tela que procure o texto **Importar pelo link**, acione o botão e confirme que o diálogo com título **Importar pelo link** aparece.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/<arquivo-da-tela>.test.ts`

Expected: FAIL porque `AISongFinder` ainda não renderiza/abre o botão do diálogo.

- [ ] **Step 3: Implement the minimal UI**

Em `AISongFinder`, adicionar estado local `linkOpen`, importar o ícone/componente já usado e renderizar:

- botão no `PageTitle` ou cabeçalho da aba online;
- `ImportLinkDialog open={linkOpen} onClose={() => setLinkOpen(false)}` no retorno da tela.

Não duplicar campos, parsing ou salvamento do diálogo.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/<arquivo-da-tela>.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/screens/Misc.tsx tests/<arquivo-da-tela>.test.ts
git commit -m "feat: add link import to music finder"
```

### Task 3: Exibir vídeo e fonte na prévia online

**Files:**
- Modify: `src/screens/Misc.tsx:1002-1015`
- Modify: teste de tela do Buscador de Músicas

**Interfaces:**
- Consumes: `preview.prepared.formato.youtube`, `preview.url` e `youtubeUrl`.
- Produces: prévia com iframe seguro somente quando houver URL YouTube normalizada, miniatura/link de conferência e link da fonte.

- [ ] **Step 1: Write the failing test**

Adicionar testes que renderizem uma prévia com:

- `youtube: https://www.youtube.com/watch?v=abcdefghijk`;
- `youtube: ''`;
- `sourceUrl` válido.

Verificar que:

- com vídeo, aparece um player/miniatura e o link **Abrir vídeo**;
- sem vídeo, a cifra e o link **Ver página de origem** continuam presentes;
- o `iframe` usa somente o ID YouTube extraído por `youtubeUrl()`.

- [ ] **Step 2: Run test to verify it fails**

Run: `npm test -- tests/<arquivo-da-tela>.test.ts`

Expected: FAIL porque a prévia atual mostra cifra, mas não apresenta vídeo/fonte de forma completa.

- [ ] **Step 3: Implement the minimal UI**

Na seção de prévia:

- manter `ChordSheet` e `Textarea`;
- adicionar link para `preview.url`;
- quando `youtubeUrl(preview.prepared.formato.youtube)` existir, mostrar miniatura/iframe com `https://www.youtube.com/embed/<id>` e botão para abrir o link original;
- quando não existir, mostrar aviso neutro de que nenhum vídeo foi encontrado;
- manter ações de salvar e enviar ao editor.

- [ ] **Step 4: Run test to verify it passes**

Run: `npm test -- tests/<arquivo-da-tela>.test.ts`

Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/screens/Misc.tsx tests/<arquivo-da-tela>.test.ts
git commit -m "feat: show source and video in song search preview"
```

### Task 4: Verificação completa

**Files:**
- No production files expected.

- [ ] **Step 1: Run focused tests**

Run: `npm test -- tests/ai-search.test.ts`

Expected: PASS.

- [ ] **Step 2: Run the full suite**

Run: `npm test`

Expected: todos os testes existentes passam.

- [ ] **Step 3: Run typecheck/build**

Run: `npm run build`

Expected: TypeScript e Vite concluem sem erro.

- [ ] **Step 4: Review the diff**

Run: `git diff --check` and `git status --short`

Expected: nenhuma falha de whitespace; somente arquivos da funcionalidade e documentação planejada aparecem como alterados.
