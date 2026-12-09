# Recon map: MRQ Cifras (web + desktop + mobile, local-first)

Scope: núcleo do app de cifras — musicas, cifras, transposição, apresentação, repertórios, live, sincronização offline-first. Inclui as telas do Base44 que têm equivalente ou equivalente parcial no app local.
For: o próprio músico/usuário dono do app, em uso offline.
Date: 2026-11-25

Estados abaixo são inferidos do dump já importado e do app local. Não houve navegação ao vivo no Base44 nesta etapa; nada foi escrito no app publicado.

## Sources

| # | source | URL | notes |
| --- | --- | --- | --- |
| 1 | dump de código Base44 já importado | file:///C:/Users/EST/Documents/Projeto%20Padr%C3%A3o/mrq-cifras-local/imports/base44-code/ | 237 arquivos; 19 entidades, 57 páginas, 131 componentes |
| 2 | cópia idêntica do dump em `replica-skill` | file:///C:/Users/EST/Documents/Projeto%20Padr%C3%A3o/replica-skill/base44-code.json | 237 chaves, 0 diferenças |
| 3 | relatório comparativo local | file:///C:/Users/EST/Documents/Projeto%20Padr%C3%A3o/mrq-cifras-local/docs/comparativo-base44.md | diferenças, riscos, ordem sugerida |
| 4 | backup real do usuário | file:///C:/Users/EST/Documents/mrq-cifras-backup-2026-11-05.json | 233 músicas, UTF-8, ainda não importado |
| 5 | app local em execução no repo | file:///C:/Users/EST/Documents/Projeto%20Padr%C3%A3o/mrq-cifras-local/ | 33 rotas, SQLite, mestre no Drive |

## Core loop

O músico abre uma cifra salva, transpõe para o seu tom, canta em apresentação ou live, e keeps o acervo e os repertórios sincronizados sem depender de rede.

## Screens

