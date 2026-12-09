# Página moderna de instalação Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Reorganizar visualmente a página de instalação para destacar o download recomendado e remover informação técnica desnecessária.

**Architecture:** Manter `Download.tsx` como componente único, reaproveitando `PLATFORMS`, o manifesto de downloads e os componentes `Card`/`Button` existentes. A mudança será visual e de composição, sem alterar URLs, detecção de plataforma ou lógica de instalação.

**Tech Stack:** React, TypeScript, Tailwind CSS, Vitest existente no projeto.

**Spec:** `docs/superpowers/specs/2026-12-09-download-page-design.md`

## Global Constraints

- Preservar a paleta escura e o acento `#00FF7F`.
- Preservar os links existentes de Windows e Android.
- Não gerar nem assinar instaladores Apple nesta alteração.
- Não alterar autenticação, sincronização ou estrutura do Drive.
- Remover comandos técnicos de compilação da interface pública.

## Review Focus

- Dispositivo detectado: deve continuar sendo claramente identificado e ter o botão principal.
- Manifesto sem arquivo publicado: macOS/iPhone devem continuar mostrando instruções, sem botão quebrado.
- Manifesto com URL externa: o download deve continuar abrindo corretamente.
- Layout responsivo: destaque e cartões devem funcionar em celular, tablet e desktop.
- Dados ausentes: a página não deve quebrar se `manifest.json` falhar ou vier sem arquivos.

---

### Task 1: Redesenhar o destaque e cartões de download

**Files:**
- Modify: `src/screens/Download.tsx:106-193`
- Test: `tests/Download.test.ts`, validação visual manual e `npm run build`

**Interfaces:**
- Consumes: `PLATFORMS`, `manifest.files`, `recommended`, `Card`, `PageTitle`.
- Produces: página com destaque visual do dispositivo recomendado e cartões compactos para os demais.

- [x] **Step 1: Confirmar o estado atual**

Verificar que os cartões usam `manifest.files`, que o dispositivo recomendado usa `recommended` e que o bloco “Gerar um instalador” não está mais presente.

- [x] **Step 2: Reorganizar o cabeçalho da página**

Manter `PageTitle`, mas reduzir texto secundário e transformar o dispositivo recomendado em uma área visual de destaque, preservando o selo de atualização e o texto de gratuidade.

- [x] **Step 3: Criar o cartão principal do dispositivo recomendado**

Usar o `Platform` correspondente a `recommended`, ícone, nome, resumo e o mesmo ramo de download já existente (`url`, `mirror` ou instruções). O cartão deve ser visualmente mais forte apenas quando houver uma plataforma detectada.

- [x] **Step 4: Ajustar os cartões dos demais sistemas**

Exibir os sistemas não recomendados em uma grade compacta, mantendo os estados “Pronto para baixar”, “Espelho disponível” e “Instalador ainda não publicado” sem alterar os links.

- [x] **Step 5: Preservar acessibilidade e responsividade**

Manter títulos semânticos, textos de botão descritivos, `target="_blank"` com `rel="noreferrer"` nos links externos e classes responsivas para celular/tablet/desktop.

- [x] **Step 6: Executar o build**

Run: `npm run build`

Expected: TypeScript e Vite concluem sem erros; avisos existentes de chunk dinâmico podem permanecer.

- [x] **Step 7: Revisar a alteração**

Run: `git diff --check`

Expected: nenhuma mensagem de erro de whitespace.

- [x] **Step 8: Commit**

```bash
git add src/screens/Download.tsx docs/superpowers/specs/2026-12-09-download-page-design.md docs/superpowers/plans/2026-12-09-download-page-modern-plan.md
git commit -m "feat: modernize download page"
```
