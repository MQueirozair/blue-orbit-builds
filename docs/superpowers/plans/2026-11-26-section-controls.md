# Controle de partes da cifra em todo o app — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Levar o menu flutuante de partes da música a todas as telas que exibem cifra e acrescentar uma barra inferior de partes com a seleção destacada.

**Architecture:** Dois componentes novos (`SectionVerseBar` para a barra inferior e `SheetSectionControls` para compor barra + `SectionNavGrid`) são reaproveitados por `ChordViewer`, `VideoCarouselPlayer`, `SongEditor`, `Shared` e `TransposeTool`/`AISongFinder`. Cada tela mantém seu próprio estado ativo e sua lógica de rolagem; um helper em `songSections.ts` remove a duplicação de rolagem proporcional. A impressão via `sheetHtml` continua sem controles.

**Tech Stack:** React + TypeScript + Tailwind + Vitest + `@testing-library`-style mounts com `react-dom/client` (padrão existente no repo).

**Spec:** `docs/superpowers/specs/2026-11-26-section-controls-design.md`

## Global Constraints

- Base44 é somente leitura: nada de alterar, publicar, commitar ou dar push nele.
- Nenhum commit, push ou publicação no repositório local; o usuário não pediu isso.
- Responder em português; o usuário delega a execução e não quer perguntas.
- Clean room: nenhum JSX/CSS do Base44 é copiado; apenas o comportamento observado é replicado.
- Nunca exibir client ID, secret ou chave no chat.
- Não adicionar dependências externas.
- Validação obrigatória: testes direcionados, `npm test` completo e `npm run build`.
- Manter as regras visuais já aprovadas: `[]` verde, `{}` vermelho, `()` amarelo, `;` cinza claro itálico, acordes laranja `#fb923c`.

## Review Focus

- Seções repetidas (`[Refrão]` duas vezes) precisam de seleção independente — teste em Task 1 (`activeKey`) e Task 5.
- Cifra sem seções não deve renderizar nenhum controle — teste em Task 2.
- `showFloating={false}` deve manter só a barra inferior — teste em Task 2.
- Clique na barra deve selecionar e rolar em cada consumidor — testes em Tasks 4, 5 e 6.
- Impressão/PDF não deve conter controles flutuantes — teste em Task 4.

---

### Task 1: Barra inferior de partes

**Files:**
- Create: `src/components/SectionVerseBar.tsx`
- Test: `tests/section-verse-bar.test.ts`

**Interfaces:**
- Consumes: `SectionNavItem` de `./SectionNavGrid`; `ACTIVE_COLOR`, `DEFAULT_COLOR`, `abbreviateSection`, `sectionColor`, `withOpacity` de `../lib/sectionNav`.
- Produces: `export type SectionVerseBarProps = { sections: SectionNavItem[]; activeSection?: string; activeLine?: number; activeKey?: string; compact?: boolean; opacity?: number; onSelect?: (section: SectionNavItem) => void }` e `export default function SectionVerseBar(props: SectionVerseBarProps)`.

- [x] **Step 1: Escrever o teste que falha**

