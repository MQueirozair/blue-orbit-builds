# Publicação do fluxo de importação online — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Validar e publicar o fluxo já integrado de importação, busca online, revisão e vídeo do MRQ Cifras.

**Architecture:** Reutilizar a tela `/importer`, `ImportLinkDialog` e `src/lib/importLink.ts`. A persistência só ocorre nas ações explícitas de salvar; a leitura externa passa por validação de domínio e proxies de texto sem executar conteúdo remoto.

**Tech Stack:** React, TypeScript, Vite, Vitest, GitHub Actions/Cloudflare Pages.

**Spec:** `docs/superpowers/specs/2026-12-10-online-import-publish.md`

## Global Constraints

- Nada é salvo antes de confirmar.
- Aceitar somente HTTPS dos três domínios permitidos.
- Não contornar autenticação, captcha ou paywall.
- Conferir vídeo e conteúdo antes de salvar.

## Review Focus

- URL externa inválida ou de domínio não permitido deve ser rejeitada.
- HTML sem cifra confiável deve oferecer colagem manual.
- Links de YouTube inválidos não podem ser persistidos.
- Conteúdo duplicado deve pedir confirmação antes de criar outra cifra.
- Build publicado deve manter a rota `/importer` funcional.

---

### Task 1: Verificar implementação e regressões

**Files:**
- Review: `src/components/ImportLinkDialog.tsx`
- Review: `src/lib/importLink.ts`
- Review: `src/screens/Misc.tsx`
- Test: `tests/import-link.test.ts`

- [ ] Rodar os testes unitários do importador e a suíte completa.
- [ ] Rodar o build de produção.
- [ ] Corrigir somente falhas comprovadas pelos comandos.

### Task 2: Publicar

**Files:**
- Modify only files required by verification failures.

- [ ] Confirmar que a árvore não contém alterações do usuário além da documentação deste plano.
- [ ] Enviar a documentação/correções para `main`.
- [ ] Aguardar o deploy automático do Cloudflare Pages.
- [ ] Abrir `https://mrq-cifras.pages.dev/` e verificar a rota `/importer`.

### Task 3: Gate final

- [ ] Reexecutar build/testes após a publicação.
- [ ] Confirmar URL publicada e relatar qualquer limitação de fontes externas.
