# BPM automático + tap tempo (design)

Data: 2026-12-11
Status: aprovado pelo usuário ("crie ela quanto mais melhor sim fasa")

## Objetivo

Na tela **Nova música** e **Editar música**, preencher o campo BPM de três formas:

1. **Internet** — botão "Detectar BPM" consulta APIs grátis pelo título/artista.
2. **Tap tempo** — ícone `Tap`; cada clique marca uma batida e o BPM aparece após 3 cliques.
3. **Arquivo de áudio** — botão de ícone mantém a análise local já existente (`detectBpmFromFile`).

## APIs

- **Deezer** (`api.deezer.com`, sem chave): busca a faixa e lê `bpm` no endpoint `/track/{id}`.
  A API não libera CORS, por isso a chamada usa **JSONP** (`output=jsonp&callback=`), que funciona
  no site e no app instalado (webview). Cobertura parcial: músicas ao vivo/gospel às vezes vêm com `bpm: 0`.
- **GetSongBPM** (opcional): só é consultado se `VITE_GETSONGBPM_KEY` estiver definida. Cobre parte
  do que o Deezer não tem; exige cadastro grátis do usuário.
- Descartados: Spotify (exige secret no servidor), AcousticBrainz (descontinuado), MusicBrainz/iTunes (sem BPM),
  YouTube (bloqueia análise de áudio).

## Regras

- `normalizeBpm` arredonda e dobra/divide tempos para a faixa 60–200 BPM (meio-tempo); recusa 0, negativos e > 400.
- Se as APIs responderem mas não conhecerem o tempo, a tela avisa e abre o seletor de arquivo de áudio.
- Se nenhuma consulta completar (sem internet), mostra erro em português.
- Tap tempo: ignora clique duplo < 150 ms, reinicia após 3 s de pausa, usa mediana dos últimos 9 cliques e
  só aplica o BPM com 3+ cliques (`confident`).
- Nada é enviado à nuvem; o áudio continua no dispositivo.

## Arquivos

- `src/lib/bpm.ts` — `normalizeBpm`, `TapTempo`, `buildDeezerSearchUrl`, `parseDeezerSearch`,
  `parseDeezerBpm`, `buildGetSongBpmUrl`, `parseGetSongBpm`, `detectBpmOnline` (JSONP + GetSongBPM opcional).
- `src/screens/NewSong.tsx` — botões Tap, Detectar BPM (internet) e áudio; linha com a fonte do BPM.
- `tests/bpm.test.ts` — 21 testes (parsers, cadeia de provedores, tap tempo determinístico).
- `.env.example` — `VITE_GETSONGBPM_KEY` documentada como opcional.