```ts
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, test, vi } from 'vitest'
import SectionVerseBar from '../src/components/SectionVerseBar'

let root: Root | undefined
let host: HTMLDivElement | undefined
const sections = [
  { name: 'Intro', line: 0, key: 'Intro#1', label: 'Intro' },
  { name: 'Refrão', line: 2, key: 'Refrão#1', label: 'Refrão' },
  { name: 'Refrão', line: 6, key: 'Refrão#2', label: 'Refrão 2' },
]
function mount(props: Parameters<typeof SectionVerseBar>[0]) {
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host)
  act(() => { root?.render(createElement(SectionVerseBar, props)) })
}
function button(title: string) { return host?.querySelector<HTMLElement>(`[title="${title}"]`)! }
afterEach(() => { if (root) act(() => root?.unmount()); host?.remove(); root = undefined; host = undefined })

describe('barra inferior de partes', () => {
  test('mostra abreviações e destaca a parte ativa pelo key', () => {
    mount({ sections, activeKey: 'Refrão#2', opacity: 85 })
    const bar = host?.querySelector('[aria-label="Partes da cifra"]') as HTMLElement
    expect(bar.getAttribute('role')).toBe('tablist')
    expect(host?.querySelectorAll('[title="Refrão"]')).toHaveLength(1)
    expect(host?.querySelectorAll('[title="Refrão 2"]')).toHaveLength(1)
    expect(button('Intro').textContent).toBe('INT')
    expect(button('Refrão').textContent).toBe('REF1')
    expect(button('Refrão 2').textContent).toBe('REF2')
    expect(button('Refrão 2').getAttribute('aria-selected')).toBe('true')
    expect(button('Refrão 2').style.backgroundColor).toBe('rgba(0, 255, 127, 0.85)')
    expect(button('Refrão 2').style.color).toBe('rgb(0, 0, 0)')
    expect(button('Intro').style.backgroundColor).toBe('rgba(31, 111, 168, 0.85)')
  })

  test('chama onSelect com a parte clicada e some sem seções', () => {
    const onSelect = vi.fn()
    mount({ sections, activeKey: 'Intro#1', onSelect })
    act(() => { button('Refrão 2').dispatchEvent(new MouseEvent('click', { bubbles: true })) })
    expect(onSelect).toHaveBeenCalledWith(sections[2])
    if (root) act(() => root?.unmount())
    act(() => { root = createRoot(host!); root.render(createElement(SectionVerseBar, { sections: [], onSelect })) })
    expect(host?.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
  })
})
```

- [x] **Step 2: Rodar o teste e confirmar que falha**

Run: `npm test -- --run tests/section-verse-bar.test.ts`
Esperado: falha de importação do módulo.

- [x] **Step 3: Implementar `SectionVerseBar` em `src/components/SectionVerseBar.tsx`**

Seguir o padrão visual de `SectionNavGrid`: `fixed inset-x-0 bottom-0 z-40`, container com `overflow-x-auto` e `role="tablist"`, um `<button>` por seção com `title={section.label ?? section.name}`, `aria-label={`Selecionar parte ${section.label ?? section.name}`}`, `aria-selected`, `abbreviateSection({ name, occurrence })` com ocorrências contadas em sequência, e `backgroundColor: withOpacity(active ? ACTIVE_COLOR : sectionColor(name), opacity)`, `color: active ? '#000000' : '#FFFFFF'`, `borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.15)'`. A lógica de `active` deve ser idêntica à de `SectionNavGrid` (`activeKey` tem prioridade; depois `activeSection`/`activeLine`)._retornar `null` quando `sections.length === 0`. Usar classe `no-print`.

- [x] **Step 4: Rodar o teste e confirmar que passa**

Run: `npm test -- --run tests/section-verse-bar.test.ts`
Esperado: PASS.

### Task 2: Controle compartilhado

**Files:**
- Create: `src/components/SheetSectionControls.tsx`
- Test: `tests/sheet-section-controls.test.ts`

**Interfaces:**
- Consumes: `SectionNavGrid`, `SectionVerseBar`, ambos com `SectionNavItem`.
- Produces: `export type SheetSectionControlsProps = { sections: SectionNavItem[]; activeSection?: string; activeLine?: number; activeKey?: string; compact?: boolean; opacity?: number; onSelect?: (section: SectionNavItem) => void; onHide?: () => void; showFloating?: boolean; showBottomBar?: boolean }` e default export.

- [x] **Step 1: Escrever o teste que falha**

```ts
test('renderiza menu flutuante e barra inferior com a mesma seleção', () => {
  const onSelect = vi.fn()
  mount(createElement(SheetSectionControls, {
    sections: [{ name: 'Intro', line: 0 }, { name: 'Verso', line: 3 }],
    activeSection: 'Verso', onSelect, opacity: 40,
  }))
  expect(host?.querySelector('[aria-label="Partes da música"]')).not.toBeNull()
  const bar = host?.querySelector('[aria-label="Partes da cifra"]') as HTMLElement
  expect(bar).not.toBeNull()
  expect(bar.querySelector('[title="Verso"]')?.getAttribute('aria-selected')).toBe('true')
  act(() => { bar.querySelector('[title="Verso"]')?.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  expect(onSelect).toHaveBeenCalledWith({ name: 'Verso', line: 3 })
})

test('showFloating=false mantém apenas a barra; sem seções não renderiza nada', () => {
  mount(createElement(SheetSectionControls, { sections: [{ name: 'Intro', line: 0 }], showFloating: false }))
  expect(host?.querySelector('[aria-label="Partes da música"]')).toBeNull()
  expect(host?.querySelector('[aria-label="Partes da cifra"]')).not.toBeNull()
  if (root) act(() => root?.unmount())
  act(() => { root = createRoot(host!); root.render(createElement(SheetSectionControls, { sections: [] })) })
  expect(host?.querySelector('[aria-label="Partes da música"]')).toBeNull()
  expect(host?.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
})
```

