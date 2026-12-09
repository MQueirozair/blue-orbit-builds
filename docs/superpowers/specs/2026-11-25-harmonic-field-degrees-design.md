# Graus harmônicos e campo harmônico na cifra

## Intenção
Trazer para o visualizador de cifras local os dois recursos do SongViewer original que ainda faltavam: mostrar graus em algarismos romanos sobre os acordes e exibir o campo harmônico da tonalidade atual com seus 7 acordes.

## Abordagens
1. **Tabelas locais + conversão por grau (escolhida).** Um módulo `src/lib/harmony.ts` com os campos maior/menor e uma função que converte token de acorde para grau. Sem dependências, funciona offline e reusa `CHORD_RE`.
2. Biblioteca externa de teoria musical. Mais completa, mas adiciona peso e contraria o requisito offline/simples.
3. Gerar tudo a partir de semitons. Evita tabelas, mas perde a convenção de acordes diatônicos e nomes de graus do original.

## Desenho
- `harmonicField(key)` devolve 7 entradas `{ degree, chord }` usando maiúsculas para graus maiores, minúsculas para menores e `°` para diminuto.
- `chordToDegree(chord, key)` reconhece os acordes do campo e devolve o grau; acordes fora do campo ficam sem grau.
- `extractSheetChords(content)` devolve os acordes únicos da cifra para o painel “Acordes usados”.
- `ChordViewer` ganha um botão “Graus” (texto `#`/`I`) e um painel “Campo harmônico” com o tom atual, os 7 acordes e os acordes usados.
- A conversão usa o tom já transposto (`keyName`), então acompanha tom/capo/notation.

## Não-objetivos
- Não tocar em autenticação, sync, Base44 ou dados remotos.
- Não introduzir bibliotecas nem alterar o formato das cifras.

## Critérios
- Testes para campo maior/menor, conversão de grau e extração de acordes.
- `npm test` e `npm run build` verdes.
- Verificação no navegador local com o botão e o painel visíveis.
