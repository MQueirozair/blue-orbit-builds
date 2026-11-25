# Importar utilitários puros do Base44 — desenho curto

## Intenção

Trazer para o projeto local as partes úteis e puras do código do Base44 que complementam o que já existe, sem depender do Base44 e sem mexer no miolo offline/SQLite. O usuário aprovou este escopo (“sim”) e delegou a execução (“você faz tudo eu não sei”).

## Objetivos

- Converter para TypeScript, em `src/lib/`, apenas funções sem backend: normalização de texto, parsing de seções de cifra, navegação de seções, nomes de tons enarmônicos e leitura de flags locais.
- Cada função com teste unitário rodando em `npm test`.
- Nomes distintos dos que já existem em `src/lib/chords.ts`, para não colidir com o motor clean-room.

## Não-objetivos

- Não alterar `types.ts`, repositories, sync, telas ou modelo de dados.
- Não trazer entidades ricas para o runtime (ficam só como referência em `docs/comparativo-base44.md`).
- Não duplicar transposição de acordes, `parseSheet`, `transposeSheet` ou catalogação — isso já existe em `src/lib/chords.ts`.
- Não adicionar dependências, não usar `@base44/sdk`, não fazer requisições de rede.

## Restrições

- TypeScript `strict`, Vite, Vitest com `jsdom`.
- Nenhuma escrita no Base44, nenhum token copiado (regra do usuário desde o import).
- Nenhuma leitura de segredo ou dado do backup `J:\`.

## Abordagens consideradas

1. **Portar só funções puras para novos módulos em `src/lib/` (escolhida).** Mantém o runtime local intacto, facilita teste e evita dependência do Base44.
2. Copiar os arquivos `.jsx` como vieram — rejeitada: usam caminhos `@/`, dependem de componentes/estado do Base44 e duplicariam o motor de acordes.
3. Mesclar tudo em `src/lib/chords.ts` — rejeitada: risco de regressão no motor que já passa nos testes.

## Partes

- `src/lib/textUtils.ts`: `normalizeText`, `normalizeForSort`, `searchInMultipleFields`, `isSectionLine`, `isChordToken`, `isChordLineLoose`.
- `src/lib/songSections.ts`: `parseSongSections`.
- `src/lib/sectionNav.ts`: `sectionColor`, `abbreviateSection`, `withOpacity`, `getSectionNavOpacity`.
- `src/lib/keyNames.ts`: `ALL_KEYS`, `keyToIndex`, `normalizeKey`, `semitoneOffset`.
- `src/lib/featureFlags.ts`: `isFeatureEnabled`.

## O que fica para depois

Ligar essas funções a telas específicas (busca, apresentação, navegação) é trabalho futuro, fora deste escopo.