- [x] **Step 2: Rodar o teste e confirmar que falha**

Run: `npm test -- --run tests/sheet-section-controls.test.ts`
Esperado: falha de importação do módulo.

- [x] **Step 3: Implementar `SheetSectionControls`**

Retornar `null` para `sections.length === 0`. Renderizar `<SectionNavGrid>` quando `showFloating !== false` e `<SectionVerseBar>` quando `showBottomBar !== false`, passando `sections`, `activeSection`, `activeLine`, `activeKey`, `compact`, `opacity`, `onSelect`; passar `onHide` somente ao grid. Não introduzir estado próprio.

- [x] **Step 4: Rodar o teste e confirmar que passa**

Run: `npm test -- --run tests/sheet-section-controls.test.ts`
Esperado: PASS.

### Task 3: Rolagem compartilhada por seção

**Files:**
- Modify: `src/lib/songSections.ts`
- Test: `tests/songSections.test.ts`

**Interfaces:**
- Produces: `export function scrollToSongSection(el: HTMLElement | null, text: string, section: SongSection): boolean`.

- [x] **Step 1: Escrever o teste que falha**

```ts
import { parseSongSections, scrollToSongSection } from '../src/lib/songSections'

it('rola até a ocorrência correta de uma seção repetida', () => {
  const el = document.createElement('div')
  Object.defineProperties(el, { scrollHeight: { value: 1000 }, clientHeight: { value: 200 } })
  const text = '[Refrão]\nC G\n[Verso]\nAm\n[Refrão]\nF'
  const second = parseSongSections(text).find((s) => s.key === 'Refrão#2')!
  expect(scrollToSongSection(el, text, second)).toBe(true)
  expect(el.scrollTop).toBeGreaterThan(0)
})
it('retorna false sem elemento, sem marcador ou sem área rolável', () => {
  const el = document.createElement('div')
  const first = parseSongSections('[Intro]\nC')[0]
  expect(scrollToSongSection(null, '[Intro]\nC', first)).toBe(false)
  expect(scrollToSongSection(el, '[Intro]\nC', first)).toBe(false)
  expect(scrollToSongSection(el, 'C G', first)).toBe(false)
})
```

- [x] **Step 2: Rodar o teste e confirmar que falha**

Run: `npm test -- --run tests/songSections.test.ts`
Esperado: falha de importação de `scrollToSongSection`.

- [x] **Step 3: Implementar o helper**

Mover para `songSections.ts` a lógica hoje em `VideoCarouselPlayer.tsx:211-226`: procurar a `section.occurrence`-ésima linha cujo `trim()` seja `[${section.name}]`; se não houver elemento, marcador ou `scrollHeight - clientHeight <= 0`, retornar `false`; caso contrário Definir `el.scrollTop = (index / Math.max(1, lines.length - 1)) * (el.scrollHeight - el.clientHeight)` e retornar `true`.

- [x] **Step 4: Rodar o teste e confirmar que passa**

Run: `npm test -- --run tests/songSections.test.ts`
Esperado: PASS.

### Task 4: Integração no ChordViewer

**Files:**
- Modify: `src/components/ChordViewer.tsx:23` e `:333-342`
- Test: `tests/chordviewer-parity.test.ts`

**Interfaces:**
- Consumes: `SheetSectionControls` de `./SheetSectionControls` e `ranges`/`start` já existentes.

- [x] **Step 1: Escrever o teste que falha**

Acrescentar ao describe existente:

