# Paridade do SongViewer local com o Base44

## Intenção
Trazer para o visualizador local os recursos do SongViewer do Base44 que ainda faltam: download offline, reset, tela cheia, fonte por música, pedal, auto-scroll completo, metrônomo com BPM, acordes usados, loop de trecho, grade flutuante de seções, coloração de texto, destaque da seção ativa, wake lock, badges, exportação PDF, modos leitura/performance e vídeo no toolbar.

## Abordagens
1. **Componentes locais + evento global (escolhida).** Módulos puros para lógica (auto-scroll, loop, pedal, texto) e componentes React pequenos, sem dependências novas; reusa `settings`, `store`, `songSections` e `ui`.
2. Biblioteca externa de MIDI/PDF. Mais completa, mas quebra offline-first e adiciona peso.
3. Reescrever o ChordViewer inteiro. Arriscado e contraria a preservação do que já passou nos testes.

## Desenho
- `src/lib/display.ts`: `renderColoredText(line)` transforma `{}` `()` `<>` `*...*` em spans coloridos; `speedEmoji(1..8)`; `speedDelay(1..8)`.
- `src/lib/stagePedal.ts`: singleton com `toggle()`, `status()` e listening de `pedal:action` via `KeyboardEvent`/MIDI opcional; emite ações `next`, `prev`, `transposeUp`, `transposeDown`, `toggleChords`.
- `src/lib/songDownload.ts`: `isSongDownloaded(id)` / `downloadSong(song)` via `localStorage` (`mrqcifras.downloads`).
- `src/components/SongToolbar.tsx`: barra com zoom lock, busca, tom, BPM/compasso, fonte −/+, olho, graus, vídeo, download, metrônomo, loop, reset, PDF, leitura, performance, tela cheia, pedal e auto-scroll.
- `src/components/SongLoop.tsx`: seletor de trecho por seção, início/fim, play/pause/stop/reset e velocidade, com realce das linhas.
- `src/components/SectionNavGrid.tsx`: grade flutuante com esconder/mostrar e destaque da seção ativa.
- `src/components/SongPrintExport.tsx`: modal de impressão/PDF via janela nova (sem jsPDF).
- `ChordViewer` integra tudo, com estados locais e preferências em `settings`.
- Wake lock e atalhos de teclado no `ChordViewer`; evento `pedal:action` tratado localmente.

## Não-objetivos
- Não autenticar, sincronizar, publicar ou alterar Base44/Supabase.
- Não instalar dependências.
- Não copiar JSX/CSS original: recon apenas como referência funcional.

## Critérios
- Testes para cada módulo puro e para comportamentos-chave integrados.
- `npm test` e `npm run build` verdes.
- Verificação no navegador local da cifra com todos os botões visíveis e funcionais.
