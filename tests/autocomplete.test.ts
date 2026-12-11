import { afterEach, describe, expect, test } from 'vitest'
import {
  applyCompletion,
  attachTabAutocomplete,
  currentWordAt,
  isAutocompleteField,
  rememberWord,
  recallWords,
  suggestionForWord,
} from '../src/lib/autocomplete'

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

  test('Tab sem sugestão segue o fluxo normal (não é interceptado)', () => {
    const detach = attachTabAutocomplete(document)
    detachFns.push(detach)
    const el = field('textarea', 'xyzqw')
    el.dispatchEvent(new Event('input', { bubbles: true }))
    const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true })
    el.dispatchEvent(tab)
    expect(tab.defaultPrevented).toBe(false)
    expect(el.value).toBe('xyzqw')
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
})