| ID | screen | route / how to reach | purpose | key components | states seen |
| --- | --- | --- | --- | --- | --- |
| S01 | Account | página Base44 Account.jsx → local `/account` | conta e preferências do usuário | perfil, formulário, botões | inferido: vazio, preenchido |
| S02 | Admin | Admin.jsx → `/admin` | administração local | tabela, ações | inferido: vazio, preenchido |
| S03 | AISongFinder | AISongFinder.jsx → `/ai-songs` | buscar músicas por IA | busca, resultados | inferido: vazio, carregando, erro |
| S04 | Bible | Bible.jsx → `/bible` | leitura bíblica | texto, seleção | inferido: carregando, preenchido |
| S05 | Chat | Chat.jsx → `/chat` | conversa | mensagens, input | inferido: vazio, preenchido |
| S06 | ChordDictionary | ChordDictionary.jsx → `/chords` | dicionário de acordes | catálogo, diagrama | inferido: vazio, preenchido |
| S07 | CifraClub | CifraClub.jsx → sem rota local | importar cifra externa | URL, preview | inferido: vazio, erro |
| S08 | Devotional | Devotional.jsx → `/devotional` | devocional | texto, data | inferido: carregando, preenchido |
| S09 | DownloadedSongs | DownloadedSongs.jsx → `/offline` | músicas baixadas | lista, status | inferido: vazio, preenchido |
| S10 | Downloads | Downloads.jsx → `/offline` | gerenciar downloads | fila, progresso | inferido: vazio, preenchido |
| S11 | EditPoll | EditPoll.jsx → sem rota local | editar enquete | formulário, opções | inferido: preenchido |
| S12 | EditRepertoire | EditRepertoire.jsx → `/repertoire` | editar repertório | lista, ordenação | inferido: vazio, preenchido |
| S13 | EditSong | EditSong.jsx → `/song` | editar cifra | editor, acordes | inferido: vazio, preenchido, erro |
| S14 | GroupAgenda | GroupAgenda.jsx → `/agenda` | agenda do grupo | calendário, eventos | inferido: vazio, preenchido |
| S15 | GroupInvite | GroupInvite.jsx → `/groups` | convite para grupo | link, códigos | inferido: vazio, enviado |
| S16 | Groups | Groups.jsx → `/groups` | grupos | cartões, criar | inferido: vazio, preenchido |
| S17 | GroupScale | GroupScale.jsx → `/scale` | escala de músicos | tabela, escalação | inferido: vazio, preenchido |
| S18 | GroupSettings | GroupSettings.jsx → `/groups` | configuração do grupo | formulário | inferido: preenchido |
| S19 | GroupStats | GroupStats.jsx → `/groups` | estatísticas do grupo | números, gráficos | inferido: vazio, preenchido |
| S20 | GroupView | GroupView.jsx → `/groups` | visão do grupo | cabeçalho, abas | inferido: preenchido |
| S21 | HarmonyGenerator | HarmonyGenerator.jsx → `/harmony` | gerar harmonia | tom, resultado | inferido: vazio, resultado |
| S22 | Help | Help.jsx → `/help` | ajuda | texto, links | inferido: preenchido |
| S23 | Home | Home.jsx → `/` e `/home` | painel inicial | atalhos, status sync | inferido: vazio, preenchido, erro de sync |
| S24 | JoinGroup | JoinGroup.jsx → `/groups` | entrar em grupo | código, confirmar | inferido: vazio, erro |
| S25 | LiveSetlist | LiveSetlist.jsx → `/live` | setlist ao vivo | ordem, seções, transpose | inferido: vazio, ativo, fim |
| S26 | MusicPractice | MusicPractice.jsx → sem rota local | prática de música | timer, loop | inferido: vazio, ativo |
| S27 | MusicTranscriber | MusicTranscriber.jsx → `/transcriber` | transcrever áudio | upload, resultado | inferido: vazio, carregando, erro |
| S28 | MyLists | MyLists.jsx → `/repertoires` | listas do usuário | cartões, criar | inferido: vazio, preenchido |
| S29 | MySongs | MySongs.jsx → `/mysongs` | acervo pessoal | lista, busca, filtros | inferido: vazio, preenchido |
| S30 | NewGroup | NewGroup.jsx → `/groups` | criar grupo | formulário | inferido: vazio, criado |
| S31 | NewList | NewList.jsx → `/newlist` | criar repertório | formulário | inferido: vazio, criado |
| S32 | NewPoll | NewPoll.jsx → sem rota local | criar enquete | formulário | inferido: vazio |
| S33 | NewPracticeRoutine | NewPracticeRoutine.jsx → sem rota local | criar rotina | formulário, passos | inferido: vazio |
| S34 | NewSong | NewSong.jsx → `/newsong` | cadastrar cifra | formulário, editor | inferido: vazio, salvo, erro |
| S35 | OAuthConsent | OAuthConsent.jsx → `/login` | consentimento OAuth | escopo, botões | inferido: pendente, autorizado |
| S36 | OfflineRepertoire | OfflineRepertoire.jsx → `/offline` | repertório offline | lista, status | inferido: vazio, preenchido |
| S37 | Plans | Plans.jsx → sem cobrança local | planos do produto | preços, seleção | inferido: preenchido |
| S38 | Polls | Polls.jsx → `/polls` | enquetes | lista, voto | inferido: vazio, preenchido |
| S39 | PracticeMode | PracticeMode.jsx → sem rota local | modo prática | acordes, loop | inferido: vazio, ativo |
| S40 | Preferences | Preferences.jsx → `/account` | preferências | toggles, opacidade | inferido: preenchido |
| S41 | PresentationMode | PresentationMode.jsx → `/song` | apresentação da cifra | fullscreen, fonte | inferido: parado, apresentando |
| S42 | Profile | Profile.jsx → `/account` | perfil | avatar, campos | inferido: preenchido |
| S43 | RepertoireGallery | RepertoireGallery.jsx → `/gallery` | galeria de repertórios | cartões | inferido: vazio, preenchido |
| S44 | RepertoireHistory | RepertoireHistory.jsx → `/repertoire` | histórico | linha do tempo | inferido: vazio, preenchido |
| S45 | RepertoireVideoCarousel | RepertoireVideoCarousel.jsx → `/repertoire` | vídeos do repertório | carrossel, player | inferido: vazio, preenchido |
| S46 | Search | Search.jsx → `/home` e `/mysongs` | busca global | input, resultados | inferido: vazio, results, sem resultado |
| S47 | Security | Security.jsx → sem equivalente | segurança da conta | senha, sessões | inferido: preenchido |
| S48 | Settings | Settings.jsx → `/account` | configurações | formulário, toggles | inferido: preenchido |
| S49 | SharedRepertoireView | SharedRepertoireView.jsx → `/shared` | repertório compartilhado | somente leitura, link | inferido: carregando, preenchido, erro |
| S50 | SongEditor | SongEditor.jsx → `/song` | editor de cifra | seções, acordes | inferido: vazio, preenchido |
| S51 | SongList | SongList.jsx → `/mysongs` | lista de músicas | tabela, filtros | inferido: vazio, preenchido |
| S52 | SongViewer | SongViewer.jsx → `/song` | visualizar cifra | acordes, transpose, seções | inferido: carregando, preenchido, erro |
| S53 | Subscription | Subscription.jsx → sem cobrança local | assinatura | plano, status | inferido: preenchido |
| S54 | TransposeTool | TransposeTool.jsx → `/transpose` | transpor cifra solta | entrada, tom, saída | inferido: vazio, resultados |
| S55 | ViewRepertoire | ViewRepertoire.jsx → `/repertoire` | ver repertório | músicas, ordem | inferido: vazio, preenchido |
| S56 | VirtualRehearsal | VirtualRehearsal.jsx → `/rehearsal` | ensaio virtual | sala, participantes | inferido: vazio, ativo |
| S57 | WebImporter | WebImporter.jsx → `/importer` | importar da web | URL, preview | inferido: vazio, erro |

## Flows

