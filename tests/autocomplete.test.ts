import { afterEach, describe, expect, test } from 'vitest'
import {
  applyCompletion,
  attachTabAutocomplete,
  autocompleteFieldKind,
  currentWordAt,
  isAutocompleteField,
  phraseSuggestion,
  phrasesFromText,
  recallPhrases,
  rememberPhrase,
  rememberWord,
  recallWords,
  suggestionForWord,
  suggestionFromSources,
  wordsFromText,
} from '../src/lib/autocomplete'
import { BUILTIN_COMMON_PHRASES, COMMON_PORTUGUESE_WORDS } from '../src/lib/portugueseWords'

const DICTIONARY = ['louvor', 'música', 'refrão', 'versos', 'igreja', 'ensaio', 'coração']

describe('palavra atual no cursor', () => {
  test('pega as letras antes do cursor', () => {
    expect(currentWordAt('canta lou', 9)).toEqual({ start: 6, end: 9, word: 'lou' })
    expect(currentWordAt('coração', 7).word).toBe('coração')
    expect(currentWordAt('sem nada', 3)).toEqual({ start: 0, end: 3, word: 'sem' })
  })

  test('para no espaço, pontuação e início do texto', () => {
    expect(currentWordAt('olá, mu', 7).word).toBe('mu')
    expect(currentWordAt('', 0).word).toBe('')
    expect(currentWordAt('ab cd', 2).word).toBe('ab')
  })
})

describe('sugestão para a palavra digitada', () => {
  test('sugere a palavra do dicionário que começa com o prefixo', () => {
    expect(suggestionForWord('lou', DICTIONARY)).toBe('louvor')
    expect(suggestionForWord('mú', DICTIONARY)).toBe('música')
    expect(suggestionForWord('ref', DICTIONARY)).toBe('refrão')
  })

  test('respeita maiúscula inicial do que foi digitado', () => {
    expect(suggestionForWord('Lou', DICTIONARY)).toBe('Louvor')
    expect(suggestionForWord('MÚS', DICTIONARY)).toBe('MÚSICA')
  })

  test('não sugere com menos de 2 letras nem quando já está completa', () => {
    expect(suggestionForWord('l', DICTIONARY)).toBeNull()
    expect(suggestionForWord('', DICTIONARY)).toBeNull()
    expect(suggestionForWord('louvor', DICTIONARY)).toBeNull()
    expect(suggestionForWord('Louvor', DICTIONARY)).toBeNull()
  })

  test('sem candidato no dicionário devolve null', () => {
    expect(suggestionForWord('xyzqw', DICTIONARY)).toBeNull()
  })

  test('prefere a completação mais curta', () => {
    expect(suggestionForWord('ver', ['versos', 'verso', 'verdade'])).toBe('verso')
  })

  test('encontra sem acento: "mus" completa para "música"', () => {
    expect(suggestionForWord('mus', ['música'])).toBe('música')
    expect(suggestionForWord('refr', ['refrão'])).toBe('refrão')
  })
})

describe('fontes de sugestão por contexto', () => {
  test('palavra aprendida/do campo vence a genérica mais curta', () => {
    expect(suggestionFromSources('canta', [
      { words: ['cantarei'], order: 'first' },
      { words: ['canto', 'cantar'], order: 'shortest' },
    ])).toBe('cantarei')
  })

  test('só usa a fonte genérica quando as outras não têm candidato', () => {
    expect(suggestionFromSources('lou', [
      { words: ['xyz'], order: 'first' },
      { words: ['louvor'], order: 'shortest' },
    ])).toBe('louvor')
    expect(suggestionFromSources('lou', [
      { words: ['xyz'], order: 'first' },
    ])).toBeNull()
  })

  test('extrai as palavras do texto por frequência (a mais repetida primeiro)', () => {
    expect(wordsFromText('Canta canta amor canta\noutra vez, canta!')).toEqual(['canta', 'amor', 'outra', 'vez'])
    expect(wordsFromText('[Refrão] Aleluia, aleluia (90 bpm)')).toEqual(['aleluia', 'Refrão', 'bpm'])
  })

  test('identifica o tipo do campo pelo rótulo', () => {
    const artist = document.createElement('input')
    artist.setAttribute('aria-label', 'Artista')
    expect(autocompleteFieldKind(artist)).toBe('artist')

    const title = document.createElement('input')
    title.setAttribute('placeholder', 'Nome da música')
    expect(autocompleteFieldKind(title)).toBe('title')

    const genre = document.createElement('input')
    genre.setAttribute('aria-label', 'Gênero')
    expect(autocompleteFieldKind(genre)).toBe('genre')

    const lyric = document.createElement('textarea')
    lyric.setAttribute('aria-label', 'Cifra')
    expect(autocompleteFieldKind(lyric)).toBe('lyric')
  })
})