```ts
test('barra inferior seleciona a parte e acompanha o menu flutuante', () => {
  render()
  const bar = host?.querySelector('[aria-label="Partes da cifra"]') as HTMLElement
  expect(bar).not.toBeNull()
  const verso = bar.querySelector('[aria-label="Selecionar parte Verso"]') as HTMLElement
  expect(verso.getAttribute('aria-selected')).toBe('true')
  act(() => { verso.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  expect(host?.querySelector('[aria-label="Partes da música"] [aria-current="true"]')?.textContent).toBe('V1')
  expect(bar.querySelector('[aria-label="Selecionar parte Verso"]')?.getAttribute('aria-selected')).toBe('true')
})

test('impressão não inclui controles de partes', () => {
  render()
  click('Exportar cifra')
  const modal = [...document.querySelectorAll('[role="dialog"]')].pop() as HTMLElement
  expect(modal.querySelector('[aria-label="Partes da cifra"]')).toBeNull()
  expect(modal.querySelector('[aria-label="Partes da música"]')).toBeNull()
})
```

- [x] **Step 2: Rodar o teste e confirmar que falha**

Run: `npm test -- --run tests/chordviewer-parity.test.ts`
Esperado: 2 falhas (barra ausente).

- [x] **Step 3: Substituir o `SectionNavGrid` direto**

Trocar o import/uso por `SheetSectionControls`, preservando `sections={ranges.map((range) => ({ name: range.name, line: range.start }))}`, `activeLine={start}`, `onSelect` idêntico ao atual, `onHide={() => setShowSectionGrid(false)}` e `opacity={settings.sectionNavOpacity}`. Passar `showFloating={showSectionGrid}` para que o botão "Grade de seções" continue controlando apenas a coluna flutuante. A barra inferior permanece visível mesmo com a coluna fechada.

- [x] **Step 4: Rodar o teste e confirmar que passa**

Run: `npm test -- --run tests/chordviewer-parity.test.ts`
Esperado: PASS, inclusive os testes antigos de esconder/reabrir a grade.

### Task 5: Integração no VideoCarouselPlayer

**Files:**
- Modify: `src/components/VideoCarouselPlayer.tsx:211-226`, `:354-363`
- Test: `tests/video-carousel-controls.test.ts`

**Interfaces:**
- Consumes: `SheetSectionControls` e `scrollToSongSection`.

- [x] **Step 1: Escrever o teste que falha**

No teste `mostra player e todos os controles do Base44`, acrescentar:

```ts
expect(host?.querySelector('[aria-label="Partes da cifra"]')).not.toBeNull()
```

E acrescentar:

```ts
test('barra inferior toca uma parte e marca a seleção no carrossel', () => {
  render()
  click('Reproduzir'); advance(1000); click('Início'); advance(1200); click('Fim')
  const bar = host?.querySelector('[aria-label="Partes da cifra"]') as HTMLElement
  const verso = bar.querySelector('[aria-label="Selecionar parte Verso"]') as HTMLElement
  act(() => { verso.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  expect(verso.getAttribute('aria-selected')).toBe('true')
  expect(host?.querySelector('[aria-label="Partes da música"] [aria-current="true"]')?.textContent).toBe('V1')
  expect(localStorage.getItem('video_loops_AAAAAAAAAAA')).toContain('Verso#1')
})
```

- [x] **Step 2: Rodar o teste e confirmar que falha**

Run: `npm test -- --run tests/video-carousel-controls.test.ts`
Esperado: 2 falhas (barra ausente).

- [x] **Step 3: Integrar o controle compartilhado e o helper**

Substituir `SectionNavGrid` por `SheetSectionControls` com as mesmas props (`compact`, `opacity={sectionOpacity}`, `activeKey={activeSectionKey ?? undefined}`, `onSelect` por `key`). Substituir o corpo de `scrollToSection` por `scrollToSongSection(lyricsRef.current, transposed, section)`, mantendo a assinatura interna usada por `selectSection`.

- [x] **Step 4: Rodar o teste e confirmar que passa**

Run: `npm test -- --run tests/video-carousel-controls.test.ts`
Esperado: PASS.

### Task 6: Integração nos demais consumidores de cifra

**Files:**
- Modify: `src/components/SongEditor.tsx`, `src/screens/Shared.tsx`, `src/screens/Misc.tsx`
- Test: `tests/section-controls-consumers.test.ts`

**Interfaces:**
- Consumes: `SheetSectionControls`, `parseSongSections`, `scrollToSongSection`, `SectionNavItem` derivado de `SongSection`.
- Produces: cada tela passa `key={`${name}#${occurrence}`}` e `label` para o controle compartilhado.

