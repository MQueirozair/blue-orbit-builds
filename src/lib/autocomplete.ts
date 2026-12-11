// Autocompletar com Tab em todo o app: enquanto digita, a sugestão aparece
// em cinza logo à frente do cursor (fantasma inline, como nos editores de
// código) e o Tab completa. O Tab nunca muda de linha enquanto a pessoa
// está digitando: ou completa a sugestão, ou fica no mesmo campo (na
// letra, insere indentação). Shift+Tab volta; em campo vazio/genérico,
// o Tab navega normalmente.
//
// As candidatas vêm, nesta ordem de confiança: texto já digitado no próprio
// campo (letra da cifra), palavras que o usuário já digitou antes, títulos/
// artistas/gêneros e palavras das letras da biblioteca e, por último, um
// vocabulário comum de português (com prefixo maior, para não empurrar
// palavra que nada tem a ver). Frases comuns fora da biblioteca entram
// só depois de todas essas fontes.
import { buildChordCatalog, CHORD_TOKEN_RE } from './chords'
import { BUILTIN_COMMON_PHRASES, COMMON_PORTUGUESE_WORDS } from './portugueseWords'

export const AUTOCOMPLETE_STORAGE_KEY = 'mrq-cifras.autocomplete.words'

const MIN_PREFIX = 2
const MIN_GENERIC_PREFIX = 3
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

/** Dicionário genérico: o de louvor acima + vocabulário comum de português. */
const GENERIC_DICTIONARY: string[] = [...BUILTIN_WORDS, ...COMMON_PORTUGUESE_WORDS]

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

/** Minúsculas e sem acentos: "mus" encontra "música", "refr" encontra "refrão". */
function normalizeForMatch(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR')
}

function matchesPrefix(entry: string, prefix: string): boolean {
  const nEntry = normalizeForMatch(entry)
  const nPrefix = normalizeForMatch(prefix)
  return nEntry.length > nPrefix.length && nEntry.startsWith(nPrefix)
}

export function suggestionForWord(word: string, dictionary: string[]): string | null {
  if (word.length < MIN_PREFIX) return null
  const candidates = dictionary
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => matchesPrefix(entry, word))
    .sort((a, b) => normalizeForMatch(a.entry).length - normalizeForMatch(b.entry).length || a.index - b.index)
  const best = candidates[0]?.entry
  return best ? matchCase(word, best) : null
}

export interface SuggestionSource {
  words: string[]
  /** Prefixo mínimo nesta fonte (o genérico exige 3 letras). */
  minPrefix?: number
  /** 'first' respeita a ordem da lista (recentes/frequentes primeiro); 'shortest' prefere a mais curta. */
  order?: 'first' | 'shortest'
}

/** A primeira fonte com candidato vence — é isso que tira a palavra genérica da frente. */
export function suggestionFromSources(word: string, sources: SuggestionSource[]): string | null {
  for (const source of sources) {
    if (word.length < (source.minPrefix ?? MIN_PREFIX)) continue
    const matched = source.words.filter((entry) => matchesPrefix(entry, word))
    if (!matched.length) continue
    const best = source.order === 'shortest'
      ? [...matched].sort((a, b) => normalizeForMatch(a).length - normalizeForMatch(b).length)[0]
      : matched[0]
    return matchCase(word, best)
  }
  return null
}