describe('aplicar a completação', () => {
  test('troca só o pedaço digitado e põe o cursor no fim', () => {
    expect(applyCompletion('canta lou', 9, 'louvor')).toEqual({ value: 'canta louvor', caret: 12 })
    expect(applyCompletion('Lou e glória', 3, 'Louvor')).toEqual({ value: 'Louvor e glória', caret: 6 })
  })
})

describe('campos elegíveis', () => {
  test('texto e textarea entram; senha, número, data e arquivo ficam de fora', () => {
    const text = document.createElement('input')
    text.type = 'text'
    const blank = document.createElement('input')
    blank.type = ''
    const area = document.createElement('textarea')
    const password = document.createElement('input')
    password.type = 'password'
    const number = document.createElement('input')
    number.type = 'number'
    const date = document.createElement('input')
    date.type = 'date'
    const file = document.createElement('input')
    file.type = 'file'
    const readonly = document.createElement('textarea')
    readonly.readOnly = true
    const optedOut = document.createElement('input')
    optedOut.setAttribute('data-no-autocomplete', '')

    expect(isAutocompleteField(text)).toBe(true)
    expect(isAutocompleteField(blank)).toBe(true)
    expect(isAutocompleteField(area)).toBe(true)
    expect(isAutocompleteField(password)).toBe(false)
    expect(isAutocompleteField(number)).toBe(false)
    expect(isAutocompleteField(date)).toBe(false)
    expect(isAutocompleteField(file)).toBe(false)
    expect(isAutocompleteField(readonly)).toBe(false)
    expect(isAutocompleteField(optedOut)).toBe(false)
    expect(isAutocompleteField(document.createElement('div'))).toBe(false)
    expect(isAutocompleteField(null)).toBe(false)
  })
})

describe('palavras aprendidas', () => {
  test('lembra palavras digitadas e recupera depois, sem repetir', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    rememberWord('aleluia')
    rememberWord('Aleluia')
    rememberWord('ab')
    expect(recallWords()).toContain('aleluia')
    expect(recallWords().filter((w) => w === 'aleluia')).toHaveLength(1)
    expect(recallWords()).not.toContain('ab')
  })
})