- [x] **Step 1: Escrever o teste que falha**

```ts
// usar o mesmo padrão de seed de tests/video-carousel-controls.test.ts e MemoryRouter
const content = '[Intro]\n  C G\n[Verso]\n  Am F'

test('editor mostra barra na prévia e seleciona o verso', () => {
  mount(createElement(SongEditor, { value: content, onChange: vi.fn() }))
  const bar = host?.querySelector('[aria-label="Partes da cifra"]') as HTMLElement
  expect(bar).not.toBeNull()
  const verso = bar.querySelector('[aria-label="Selecionar parte Verso"]') as HTMLElement
  act(() => { verso.dispatchEvent(new MouseEvent('click', { bubbles: true })) })
  expect(verso.getAttribute('aria-selected')).toBe('true')
})

test('cifra compartilhada abre com barra de partes', () => {
  const token = encodeShare(repository(), emptyDb()) // montar Repertoire com content acima
  renderShared(token)
  click('Ver cifra de Música de teste')
  expect(host?.querySelector('[aria-label="Partes da cifra"]')).not.toBeNull()
})

test('TransposeTool e AISongFinder mostram barra na cifra resultante', () => {
  seedSong(content)
  mount(createElement(MemoryRouter, null, createElement(TransposeTool)))
  expect(host?.querySelector('[aria-label="Partes da cifra"]')).not.toBeNull()
  if (root) act(() => root?.unmount())
  mount(createElement(MemoryRouter, null, createElement(AISongFinder)))
  // selecionar a aba "Limpar letras" e preencher o textarea com content
  expect(host?.querySelector('[aria-label="Partes da cifra"]')).not.toBeNull()
})
```

- [x] **Step 2: Rodar o teste e confirmar que falha**

Run: `npm test -- --run tests/section-controls-consumers.test.ts`
Esperado: falha porque as telas ainda não renderizam a barra.

- [x] **Step 3: Integrar as telas**

Em `SongEditor`: `const [activeKey, setActiveKey] = useState<string | null>(null)`; `previewRef = useRef<HTMLDivElement>(null)`; `sectionItems = parseSongSections(value).map((s) => ({ name: s.name, line: s.occurrence, key: s.key, label: s.label }))`; renderizar `SheetSectionControls compact` ao lado da prévia com `activeKey={activeKey ?? undefined}` e `onSelect` que faz `setActiveKey(item.key ?? null)` e `scrollToSongSection(previewRef.current, value, section)`; passar `ref={previewRef}` ao `ChordSheet`.

Em `Shared`: calcular `const content = open !== null && data.s[open] ? transposeSheet(data.s[open].c, data.s[open].p + transpose, data.s[open].y || data.s[open].k) : ''`; manter `activeKey` local (limpar ao trocar de música); renderizar `SheetSectionControls compact` dentro do card expandido e passar `ref` ao `ChordSheet`.

Em `Misc`: em `TransposeTool`, derivar seções de `result`, manter `activeKey`, renderizar `SheetSectionControls compact` sobre o resultado com `ref` no `ChordSheet`; em `AISongFinder`, fazer o mesmo para `cleaned` somente quando `tab === 'lyrics'`.

- [x] **Step 4: Rodar o teste e confirmar que passa**

Run: `npm test -- --run tests/section-controls-consumers.test.ts`
Esperado: PASS.

### Task 7: Verificação final

**Files:** nenhum.

- [x] **Step 1: Rodar testes direcionados**

Run: `npm test -- --run tests/section-verse-bar.test.ts tests/sheet-section-controls.test.ts tests/songSections.test.ts tests/chordviewer-parity.test.ts tests/video-carousel-controls.test.ts tests/section-controls-consumers.test.ts`
Esperado: todos PASS.

- [x] **Step 2: Rodar a suíte completa**

Run: `npm test -- --run`
Esperado: todos os arquivos PASS, sem regressões em `song-ui.test.ts`, `chordviewer-settings.test.ts` ou `sheet-colors.test.ts`.

- [x] **Step 3: Rodar o build**

Run: `npm run build`
Esperado: build concluído sem erros.

- [x] **Step 4: Confirmar estado externo**

Nada foi commitado, publicado ou alterado no Base44.
