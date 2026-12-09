# Carrossel de Vídeos com Loops — Design

**Data:** 2026-11-26

## Intenção

O usuário demonstrou no Base44 uma tela de carrossel de vídeos que falta no app local: ao abrir um vídeo do repertório, há player, cifra/letra, marcação de trechos por tempo, loops salvos por vídeo e partes nomeadas da música. Quer a mesma experiência no app local.

## Objetivos

- Tela local `RepertoireVideoCarousel` acessível a partir do repertório, com cards dos vídeos e botões Anterior/Próximo.
- Player embutido (YouTube, via `getYouTubeId`/`youtubeEmbedUrl` já existentes) com controles: Pedal, Ant., Próx., Letra, Normal/Repetir/Automático, Tom, Cifras, Metrônomo, cronômetro, Início, Fim, Criar Loop.
- `PARTES DA MÚSICA` com botões numerados derivados de `parseSongSections`; tocar uma parte com trecho marcado salva um loop com `sectionKey`.
- Loops por tempo salvos por vídeo no `localStorage`, com ativar/ir ao início/parar/excluir.
- Indicador `Linha atual / Linha X` durante loop na cifra (já implementado).

## Não objetivos

- Alterar o Base44 (somente leitura).
- Publicar, commitar ou sincronizar com a nuvem.
- Baixar vídeos ou burlar restrições do YouTube.
- Reescrever a cifra existente além do indicador de linha atual.

## Restrições

- Responder em português; usuário delega execução e não quer perguntas.
- Clean room: código novo escrito a partir da observação/recon, sem colar JSX/CSS original.
- Nenhum client ID, secret ou chave exibida no chat.
- Sem dependências novas; usar React/TypeScript/Vitest já presentes.
- Verificação obrigatória: `npm test` e `npm run build`.

## Abordagens

1. **Módulos puros + tela React (escolhida).** Lógica de tempo, modo de reprodução, partes e persistência em `src/lib/` com testes unitários; tela fina em `src/screens/`. Permite verificar comportamento sem iframe real e reusa padrões do projeto.
2. **Componente único.** Mais rápido, mas mistura tempo, persistência e UI num arquivo grande; difícil de testar e de revisar.
3. **Iframe do próprio Base44.** Rejeitado: depende da rede, viola offline-first e foge do controle local.

## Decisões de implementação

- Chave de storage: `video_loops_<youtubeId>`, valor = array JSON de loops. Storage corrompido é ignorado (lista vazia).
- `VideoLoop`: `{ id, start, end, label, sectionKey? }`; tempos em segundos, `end > start`.
- Partes vêm de `parseSongSections(content)` (já existente); `sectionKey = nome#ocorrência`, `label = nome` ou `nome N`. Nenhuma entidade separada de parte é persistida.
- Modo: `'off' | 'repeat' | 'auto'` (rótulos `Normal` / `Repetir` / `Automático`). Padrão lido de `localStorage['playback_default']`, senão `'off'`.
- `endOfVideo`: `off` para; `repeat` reinicia o mesmo; `auto` avança e **volta ao primeiro no fim** (comportamento observado).
- Loop ativo tem prioridade sobre `repeat`/`auto` ao terminar o vídeo; ao chegar a `end - 0.15` o player volta a `start` sem pausar (quando `settings.videoLoop` não está desligado).
- `Criar Loop` exige `Início` e `Fim` válidos (`end > start`), cria `Trecho N`, ativa e posiciona no início, **sem dar play**.
- `Parar` desativa apenas o loop ativo; a reprodução continua. `Excluir trecho` remove o loop persistido.
- Comunicação com o player via `postMessage` no iframe (`enablejsapi=1`); timer local de 200 ms mantém o cronômetro e as marcas utilizáveis quando a API do YouTube não carrega.
- Modelo local: um `youtubeUrl` por música; carrossel = músicas do repertório que têm vídeo, índice de vídeo fixo 0.
- A cifra usa os componentes existentes (`ChordViewer`) e ganhou apenas o indicador de linha atual durante loop.

## Entradas que merecem atenção

- Vídeo sem ID do YouTube: mostrar mensagem e manter cifra/controles utilizáveis.
- Início/Fim invertidos ou iguais: não criar loop; avisar.
- Loop com fim maior que a duração conhecida: limitar ao fim conhecido quando houver duração.
- Autoplay bloqueado pelo navegador: não travar a interface; aguardar interação.
- Vídeo bloqueado para incorporação (erro 100/101/150): mostrar aviso com link para abrir no YouTube.
- Sem seções na cifra: grade de partes vazia, sem quebrar os demais controles.
- Usuário sem trecho marcado: clicar em uma parte não cria loop; apenas seleciona a seção na letra.
