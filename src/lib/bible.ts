// Carregador da Bíblia ARC (Almeida Revista e Corrigida) com cache local.
// Após a primeira leitura de cada livro, funciona 100% offline.
const BASE_URL = 'https://raw.githubusercontent.com/maatheusgois/bible/main/versions/pt-br/arc'
const CACHE_PREFIX = 'bible_arc_'

export const BIBLE_BOOKS = {
  'Antigo Testamento': [
    { name: 'Gênesis', abbr: 'gn', chapters: 50 },
    { name: 'Êxodo', abbr: 'ex', chapters: 40 },
    { name: 'Levítico', abbr: 'lv', chapters: 27 },
    { name: 'Números', abbr: 'nm', chapters: 36 },
    { name: 'Deuteronômio', abbr: 'dt', chapters: 34 },
    { name: 'Josué', abbr: 'js', chapters: 24 },
    { name: 'Juízes', abbr: 'jud', chapters: 21 },
    { name: 'Rute', abbr: 'rt', chapters: 4 },
    { name: '1 Samuel', abbr: '1sm', chapters: 31 },
    { name: '2 Samuel', abbr: '2sm', chapters: 24 },
    { name: '1 Reis', abbr: '1kgs', chapters: 22 },
    { name: '2 Reis', abbr: '2kgs', chapters: 25 },
    { name: '1 Crônicas', abbr: '1ch', chapters: 29 },
    { name: '2 Crônicas', abbr: '2ch', chapters: 36 },
    { name: 'Esdras', abbr: 'ezr', chapters: 10 },
    { name: 'Neemias', abbr: 'ne', chapters: 13 },
    { name: 'Ester', abbr: 'et', chapters: 10 },
    { name: 'Jó', abbr: 'job', chapters: 42 },
    { name: 'Salmos', abbr: 'ps', chapters: 150 },
    { name: 'Provérbios', abbr: 'prv', chapters: 31 },
    { name: 'Eclesiastes', abbr: 'ec', chapters: 12 },
    { name: 'Cantares', abbr: 'so', chapters: 8 },
    { name: 'Isaías', abbr: 'is', chapters: 66 },
    { name: 'Jeremias', abbr: 'jr', chapters: 52 },
    { name: 'Lamentações', abbr: 'lm', chapters: 5 },
    { name: 'Ezequiel', abbr: 'ez', chapters: 48 },
    { name: 'Daniel', abbr: 'dn', chapters: 12 },
    { name: 'Oséias', abbr: 'ho', chapters: 14 },
    { name: 'Joel', abbr: 'jl', chapters: 3 },
    { name: 'Amós', abbr: 'am', chapters: 9 },
    { name: 'Obadias', abbr: 'ob', chapters: 1 },
    { name: 'Jonas', abbr: 'jn', chapters: 4 },
    { name: 'Miquéias', abbr: 'mi', chapters: 7 },
    { name: 'Naum', abbr: 'na', chapters: 3 },
    { name: 'Habacuque', abbr: 'hk', chapters: 3 },
    { name: 'Sofonias', abbr: 'zp', chapters: 3 },
    { name: 'Ageu', abbr: 'hg', chapters: 2 },
    { name: 'Zacarias', abbr: 'zc', chapters: 14 },
    { name: 'Malaquias', abbr: 'ml', chapters: 4 },
  ],
  'Novo Testamento': [
    { name: 'Mateus', abbr: 'mt', chapters: 28 },
    { name: 'Marcos', abbr: 'mk', chapters: 16 },
    { name: 'Lucas', abbr: 'lk', chapters: 24 },
    { name: 'João', abbr: 'jo', chapters: 21 },
    { name: 'Atos', abbr: 'act', chapters: 28 },
    { name: 'Romanos', abbr: 'rm', chapters: 16 },
    { name: '1 Coríntios', abbr: '1co', chapters: 16 },
    { name: '2 Coríntios', abbr: '2co', chapters: 13 },
    { name: 'Gálatas', abbr: 'gl', chapters: 6 },
    { name: 'Efésios', abbr: 'eph', chapters: 6 },
    { name: 'Filipenses', abbr: 'ph', chapters: 4 },
    { name: 'Colossenses', abbr: 'cl', chapters: 4 },
    { name: '1 Tessalonicenses', abbr: '1ts', chapters: 5 },
    { name: '2 Tessalonicenses', abbr: '2ts', chapters: 3 },
    { name: '1 Timóteo', abbr: '1tm', chapters: 6 },
    { name: '2 Timóteo', abbr: '2tm', chapters: 4 },
    { name: 'Tito', abbr: 'tt', chapters: 3 },
    { name: 'Filemom', abbr: 'phm', chapters: 1 },
    { name: 'Hebreus', abbr: 'hb', chapters: 13 },
    { name: 'Tiago', abbr: 'jm', chapters: 5 },
    { name: '1 Pedro', abbr: '1pe', chapters: 5 },
    { name: '2 Pedro', abbr: '2pe', chapters: 3 },
    { name: '1 João', abbr: '1jo', chapters: 5 },
    { name: '2 João', abbr: '2jo', chapters: 1 },
    { name: '3 João', abbr: '3jo', chapters: 1 },
    { name: 'Judas', abbr: 'jd', chapters: 1 },
    { name: 'Apocalipse', abbr: 're', chapters: 22 },
  ],
}

export type BibleVerse = { verse: number; text: string }

export async function getBookChapters(abbr: string): Promise<string[][] | null> {
  const cacheKey = `${CACHE_PREFIX}${abbr}`
  try {
    const cached = localStorage.getItem(cacheKey)
    if (cached) return JSON.parse(cached) as string[][]
  } catch { /* cache corrompido */ }
  try {
    const res = await fetch(`${BASE_URL}/${abbr}/${abbr}.json`)
    if (!res.ok) throw new Error('not found')
    const data = await res.json()
    const chapters = (data.chapters || []) as string[][]
    try { localStorage.setItem(cacheKey, JSON.stringify(chapters)) } catch { /* cheio */ }
    return chapters
  } catch {
    return null
  }
}

export async function getChapter(abbr: string, chapter: number): Promise<BibleVerse[]> {
  const chapters = await getBookChapters(abbr)
  if (!chapters) return []
  const idx = chapter - 1
  if (idx < 0 || idx >= chapters.length) return []
  const verses = chapters[idx] || []
  return verses.map((text, i) => ({ verse: i + 1, text: String(text) }))
}

export function isBookCached(abbr: string): boolean {
  try { return !!localStorage.getItem(`${CACHE_PREFIX}${abbr}`) } catch { return false }
}

export function allBooks() {
  return [...BIBLE_BOOKS['Antigo Testamento'], ...BIBLE_BOOKS['Novo Testamento']]
}
export function findBook(name: string) {
  return allBooks().find((b) => b.name === name)
}