```
F01 Cadastrar e cantar uma cifra
    S34 -> S29 -> S52 -> S41
    happy path clicks: 6
    edge: sem rede; acento no título; tom com bemol; cifra vazia

F02 Transpor para o tom do cantor
    S52 -> S54 -> S52 -> S25
    happy path clicks: 4
    edge: acorde com baixo; enarmônico; seção repetida

F03 Montar e usar um repertório
    S31 -> S29 -> S55 -> S25
    happy path clicks: 7
    edge: repertório vazio; música duplicada; ordem alterada

F04 Trabalhar offline e sincronizar
    S23 -> S09 -> S13 -> S23
    happy path clicks: 5
    edge: conflito no mestre; retry; Drive sem client id; tabela extra

F05 Compartilhar repertório
    S55 -> S49 -> S25
    happy path clicks: 4
    edge: link inválido; sem rede; somente leitura

F06 Ensaiar com grupo
    S16 -> S14 -> S17 -> S56
    happy path clicks: 8
    edge: sem grupo; membro sem permissão; horário conflitante

F07 Importar o backup de 233 música
    S23 -> S57 -> S29
    happy path clicks: 4
    edge: JSON inválido; acentos; campos extras; duplicatas
```

## Components

| component | variants | states | used on |
| --- | --- | --- | --- |
| Button | primary, secondary, ghost, danger | default, hover, focus, disabled, loading | all |
| SongList | grid, table | empty, loading, filled, error | S28 S29 S51 |
| ChordRenderer | inline, aligned | filled, transposed | S13 S41 S50 S52 |
| SectionNav | horizontal, compact | default, active | S25 S52 |
| SongEditor | new, edit | empty, dirty, saved, error | S13 S34 S50 |
| SyncBadge | ok, pending, error | offline, syncing, conflict | S01 S23 S36 |
| RepertoireCard | own, shared | empty, filled | S28 S43 S49 S55 |
| SearchBox | global, local | empty, results, no results | S23 S29 S46 |
| Modal | confirm, form, error | open, submitting, closed | all |

## Inferred data model

```
Song  id, title, artist, key, genre, type, bpm?, meter, capo?, level?,
      duration?, youtube?, content, sync[], createdAt, updatedAt
      evidence: backup 2026-11-05, S34, S13, S52, entidade Song.jsonc
      confidence: high

SongLocal  id, title, artist, key, genre, type normal|medley,
           status draft|ready|archived, bpm?, timeSignature, youtubeUrl?,
           content, playCount, lastUsedAt?, createdAt ISO, updatedAt ISO, deletedAt?
           evidence: src/lib/types.ts, repository.ts
           confidence: high

Repertoire  id, name, songIds, owner, shared, createdAt, updatedAt
            evidence: S31, S55, S49, entidade Repertoire.jsonc
            confidence: high (detalhes de compartilhamento medium)

DB  songs, repertoires, groups, notes, comments, zoomLocked, user, pending, sync, extraTables
    evidence: src/lib/types.ts, sync/master.ts
    confidence: high

Group  id, name, members, events, agenda, scale
       evidence: S16, S14, S17, entidade Group.jsonc
       confidence: medium

PracticeRoutine  id, name, steps, targetSongId
                 evidence: S33, S39, entidade PracticeRoutine.jsonc
                 confidence: medium

Poll  id, question, options, votes, closesAt
      evidence: S32, S38, entidade Poll.jsonc
      confidence: medium
```

Relationships: Song 1-n SongVersion; Song 1-n SongComment; Repertoire n-m Song; Group 1-n GroupEvent; Group 1-n Scale; User 1-n Repertoire; DB 1-n extraTables.

## Feature matrix

See `features.csv`. Must: 20, should: 13, could: 6, skip: 9.

## Out of scope (cannot or should not be cloned)

- Conta e backend do Base44; nenhuma escrita foi feita lá e nenhum endpoint privado será reproduzido.
- Dados de outros usuários e a rede social do Base44.
- As 233/236 músicas no banco do Base44: são dados que o app possui; a fonte legítima é o backup do próprio usuário.
- Pagamentos reais, planos e e-mails transacionais do produto original.
- Conteúdo licenciado de terceiros (hinos e cifras) não deve ser redistribuído.
- Backup antigo `J:\mrq-cifras-backup-2026-02-19.json`: acesso negado, não é fonte utilizável.
- Publicação web sem autorização explícita.

## Size

Screens 57, flows 7, entities 7. Hard parts: sync com mestre único e conflitos, SQLite em três plataformas, transposição fiel com acordes e seções. Size: L (o núcleo já existe no app local; faltam decisões de importação de dados e464 telas accessory).

## Resumo em 5 linhas

Core loop: cifra offline → transpor → cantar/apresentar → repertório/live → sincronizar.
57 telas mapeadas, 7 fluxos, 6 componentes repetidos e 7 entidades inferidas.
As 3 partes mais difíceis: sync mestre com retry, SQLite multiplataforma, transposição/cifras.
Fora de escopo: backend do Base44, rede de usuários, pagamentos, conteúdo licenciado, publicação sem go.
Próximo passo: `/replica-architect`, se você quiser formalizar o que já existe antes de importar as músicas.