const TEXT_WORD_RE = /[\p{L}\p{M}]+(?:['’_-][\p{L}\p{M}]+)*/gu

/**
 * Palavras de um texto (título, letra, lista de artistas) da mais repetida
 * para a menos repetida; empate pela primeira aparição. Palavras curtas
 * (menos de 3 letras) ficam de fora — são ruído para sugestão.
 */
export function wordsFromText(text: string): string[] {
  interface Stat { forms: Map<string, { count: number; first: number }>; count: number; first: number }
  const stats = new Map<string, Stat>()
  let order = 0
  for (const match of text.matchAll(TEXT_WORD_RE)) {
    const raw = match[0]
    if (raw.length < 3) continue
    const key = raw.toLocaleLowerCase('pt-BR')
    let stat = stats.get(key)
    if (!stat) { stat = { forms: new Map(), count: 0, first: order++ }; stats.set(key, stat) }
    stat.count += 1
    const form = stat.forms.get(raw)
    if (form) form.count += 1
    else stat.forms.set(raw, { count: 1, first: stat.forms.size })
  }
  return [...stats.entries()]
    .sort((a, b) => b[1].count - a[1].count || a[1].first - b[1].first)
    .map(([key, stat]) => {
      // Forma representativa: a minúscula pura, se existir; senão a mais usada.
      const forms = [...stat.forms.entries()].sort((a, b) =>
        (a[0] === key ? 0 : 1) - (b[0] === key ? 0 : 1) || b[1].count - a[1].count || a[1].first - b[1].first)
      return forms[0]?.[0] ?? key
    })
}

// ---------------------------------------------------------------------------
// Frases conhecidas: quando o começo do que foi digitado é o começo de uma
// frase que já existe (linha repetida na letra, título da biblioteca ou algo
// que o usuário já digitou), o fantasma mostra o resto da frase inteira —
// "carregue" → " uma lista de todas as canções" — e o Tab completa tudo.
// ---------------------------------------------------------------------------

export const AUTOCOMPLETE_PHRASES_KEY = 'mrq-cifras.autocomplete.phrases'

const MAX_PHRASES = 300
const MIN_PHRASE_WORDS = 3
const MAX_PHRASE_WORDS = 24

interface PhraseWord { raw: string; norm: string }

function tokenizeWords(text: string): PhraseWord[] {
  return [...text.matchAll(TEXT_WORD_RE)].map((m) => ({ raw: m[0], norm: normalizeForMatch(m[0]) }))
}

const phraseWordsCache = new Map<string, PhraseWord[]>()

function phraseWords(phrase: string): PhraseWord[] {
  const cached = phraseWordsCache.get(phrase)
  if (cached) return cached
  if (phraseWordsCache.size > 8000) phraseWordsCache.clear()
  const words = tokenizeWords(phrase)
  phraseWordsCache.set(phrase, words)
  return words
}

/**
 * Frases de um texto: cada linha vira frase(s), cortando pelas sentenças
 * (. ! ?). Só entram trechos de 3 a 24 palavras, sem repetir.
 */
export function phrasesFromText(text: string): string[] {
  const out: string[] = []
  const seen = new Set<string>()
  for (const line of text.split('\n')) {
    const segments = line.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? []
    for (const segment of segments) {
      const clean = segment.trim().replace(/\s+/g, ' ')
      if (!clean) continue
      const wordCount = tokenizeWords(clean).length
      if (wordCount < MIN_PHRASE_WORDS || wordCount > MAX_PHRASE_WORDS) continue
      const key = normalizeForMatch(clean)
      if (seen.has(key)) continue
      seen.add(key)
      out.push(clean)
      if (out.length >= 100) return out
    }
  }
  return out
}

/**
 * Texto a inserir no cursor para completar uma frase conhecida, ou null.
 * O pedaço digitado precisa ser o começo da frase (ignorando acentos e
 * caixa); prefere o casamento com mais palavras. O retorno já inclui o
 * espaço quando a última palavra digitada está completa.
 */
export function phraseSuggestion(before: string, phrases: string[]): string | null {
  const beforeWords = tokenizeWords(before)
  if (!beforeWords.length) return null
  const endsWithSeparator = before.length > 0 && !WORD_CHAR.test(before[before.length - 1])
  for (let matchLen = Math.min(beforeWords.length, 8); matchLen >= 1; matchLen -= 1) {
    const suffix = beforeWords.slice(-matchLen)
    if (matchLen === 1 && suffix[suffix.length - 1].norm.length < 2) continue
    for (const phrase of phrases) {
      const words = phraseWords(phrase)
      if (words.length < matchLen) continue
      let matches = true
      for (let i = 0; i < matchLen - 1; i += 1) {
        if (words[i].norm !== suffix[i].norm) { matches = false; break }
      }
      if (!matches) continue
      const lastPhraseWord = words[matchLen - 1]
      const lastTypedWord = suffix[suffix.length - 1]
      if (!lastPhraseWord.norm.startsWith(lastTypedWord.norm)) continue
      const head = lastPhraseWord.norm.length > lastTypedWord.norm.length
        ? lastPhraseWord.raw.slice(lastTypedWord.raw.length)
        : ''
      const rest = words.slice(matchLen, matchLen + 16).map((w) => w.raw).join(' ')
      if (!head && !rest) continue
      if (head) return rest ? `${head} ${rest}` : head
      return `${endsWithSeparator ? '' : ' '}${rest}`
    }
  }
  return null
}

export type AutocompleteKind = 'artist' | 'title' | 'genre' | 'lyric' | 'search' | 'generic'

/** Classifica o campo pelo rótulo/placeholder para puxar a fonte certa de palavras. */
export function autocompleteFieldKind(field: AutocompleteField): AutocompleteKind {
  if (typeof HTMLTextAreaElement !== 'undefined' && field instanceof HTMLTextAreaElement) return 'lyric'
  const parts: string[] = []
  const own = field as unknown as { getAttribute?: (name: string) => string | null; labels?: ArrayLike<{ textContent: string | null }> | null; closest?: (sel: string) => { textContent: string | null } | null }
  for (const attr of ['aria-label', 'placeholder', 'name', 'id']) {
    const v = own.getAttribute?.(attr)
    if (v) parts.push(v)
  }
  if (own.labels) for (let i = 0; i < own.labels.length; i += 1) { const t = own.labels[i]?.textContent; if (t) parts.push(t) }
  const wrap = own.closest?.('label')
  if (wrap?.textContent) parts.push(wrap.textContent)
  const signal = normalizeForMatch(parts.join(' '))
  if (/artista|autor|compositor|interprete|cantor|banda|ministerio/.test(signal)) return 'artist'
  if (/genero|estilo/.test(signal)) return 'genre'
  if (/titulo|nome da musica|nome da cancao/.test(signal)) return 'title'
  if (field instanceof HTMLInputElement && (field.type || '').toLowerCase() === 'search') return 'search'
  if (/buscar|pesquisar|busca/.test(signal)) return 'search'
  return 'generic'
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

export function recallPhrases(storage: StorageLike | null = defaultStorage()): string[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(AUTOCOMPLETE_PHRASES_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((p): p is string => typeof p === 'string' && p.trim().length > 0)
  } catch {
    return []
  }
}

export function rememberPhrase(phrase: string, storage: StorageLike | null = defaultStorage()): void {
  if (!storage) return
  const clean = phrase.trim().replace(/\s+/g, ' ')
  const wordCount = tokenizeWords(clean).length
  if (wordCount < MIN_PHRASE_WORDS || wordCount > MAX_PHRASE_WORDS) return
  try {
    const key = normalizeForMatch(clean)
    const rest = recallPhrases(storage).filter((p) => normalizeForMatch(p) !== key)
    storage.setItem(AUTOCOMPLETE_PHRASES_KEY, JSON.stringify([clean, ...rest].slice(0, MAX_PHRASES)))
  } catch {
    // Armazenamento indisponível: segue sem aprender frases novas.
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
  // Espelho transparente sobre o campo: o texto já digitado fica invisível
  // aqui (vale o do próprio campo, logo abaixo) e só a sugestão aparece,
  // em cinza, colada à frente do cursor.
  ghost.style.cssText = [
    'position:fixed',
    'z-index:9999',
    'display:none',
    'pointer-events:none',
    'overflow:hidden',
    'background:transparent',
  ].join(';')
  doc.body.appendChild(ghost)
  return ghost
}

export interface AutocompleteCorpus {
  titles?: string[]
  artists?: string[]
  genres?: string[]
  /** Palavras da biblioteca (títulos, artistas e letras) para sugerir em qualquer campo. */
  words?: string[]
  /** Frases prontas da biblioteca (linhas de letra, títulos) para completar frases inteiras. */
  phrases?: string[]
}

export interface TabAutocompleteOptions {
  /** Biblioteca do app (títulos/artistas/gêneros salvos), consultada a cada sugestão. */
  corpus?: () => AutocompleteCorpus
}

/**
 * Liga o autocomplete global. Devolve a função que desliga tudo.
 * A sugestão aparece em cinza logo à frente do cursor, com a tecla Tab
 * ao lado; o Tab completa apenas quando há sugestão para o campo focado.
 */
export function attachTabAutocomplete(doc: Document = document, options: TabAutocompleteOptions = {}): () => void {
  const ghost = ensureGhost(doc)
  let current: { field: AutocompleteField; insert: string; completion?: string } | null = null
  let dismissed = false

  function hide() {
    current = null
    ghost.style.display = 'none'
    ghost.textContent = ''
  }

  const genericSource: SuggestionSource = { words: GENERIC_DICTIONARY, minPrefix: MIN_GENERIC_PREFIX, order: 'shortest' }
  let chordCatalog: string[] | null = null

  function currentLineAt(value: string, caret: number): string {
    const start = value.lastIndexOf('\n', Math.max(0, caret - 1)) + 1
    const nl = value.indexOf('\n', caret)
    return value.slice(start, nl === -1 ? value.length : nl)
  }

  function looksLikeChordLine(line: string): boolean {
    const tokens = line.trim().split(/\s+/).filter(Boolean)
    if (!tokens.length) return false
    return tokens.filter((t) => CHORD_TOKEN_RE.test(t)).length / tokens.length >= 0.6
  }

  /** undefined = linha normal (sugerir palavras); null = linha de acordes sem candidato. */
  function chordSuggestion(field: AutocompleteField, word: string): string | null | undefined {
    const caret = field.selectionStart
    if (caret === null || !looksLikeChordLine(currentLineAt(field.value, caret))) return undefined
    if (word.length < MIN_PREFIX) return null
    const counts = new Map<string, number>()
    for (const token of field.value.split(/\s+/)) {
      if (CHORD_TOKEN_RE.test(token)) counts.set(token, (counts.get(token) ?? 0) + 1)
    }
    const inField = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([token]) => token)
    if (!chordCatalog) chordCatalog = buildChordCatalog().map((c) => c.name)
    return suggestionFromSources(word, [
      { words: inField, order: 'first' },
      { words: chordCatalog, order: 'shortest' },
    ])
  }

  function suggestFor(field: AutocompleteField, word: string): string | null {
    const kind = autocompleteFieldKind(field)
    const learned = recallWords()
    if (kind === 'lyric') {
      const chord = chordSuggestion(field, word)
      if (chord !== undefined) return chord
      return suggestionFromSources(word, [
        { words: wordsFromText(field.value), order: 'first' },
        { words: learned, order: 'first' },
        genericSource,
      ])
    }
    const corpus = options.corpus?.() ?? {}
    const titleWords = wordsFromText((corpus.titles ?? []).join(' '))
    const artistWords = wordsFromText((corpus.artists ?? []).join(' '))
    const genreWords = wordsFromText((corpus.genres ?? []).join(' '))
    const allWords = wordsFromText([...(corpus.titles ?? []), ...(corpus.artists ?? []), ...(corpus.genres ?? [])].join(' '))
    const corpusWords = corpus.words ?? []
    switch (kind) {
      case 'artist':
        return suggestionFromSources(word, [
          { words: learned, order: 'first' },
          { words: artistWords, order: 'first' },
          { words: titleWords, order: 'first' },
          { words: corpusWords, order: 'first' },
          genericSource,
        ])
      case 'title':
        return suggestionFromSources(word, [
          { words: learned, order: 'first' },
          { words: titleWords, order: 'first' },
          { words: artistWords, order: 'first' },
          { words: corpusWords, order: 'first' },
          genericSource,
        ])
      case 'genre':
        return suggestionFromSources(word, [
          { words: genreWords, order: 'first' },
          { words: learned, order: 'first' },
          { words: corpusWords, order: 'first' },
          genericSource,
        ])
      case 'search':
        return suggestionFromSources(word, [
          { words: learned, order: 'first' },
          { words: wordsFromText([...(corpus.titles ?? []), ...(corpus.artists ?? [])].join(' ')), order: 'first' },
          { words: corpusWords, order: 'first' },
          genericSource,
        ])
      default:
        return suggestionFromSources(word, [
          { words: learned, order: 'first' },
          { words: corpusWords, order: 'first' },
          { words: allWords, order: 'first' },
          genericSource,
        ])
    }
  }

  /**
   * Texto a inserir no cursor agora: primeiro o resto de uma frase
   * conhecida (letra repetida, título da biblioteca, frase que o usuário
   * já digitou); sem frase, a próxima palavra das fontes por contexto.
   * Em linha de acordes, só acordes — nunca palavra.
   */
  function suggestInsert(field: AutocompleteField): { insert: string; completion?: string } | null {
    const caret = field.selectionStart ?? field.value.length
    const { word } = currentWordAt(field.value, caret)
    const kind = autocompleteFieldKind(field)
    if (kind === 'lyric') {
      const chord = chordSuggestion(field, word)
      if (chord !== undefined) {
        if (!chord) return null
        const insert = chord.slice(word.length)
        return insert ? { insert, completion: chord } : null
      }
    }
    const before = field.value.slice(0, caret)
    const learnedPhrases = recallPhrases()
    const corpus = options.corpus?.() ?? {}
    const corpusPhrases = corpus.phrases?.length
      ? corpus.phrases
      : [...(corpus.titles ?? []), ...(corpus.artists ?? []), ...(corpus.genres ?? [])]
    const groups = kind === 'lyric'
      ? [phrasesFromText(field.value), learnedPhrases, corpusPhrases]
      : kind === 'genre'
        ? [corpusPhrases, learnedPhrases]
        : [learnedPhrases, corpusPhrases]
    for (const group of groups) {
      const insert = phraseSuggestion(before, group)
      if (insert) return { insert }
    }
    const completion = suggestFor(field, word)
    if (completion) {
      const insert = completion.slice(word.length)
      if (insert) return { insert, completion }
    }
    // Último recurso: frase comum que ainda não existe no app/biblioteca.
    // Exige 3 letras ou uma frase já começada (2+ palavras), para não
    // empurrar frase genérica com prefixo curtíssimo.
    const beforeWordCount = before.trim() ? before.trim().split(/\s+/).length : 0
    const builtinInsert = word.length >= 3 || beforeWordCount >= 2
      ? phraseSuggestion(before, BUILTIN_COMMON_PHRASES)
      : null
    return builtinInsert ? { insert: builtinInsert } : null
  }

  /** Desenha o fantasma inline: espelho do campo com a sugestão em cinza. */
  function renderGhost(field: AutocompleteField, insert: string) {
    const caret = field.selectionStart ?? field.value.length
    const rect = field.getBoundingClientRect()
    const cs = doc.defaultView?.getComputedStyle(field)
    const isArea = typeof HTMLTextAreaElement !== 'undefined' && field instanceof HTMLTextAreaElement
    const px = (v: string | undefined): number => parseFloat(v ?? '') || 0
    ghost.textContent = ''
    ghost.style.left = `${rect.left}px`
    ghost.style.top = `${rect.top}px`
    ghost.style.width = `${rect.width}px`
    ghost.style.height = `${rect.height}px`

    const inner = doc.createElement('div')
    inner.style.cssText = [
      'position:absolute',
      'left:0',
      'top:0',
      'box-sizing:border-box',
      `width:${rect.width}px`,
      `padding:${px(cs?.paddingTop) + px(cs?.borderTopWidth)}px ${px(cs?.paddingRight) + px(cs?.borderRightWidth)}px 0 ${px(cs?.paddingLeft) + px(cs?.borderLeftWidth)}px`,
      `font-family:${cs?.fontFamily || 'inherit'}`,
      `font-size:${cs?.fontSize || 'inherit'}`,
      `font-weight:${cs?.fontWeight || 'inherit'}`,
      `font-style:${cs?.fontStyle || 'inherit'}`,
      `letter-spacing:${cs?.letterSpacing || 'normal'}`,
      `line-height:${cs?.lineHeight || 'normal'}`,
      `text-align:${cs?.textAlign || 'left'}`,
      `white-space:${isArea ? (cs?.whiteSpace || 'pre-wrap') : 'pre'}`,
      `overflow-wrap:${cs?.overflowWrap || 'normal'}`,
      `transform:translate(${-field.scrollLeft}px, ${isArea ? -field.scrollTop : 0}px)`,
    ].join(';')

    const span = (text: string, transparent: boolean): HTMLSpanElement => {
      const s = doc.createElement('span')
      s.textContent = text
      if (transparent) s.style.color = 'transparent'
      return s
    }
    inner.appendChild(span(field.value.slice(0, caret), true))
    const ghostSpan = span(insert, false)
    ghostSpan.style.opacity = '0.55'
    if (cs?.color) ghostSpan.style.color = cs.color
    inner.appendChild(ghostSpan)
    inner.appendChild(span(field.value.slice(caret), true))

    const hint = doc.createElement('span')
    hint.setAttribute('data-mrq-tab-hint', '')
    hint.textContent = 'Tab'
    hint.style.cssText = [
      'display:inline-block',
      'margin-left:6px',
      'padding:0 5px',
      'border:1px solid rgba(128,128,128,.8)',
      'border-radius:4px',
      'font-size:10px',
      'line-height:1.6',
      'color:rgba(138,138,138,.95)',
    ].join(';')
    inner.appendChild(hint)

    ghost.appendChild(inner)
    ghost.style.display = 'block'
  }

  function refresh(field: AutocompleteField) {
    if (!isAutocompleteField(field) || dismissed) { hide(); return }
    const start = field.selectionStart
    const end = field.selectionEnd
    if (start === null || end === null || start !== end) { hide(); return }
    const suggestion = suggestInsert(field)
    if (!suggestion) { hide(); return }
    current = { field, insert: suggestion.insert, completion: suggestion.completion }
    renderGhost(field, suggestion.insert)
  }

  function learnFrom(field: AutocompleteField) {
    const caret = field.selectionStart
    if (caret === null || caret === 0) return
    const before = field.value[caret - 1]
    if (before !== undefined && !WORD_CHAR.test(before)) {
      rememberWord(currentWordAt(field.value, caret - 1).word)
    }
  }

  function complete(field: AutocompleteField, insert: string, completion?: string) {
    const caret = field.selectionStart
    if (caret === null) return
    const value = field.value.slice(0, caret) + insert + field.value.slice(caret)
    setNativeValue(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
    try { field.setSelectionRange(caret + insert.length, caret + insert.length) } catch { /* campo sem seleção */ }
    if (completion) rememberWord(completion)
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
    const target = event.target
    if (!isAutocompleteField(target)) return
    if (!dismissed) {
      // Recalcula na hora: a sugestão guardada pode estar velha (valor
      // posto sem evento de digitação) e o Tab não pode pular de linha.
      const fresh = current && current.field === target
        ? current
        : (() => {
            const suggestion = suggestInsert(target)
            return suggestion ? { field: target, insert: suggestion.insert, completion: suggestion.completion } : null
          })()
      if (fresh) {
        event.preventDefault()
        complete(fresh.field, fresh.insert, fresh.completion)
        return
      }
    }
    // Na letra (textarea), o Tab nunca sai da linha: sem sugestão, ele
    // insere a indentação no próprio campo, como num editor de texto.
    if (target instanceof HTMLTextAreaElement) {
      event.preventDefault()
      complete(target, '\t')
      return
    }
    // Campo de texto com conteúdo (título, artista, busca...): o Tab fica
    // no mesmo campo enquanto a pessoa está digitando — não muda de linha.
    // Campo vazio ou genérico (ex.: login) mantém a navegação normal.
    if (target.value.length > 0 && autocompleteFieldKind(target) !== 'generic') {
      event.preventDefault()
    }
  }

  function onFocusIn(event: FocusEvent) {
    const target = event.target
    if (isAutocompleteField(target)) {
      dismissed = false
      refresh(target)
    }
  }

  function onFocusOut(event: FocusEvent) {
    const target = event.target
    if (isAutocompleteField(target)) {
      // Aprende as palavras do campo ao sair — título/artista digitado uma
      // vez volta como sugestão nas próximas vezes. De trás para frente
      // para a mais repetida ficar no topo da lista aprendida.
      const words = wordsFromText(target.value).slice(0, 200)
      for (let i = words.length - 1; i >= 0; i -= 1) rememberWord(words[i])
      // E as frases inteiras: na próxima vez que o começo se repetir,
      // o fantasma já mostra o resto dela.
      const phrases = phrasesFromText(target.value).slice(0, 100)
      for (let i = phrases.length - 1; i >= 0; i -= 1) rememberPhrase(phrases[i])
    }
    hide()
  }
  function onReposition() { if (current) refresh(current.field) }

  // Mover o cursor com setas/clique reposiciona o fantasma sem digitar nada.
  function onCaretMove(event: Event) {
    const target = event.target
    if (current && isAutocompleteField(target) && target === current.field) refresh(target)
  }
  function onSelectionChange() {
    if (current && doc.activeElement === current.field) refresh(current.field)
  }

  doc.addEventListener('input', onInput, true)
  doc.addEventListener('keydown', onKeydown, true)
  doc.addEventListener('focusin', onFocusIn, true)
  doc.addEventListener('focusout', onFocusOut, true)
  doc.addEventListener('scroll', onReposition, true)
  doc.addEventListener('keyup', onCaretMove, true)
  doc.addEventListener('mouseup', onCaretMove, true)
  doc.addEventListener('selectionchange', onSelectionChange)
  doc.defaultView?.addEventListener('resize', onReposition)

  return () => {
    doc.removeEventListener('input', onInput, true)
    doc.removeEventListener('keydown', onKeydown, true)
    doc.removeEventListener('focusin', onFocusIn, true)
    doc.removeEventListener('focusout', onFocusOut, true)
    doc.removeEventListener('scroll', onReposition, true)
    doc.removeEventListener('keyup', onCaretMove, true)
    doc.removeEventListener('mouseup', onCaretMove, true)
    doc.removeEventListener('selectionchange', onSelectionChange)
    doc.defaultView?.removeEventListener('resize', onReposition)
    hide()
    ghost.remove()
  }
}
