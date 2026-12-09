# Instaladores do MRQ Cifras

Os comandos abaixo são executados na pasta `mrq-cifras-local`. Cada um gera um artefato instalável; nenhum é enviado para a Base44.

## Windows

```bash
npm run dist:win
```

Requisitos: Windows, Node 18+, `electron-builder` (já é dependência do projeto). O artefato fica em `release/MRQ-Cifras-Setup-<versão>.exe`. O primeiro execute pode mostrar o aviso do SmartScreen por ser um binário sem assinatura digital.

## macOS

```bash
npm run dist:mac
```

Requisitos: **macOS**, Node 18+ e as ferramentas nativas do sistema. O electron-builder gera `release/MRQ Cifras.dmg` e um `.zip`. Não é possível gerar um `.dmg` confiável dentro de Windows/Linux — por isso o comando avisa e encerra fora do macOS.

## iPhone / iPad

```bash
npm run dist:ios
```

Requisitos: **macOS**, Xcode, conta Apple Developer e perfil de assinatura. O comando sincroniza o `dist/` com o projeto Capacitor em `ios/App` via `npx cap sync ios` e abre o Xcode. Para distribuir: `Archive → Distribute App → TestFlight/App Store`; o `.ipa` é gerado pelo Xcode, não pelo Windows.

Alternativa sem loja: abrir `https://mrq-cifras.pages.dev` no Safari e usar **Compartilhar → Adicionar à Tela de Início** (o site tem `manifest.webmanifest` e meta tags iOS).

## Android

```bash
npm run dist:android
```

Requisitos: Android SDK (plataforma 35), `ANDROID_HOME` apontando para o SDK e JDK 17+. O comando roda `npm run build`, `npx cap sync android` e `gradlew assembleDebug`. O APK fica em `android/app/build/outputs/apk/debug/app-debug.apk`. Para habilitar o Gradle no Windows é necessário instalar o Android Studio (ele instala o SDK e o JDK).

Alternativa sem loja: abrir `https://mrq-cifras.pages.dev` no Chrome e usar **menu ⋮ → Instalar aplicativo**.

## Publicar os arquivos na página de download

Depois de gerar os artefatos:

```bash
npm run build
node scripts/make-download-manifest.mjs
```

O script copia os instaladores encontrados para `public/downloads/` e escreve `public/downloads/manifest.json` com nome, tamanho e data. A rota `/download` lê esse manifesto: quando há arquivo, mostra o botão **Baixar**; quando não há, mostra as instruções de build. Para publicar no site, faça o deploy com os arquivos de `dist/`.

Os dados do usuário continuam no dispositivo; o instalador não-envia cifras para servidores.