describe('integração: sugestão fantasma e Tab completa', () => {
  const detachFns: Array<() => void> = []
  afterEach(() => {
    while (detachFns.length) detachFns.pop()?.()
    document.body.innerHTML = ''
    document.getElementById('mrq-autocomplete-ghost')?.remove()
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
  })

  function field(tag: 'input' | 'textarea', value: string) {
    const el = document.createElement(tag) as HTMLInputElement & HTMLTextAreaElement
    el.value = value
    document.body.appendChild(el)
    el.focus()
    el.setSelectionRange(value.length, value.length)
    return el
  }

  test('digitar mostra a palavra à frente e Tab completa só naquele campo', () => {
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'lou')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('louvor')
    expect(ghost?.style.display).not.toBe('none')

    el.setSelectionRange(3, 3)
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(el.value).toBe('louvor')
    expect(el.selectionStart).toBe(6)
  })

  test('Tab na letra sem sugestão fica na linha e insere indentação (não sai do campo)', () => {
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('textarea', 'xyzqw')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(el.value).toBe('xyzqw\t')
    expect(el.selectionStart).toBe(6)
    expect(document.activeElement).toBe(el)
  })

  test('Tab em campo de título sem sugestão fica no campo (não muda de linha)', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'xyzqw')
    el.setAttribute('aria-label', 'Título da música')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(el.value).toBe('xyzqw')
    expect(document.activeElement).toBe(el)
  })

  test('Tab em campo de artista sem sugestão fica no campo (não muda de linha)', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'xyzqw')
    el.setAttribute('aria-label', 'Artista')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(el.value).toBe('xyzqw')
    expect(document.activeElement).toBe(el)
  })

  test('Tab em campo genérico sem sugestão continua navegando entre campos', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'xyzqw')
    el.setAttribute('placeholder', 'Digite aqui')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(false)
    expect(el.value).toBe('xyzqw')
  })

  test('Tab em título vazio continua navegando; Shift+Tab preenchido também', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const empty = field('input', '')
    empty.setAttribute('aria-label', 'Título da música')
    const tabEmpty = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    empty.dispatchEvent(tabEmpty)
    expect(tabEmpty.defaultPrevented).toBe(false)

    const filled = field('input', 'xyzqw')
    filled.setAttribute('aria-label', 'Título da música')
    filled.dispatchEvent(new Event('input', { bubbles: true }))
    const shiftTab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true })
    filled.dispatchEvent(shiftTab)
    expect(shiftTab.defaultPrevented).toBe(false)
    expect(filled.value).toBe('xyzqw')
  })

  test('Tab recalcula a sugestão na hora, mesmo sem evento de digitação', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', '')
    // Valor colocado sem evento "input": a sugestão guardada está vazia/velha.
    el.value = 'lou'
    el.setSelectionRange(3, 3)
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(true)
    expect(el.value).toBe('louvor')
  })

  test('Escape dispensa a sugestão até digitar de novo', () => {
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'lou')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(false)
    expect(el.value).toBe('lou')
  })

  test('campo Artista sugere os nomes da biblioteca, não palavra genérica', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    const detach = attachTabAutocomplete(document, {
      corpus: () => ({ titles: ['Grandes Coisas'], artists: ['Aline Barros', 'Fernanda Brum'], genres: ['Louvor'] }),
    })
    detachFns.push(detach)
    const el = field('input', 'Al')
    el.setAttribute('aria-label', 'Artista')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('Aline')
    expect(ghost?.textContent).not.toContain('aleluia')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    // A frase conhecida é completada inteira, não só a primeira palavra.
    expect(el.value).toBe('Aline Barros')
  })

  test('palavra que o usuário já digitou vence a genérica mais curta', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    rememberWord('cantarei')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'canta')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('cantarei')
  })

  test('texto já digitado no editor vira sugestão na mesma cifra', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('textarea', 'Maravilhoso é o Senhor\nMaravilhoso é grande\nMar')
    el.setAttribute('aria-label', 'Cifra')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('Maravilhoso')
  })

  test('linha de acordes sugere acorde, nunca palavra genérica', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('textarea', '[Verso 1]\n  Am')
    el.setAttribute('aria-label', 'Cifra')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('Am')
    expect(ghost?.textContent).not.toContain('mor')
  })

  test('prefixo curto (2 letras) não busca no dicionário genérico', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'ca')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent ?? '').toBe('')
  })

  test('sair do campo aprende as palavras digitadas', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'Aline Barros')
    el.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    expect(recallWords()).toContain('aline')
    expect(recallWords()).toContain('barros')
  })

  test('sugestão fantasma fica inline, à frente do cursor, com a tecla Tab', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'lou')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    // O fantasma mostra o texto digitado + o resto em cinza, na mesma linha.
    expect(ghost?.textContent).toContain('louvor')
    expect(ghost?.style.display).not.toBe('none')
    const hint = ghost?.querySelector('[data-mrq-tab-hint]')
    expect(hint?.textContent).toBe('Tab')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(el.value).toBe('louvor')
  })

  test('frase já digitada na letra completa o resto da linha com Tab', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('textarea', 'Carregue uma lista de canções\ncarregue')
    el.setAttribute('aria-label', 'Cifra')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('uma lista de canções')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    // O que já estava digitado ("carregue") fica como está; o Tab só acrescenta o resto.
    expect(el.value).toBe('Carregue uma lista de canções\ncarregue uma lista de canções')
  })

  test('frase digitada antes é aprendida e sugerida depois, inteira', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const first = field('input', 'carregue uma lista de todas as canções')
    first.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    expect(recallPhrases()).toContain('carregue uma lista de todas as canções')

    const el = field('input', 'carreg')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('ue uma lista de todas as canções')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(el.value).toBe('carregue uma lista de todas as canções')
  })

  test('título da biblioteca completa o resto do título com Tab', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document, {
      corpus: () => ({ titles: ['Caminho de Luz'], artists: [], genres: [] }),
    })
    detachFns.push(detach)
    const el = field('input', 'Caminho de')
    el.setAttribute('aria-label', 'Título')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('Luz')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(el.value).toBe('Caminho de Luz')
  })

  test('palavra que só existe na letra da biblioteca é sugerida em campo comum', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document, {
      corpus: () => ({ words: ['Maravilhoso'] }),
    })
    detachFns.push(detach)
    const el = field('input', 'Mara')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('Maravilhoso')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(el.value).toBe('Maravilhoso')
  })

  test('palavra comum que ainda não existe no app aparece como sugestão', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('input', 'janel')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('janela')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(el.value).toBe('janela')
  })

  test('frase comum que ainda não existe no app completa como último recurso', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('textarea', 'levanta as')
    el.setAttribute('aria-label', 'Cifra')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('mãos')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(el.value).toBe('levanta as mãos e canta')
  })

  test('palavra nova digitada numa tela volta como sugestão em outra tela', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.words')
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const first = field('input', 'borboletazul')
    first.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    expect(recallWords()).toContain('borboletazul')

    const el = field('input', 'borboletaz')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const ghost = document.getElementById('mrq-autocomplete-ghost')
    expect(ghost?.textContent).toContain('borboletazul')

    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(el.value).toBe('borboletazul')
  })
})

