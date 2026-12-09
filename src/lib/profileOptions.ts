/** Listas completas para os campos do perfil — o usuário escolhe em vez de digitar. */

export const CITY_OPTIONS = [
  'São Paulo', 'Rio de Janeiro', 'Belo Horizonte', 'Brasília', 'Curitiba', 'Porto Alegre',
  'Recife', 'Salvador', 'Fortaleza', 'Manaus', 'Goiânia', 'Belém', 'Campinas',
  'Florianópolis', 'Natal', 'João Pessoa', 'Maceió', 'Aracaju', 'Vitória', 'Cuiabá',
  'Campo Grande', 'São Luís', 'Teresina', 'Macapá', 'Boa Vista', 'Rio Branco', 'Palmas',
  'Londrina', 'Juiz de Fora', 'Sorocaba', 'Niterói', 'Outra cidade',
]

export const INSTRUMENT_OPTIONS = [
  'Violão', 'Guitarra', 'Baixo', 'Contrabaixo', 'Teclado', 'Piano', 'Órgão', 'Bateria',
  'Percussão', 'Canto', 'Voz', 'Flauta', 'Saxofone', 'Clarinete', 'Trompete', 'Trombone',
  'Ukulele', 'Bandolim', 'Sanfona', 'Harpa', 'Violino', 'Violoncelo', 'Outro instrumento',
]

export const LANGUAGE_OPTIONS = [
  { value: 'pt-BR', label: 'Português (Brasil)' },
  { value: 'pt-PT', label: 'Português (Portugal)' },
  { value: 'en', label: 'English' },
  { value: 'es', label: 'Español' },
  { value: 'fr', label: 'Français' },
  { value: 'it', label: 'Italiano' },
  { value: 'de', label: 'Deutsch' },
  { value: 'ja', label: '日本語' },
  { value: 'ko', label: '한국어' },
  { value: 'ar', label: 'العربية' },
]

/** Inclui o valor já cadastrado para nada se perder quando ele não está na lista. */
export function withOption(options: string[], current: string): string[] {
  const value = (current ?? '').trim()
  if (!value || options.includes(value)) return options
  return [value, ...options]
}

export function withLanguageOption(
  options: { value: string; label: string }[],
  current: string,
): { value: string; label: string }[] {
  const value = (current ?? '').trim()
  if (!value || options.some((option) => option.value === value)) return options
  return [{ value, label: value }, ...options]
}
