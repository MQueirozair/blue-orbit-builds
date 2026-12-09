# SDD ledger — plan: docs/superpowers/plans/2026-11-25-songviewer-parity.md

Ruling: ambiente não é repositório git e o usuário não autorizou commit — scripts de worktree/commit do executing-plans não se aplicam; ledger manual neste arquivo.
Pre-flight: Task 4 consome `renderColoredText`/`speedEmoji` (Task 1), `isSongDownloaded` (Task 2), `sectionRanges`/`loopDelays` (Task 3) — assinaturas conferidas, sem conflito. Task 5 consome os mesmos mais `scrollDelay` — sem conflito.
Task 1: complete — `npm test -- --run tests/display.test.ts` → 4/4 PASS (RED por módulo ausente, GREEN após `src/lib/display.ts`).
Task 2: Ruling: `subscribePedal` recebe um segundo argumento opcional `status` para o botão Pedal refletir o estado; plano atualizado. Custo: nenhum.
Task 2: complete — `npm test -- --run tests/song-download.test.ts tests/stage-pedal.test.ts` → 6/6 PASS (RED por módulos ausentes, GREEN após `songDownload.ts` e `stagePedal.ts`).
Ruling: repo não é git; sem commits. Custo: nenhum histórico local, mas usuário não autorizou commit.
Task 3: Ruling: `sectionRanges` usa `end` exclusivo (índice da próxima seção) para permitir `slice`; plano corrigido. Custo: nenhum.
Task 3: complete — `npm test -- --run tests/auto-scroll.test.ts tests/song-loop.test.ts` → 3/3 PASS (RED por módulos ausentes, GREEN após `autoScroll.ts`/`songLoop.ts`).
Task 4: Ruling: `SongPrintExport` aceita `trigger={false}` e `open` controlado para o toolbar não duplicar o botão "Exportar cifra" na integração. Custo: prop extra, sem dependência nova.
Task 4: complete — `npm test -- --run tests/song-ui.test.ts` → 4/4 PASS (RED por imports ausentes, GREEN após `SongToolbar.tsx`, `SectionNavGrid.tsx`, `SongLoopPanel.tsx`, `SongPrintExport.tsx`).
Task 5: Ruling: o botão Pedal do toolbar expõe `aria-pressed` para refletir o estado global; sem dependência nova. Custo: um atributo acessível.
Task 5: complete — `npm test -- --run tests/chordviewer-parity.test.ts` → 9/9 PASS (RED com 9/9 falhas, GREEN após integração em `src/components/ChordViewer.tsx` e `aria-pressed` em `SongToolbar.tsx`).
Task 6: complete — `npm test` → 34 arquivos/123 testes PASS; `npm run build` → PASS (`✓ built in 12.87s`); verificação no browser local em `http://localhost:5174/song?id=r3j50k9v`: toolbar completo, grade de seções, acordes usados, loop e modal de exportação presentes, console sem erros. Nada commitado/publicado; Base44 intacto.