describe('continuação de frase conhecida', () => {
  const FRASES = ['carregue uma lista de todas as canções', 'Caminho de Luz', 'música e louvor']

  test('completa o resto da frase a partir do pedaço digitado', () => {
    expect(phraseSuggestion('carregue', FRASES)).toBe(' uma lista de todas as canções')
    expect(phraseSuggestion('carreg', FRASES)).toBe('ue uma lista de todas as canções')
    expect(phraseSuggestion('Caminho de', FRASES)).toBe(' Luz')
    expect(phraseSuggestion('Caminho de ', FRASES)).toBe('Luz')
  })

  test('ignora acentos e caixa ao casar a frase', () => {
    expect(phraseSuggestion('musica e', FRASES)).toBe(' louvor')
    expect(phraseSuggestion('caminho d', FRASES)).toBe('e Luz')
    expect(phraseSuggestion('lou', ['Louvor e adoração'])).toBe('vor e adoração')
  })

  test('prefere o casamento de mais palavras, não a primeira frase qualquer', () => {
    expect(phraseSuggestion('de luz', ['luz brilha forte', 'de luz eterna'])).toBe(' eterna')
  })

  test('sem frase conhecida, ou já completa, devolve null', () => {
    expect(phraseSuggestion('xyzqw', FRASES)).toBeNull()
    expect(phraseSuggestion('', FRASES)).toBeNull()
    expect(phraseSuggestion('Caminho de Luz', FRASES)).toBeNull()
    expect(phraseSuggestion('c', FRASES)).toBeNull()
  })

  test('extrai frases de um texto por linha e por sentença', () => {
    expect(phrasesFromText('Carregue uma lista de canções.\nOutra frase aqui agora\ncurta')).toEqual([
      'Carregue uma lista de canções.',
      'Outra frase aqui agora',
    ])
  })

  test('lembra frases digitadas sem repetir', () => {
    localStorage.removeItem('mrq-cifras.autocomplete.phrases')
    rememberPhrase('carregue uma lista de canções')
    rememberPhrase('Carregue uma lista de canções')
    rememberPhrase('só duas')
    // Sem repetir: a forma digitada por último é a que fica.
    expect(recallPhrases()).toEqual(['Carregue uma lista de canções'])
  })
})

describe('palavras e frases novas fora da biblioteca', () => {
  test('vocabulário comum sugere palavra que ainda não existe no app', () => {
    expect(suggestionForWord('janel', COMMON_PORTUGUESE_WORDS)).toBe('janela')
    expect(suggestionForWord('borbolet', COMMON_PORTUGUESE_WORDS)).toBe('borboleta')
  })

  test('frases comuns de louvor entram como último recurso', () => {
    expect(BUILTIN_COMMON_PHRASES).toContain('levanta as mãos e canta')
    expect(phraseSuggestion('levanta as', BUILTIN_COMMON_PHRASES)).toBe(' mãos e canta')
  })
})
