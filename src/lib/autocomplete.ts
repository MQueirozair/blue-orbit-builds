// Autocompletar com Tab em todo o app: enquanto digita, a palavra provável
// aparece à frente (caixinha discreta) e o Tab completa só aquela palavra.
// Sem sugestão visível, o Tab segue seu fluxo normal de navegação.

export const AUTOCOMPLETE_STORAGE_KEY = 'mrq-cifras.autocomplete.words'

const MIN_PREFIX = 2
const MIN_LEARNED = 3
const MAX_LEARNED = 500
const WORD_CHAR = /^[\p{L}\p{M}'’_-]$/u
const FIELD_TYPES = new Set(['', 'text', 'search', 'url', 'tel'])

export const BUILTIN_WORDS: string[] = [
  'louvor', 'música', 'músicas', 'artista', 'artistas', 'repertório', 'repertórios',
  'cifra', 'cifras', 'acorde', 'acordes', 'compasso', 'compassos', 'tom', 'tons',
  'refrão', 'verso', 'versos', 'ponte', 'introdução', 'instrumental', 'final', 'começo',
  'saída', 'ministério', 'igreja', 'igrejas', 'ensaio', 'ensaios', 'culto', 'cultos',
  'senhor', 'jesus', 'deus', 'amor', 'coração', 'vida', 'alma', 'paz', 'glória',
  'aleluia', 'santo', 'santa', 'espírito', 'palavra', 'palavras', 'salvação', 'graça',
  'esperança', 'canção', 'canções', 'hino', 'hinos', 'salmo', 'salmos', 'adoração',
  'celebração', 'congregação', 'cantar', 'canto', 'tocar', 'toque', 'voz', 'som',
  'noite', 'manhã', 'caminho', 'luz', 'céu', 'terra', 'fé', 'mão', 'mãos',
  'quando', 'então', 'porque', 'muito', 'obrigado', 'obrigada', 'também', 'ainda',
  'sobre', 'entre', 'depois', 'antes', 'sempre', 'nunca', 'hoje', 'agora',
  'todos', 'todas', 'todo', 'toda', 'outro', 'outra', 'primeiro', 'primeira',
  'grande', 'novo', 'nova', 'bom', 'boa', 'melhor', 'verdade', 'versão', 'versões',
  'original', 'traduzido', 'partitura', 'tablatura', 'violão', 'guitarra', 'teclado',
  'baixo', 'bateria', 'flauta', 'microfone', 'palco', 'evento', 'eventos', 'agenda',
  'escala', 'escalas', 'progressão', 'progressões', 'melodia', 'ritmo', 'harmonia',
  'capotraste', 'afinação', 'digitável', 'arquivo', 'arquivos', 'pasta', 'documento',
  'usuário', 'perfil', 'conta', 'senha', 'entrar', 'sair', 'salvar', 'cancelar',
  'buscar', 'busca', 'pesquisar', 'encontrar', 'adicionar', 'remover', 'editar',
  'excluir', 'confirmar', 'voltar', 'continuar', 'configurações', 'ajuda',
  'obrigatório', 'opcional', 'título', 'autor', 'compositor', 'intérprete',
  'gênero', 'dificuldade', 'fácil', 'médio', 'difícil', 'duração', 'idioma',
  'português', 'inglês', 'espanhol', 'rascunho', 'pronta', 'arquivada',
  'favorito', 'favoritos', 'offline', 'online', 'nuvem', 'local',
  'presidente', 'pastor', 'líder', 'membro', 'equipe', 'grupo', 'grupos',
  'domingo', 'sábado', 'quarta', 'sexta', 'semana', 'mês', 'ano', 'data', 'hora',
  'início', 'término', 'intervalo', 'cerimônia', 'batismo', 'casamento', 'funeral',
  'comunhão', 'santa-ceia', 'ceia', 'oferta', 'dízimo', 'missões', 'evangelismo',
  'oração', 'orações', 'jejum', 'leitura', 'estudo', 'biblia', 'bíblia', 'devocional',
  'promessa', 'promessas', 'bênção', 'bênçãos', 'milagre', 'milagres', 'cura',
  'libertação', 'restauração', 'avivamento', 'unção', 'poder', 'força', 'vitória',
  'alegria', 'tristeza', 'saudade', 'esperança', 'consolo', 'consolador',
  'criador', 'redentor', 'salvador', 'messias', 'cristo', 'cristão', 'cristãos',
  'evangélico', 'evangélicos', 'católico', 'protestante', 'adorador', 'adoradores',
  'missionário', 'missionários', 'diácono', 'presbítero', 'bispo', 'apóstolo',
  'profeta', 'mestre', 'discípulo', 'discípulos', 'aprendiz', 'aluno', 'professor',
]

export function currentWordAt(value: string, caret: number): { start: number; end: number; word: string } {
  const end = Math.max(0, Math.min(caret, value.length))
  let start = end
  while (start > 0 && WORD_CHAR.test(value[start - 1])) start -= 1
  return { start, end, word: value.slice(start, end) }
}

function matchCase(prefix: string, completion: string): string {
  if (prefix === prefix.toLocaleUpperCase('pt-BR') && prefix !== prefix.toLocaleLowerCase('pt-BR')) {
    return completion.toLocaleUpperCase('pt-BR')
  }
  const first = prefix.charAt(0)
  if (first === first.toLocaleUpperCase('pt-BR') && first !== first.toLocaleLowerCase('pt-BR')) {
    return completion.charAt(0).toLocaleUpperCase('pt-BR') + completion.slice(1).toLocaleLowerCase('pt-BR')
  }
  return completion
}

export function suggestionForWord(word: string, dictionary: string[]): string | null {
  if (word.length < MIN_PREFIX) return null
  const prefix = word.toLocaleLowerCase('pt-BR')
  const candidates = dictionary
    .map((entry, index) => ({ entry, index, lower: entry.toLocaleLowerCase('pt-BR') }))
    .filter(({ entry, lower }) => entry.length > word.length && lower.startsWith(prefix))
    .sort((a, b) => a.entry.length - b.entry.length || a.index - b.index)
  const best = candidates[0]?.entry
  return best ? matchCase(word, best) : null
}

export function applyCompletion(value: string, caret: number, completion: string): { value: string; caret: number } {
  const { start } = currentWordAt(value, caret)
  return {
    value: value.slice(0, start) + completion + value.slice(Math.max(0, Math.min(caret, value.length))),
    caret: start + completion.length,
  }
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>

function defaultStorage(): StorageLike | null {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null
  } catch {
    return null
  }
}

export function recallWords(storage: StorageLike | null = defaultStorage()): string[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(AUTOCOMPLETE_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((w): w is string => typeof w === 'string' && w.length >= MIN_LEARNED)
  } catch {
    return []
  }
}

export function rememberWord(word: string, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return
  const clean = word.replace(/[^\p{L}\p{M}'’-]/gu, '').toLocaleLowerCase('pt-BR')
  if (clean.length < MIN_LEARNED) return
  try {
    const rest = recallWords(storage).filter((w) => w.toLocaleLowerCase('pt-BR') !== clean)
    storage.setItem(AUTOCOMPLETE_STORAGE_KEY, JSON.stringify([clean, ...rest].slice(0, MAX_LEARNED)))
  } catch {
    // Armazenamento indisponível: o autocomplete segue só com o dicionário embutido.
  }
}

export type AutocompleteField = HTMLInputElement | HTMLTextAreaElement

export function isAutocompleteField(el: unknown): el is AutocompleteField {
  if (!el || typeof HTMLInputElement === 'undefined' || !(el instanceof Element)) return false
  if (el.hasAttribute('data-no-autocomplete')) return false
  if (el instanceof HTMLTextAreaElement) return !el.disabled && !el.readOnly
  if (el instanceof HTMLInputElement) {
    return !el.disabled && !el.readOnly && FIELD_TYPES.has((el.type || '').toLowerCase())
  }
  return false
}

function setNativeValue(field: AutocompleteField, value: string): void {
  const proto = field instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
  const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
  if (setter) setter.call(field, value)
  else field.value = value
}

const GHOST_ID = 'mrq-autocomplete-ghost'

function ensureGhost(doc: Document): HTMLDivElement {
  const existing = doc.getElementById(GHOST_ID)
  if (existing instanceof HTMLDivElement) return existing
  const ghost = doc.createElement('div')
  ghost.id = GHOST_ID
  ghost.setAttribute('aria-hidden', 'true')
  ghost.style.cssText = [
    'position:fixed',
    'z-index:9999',
    'display:none',
    'pointer-events:none',
    'white-space:nowrap',
    'font-family:system-ui,sans-serif',
    'font-size:12px',
    'line-height:1.4',
    'padding:3px 8px',
    'border-radius:6px',
    'color:#e5e7eb',
    'background:rgba(17,24,39,.92)',
    'border:1px solid rgba(255,255,255,.18)',
    'box-shadow:0 4px 14px rgba(0,0,0,.35)',
  ].join(';')
  doc.body.appendChild(ghost)
  return ghost
}

/**
 * Liga o autocomplete global. Devolve a função que desliga tudo.
 * A sugestão aparece numa caixinha junto ao campo; Tab completa apenas
 * quando há sugestão para o campo focado.
 */
export function attachTabAutocomplete(doc: Document = document): () => void {
  const ghost = ensureGhost(doc)
  let current: { field: AutocompleteField; completion: string } | null = null
  let dismissed = false

  function hide() {
    current = null
    ghost.style.display = 'none'
    ghost.textContent = ''
  }

  function dictionary(): string[] {
    return [...recallWords(), ...BUILTIN_WORDS]
  }

  function refresh(field: AutocompleteField) {
    if (!isAutocompleteField(field) || dismissed) { hide(); return }
    const start = field.selectionStart
    const end = field.selectionEnd
    if (start === null || end === null || start !== end) { hide(); return }
    const { word } = currentWordAt(field.value, start)
    const completion = suggestionForWord(word, dictionary())
    if (!completion) { hide(); return }
    current = { field, completion }
    ghost.textContent = `${completion} · Tab`
    const rect = field.getBoundingClientRect()
    const viewportH = doc.documentElement?.clientHeight || 0
    ghost.style.left = `${Math.max(4, rect.left)}px`
    ghost.style.top = rect.bottom + 44 > viewportH && rect.top > 44
      ? `${rect.top - 34}px`
      : `${rect.bottom + 6}px`
    ghost.style.display = 'block'
  }

  function learnFrom(field: AutocompleteField) {
    const caret = field.selectionStart
    if (caret === null || caret === 0) return
    const before = field.value[caret - 1]
    if (before !== undefined && !WORD_CHAR.test(before)) {
      rememberWord(currentWordAt(field.value, caret - 1).word)
    }
  }

  function complete(field: AutocompleteField, completion: string) {
    const caret = field.selectionStart
    if (caret === null) return
    const applied = applyCompletion(field.value, caret, completion)
    setNativeValue(field, applied.value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
    try { field.setSelectionRange(applied.caret, applied.caret) } catch { /* campo sem seleção */ }
    rememberWord(completion)
    hide()
  }

  function onInput(event: Event) {
    const target = event.target
    if (!isAutocompleteField(target)) { hide(); return }
    dismissed = false
    learnFrom(target)
    refresh(target)
  }

  function onKeydown(event: KeyboardEvent) {
    if (event.key === 'Escape') {
      if (current) { dismissed = true; hide() }
      return
    }
    if (event.key !== 'Tab' || event.shiftKey) return
    if (!current || dismissed) return
    const target = event.target
    if (target !== current.field && doc.activeElement !== current.field) return
    event.preventDefault()
    const { field, completion } = current
    complete(field, completion)
  }

  function onFocusIn(event: FocusEvent) {
    const target = event.target
    if (isAutocompleteField(target)) {
      dismissed = false
      refresh(target)
    }
  }

  function onFocusOut() { hide() }
  function onReposition() { if (current) refresh(current.field) }

  doc.addEventListener('input', onInput, true)
  doc.addEventListener('keydown', onKeydown, true)
  doc.addEventListener('focusin', onFocusIn, true)
  doc.addEventListener('focusout', onFocusOut, true)
  doc.addEventListener('scroll', onReposition, true)
  doc.defaultView?.addEventListener('resize', onReposition)

  return () => {
    doc.removeEventListener('input', onInput, true)
    doc.removeEventListener('keydown', onKeydown, true)
    doc.removeEventListener('focusin', onFocusIn, true)
    doc.removeEventListener('focusout', onFocusOut, true)
    doc.removeEventListener('scroll', onReposition, true)
    doc.defaultView?.removeEventListener('resize', onReposition)
    hide()
    ghost.remove()
  }
}
