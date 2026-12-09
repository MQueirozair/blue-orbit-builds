import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Music2, Album, Video, Users, Calendar, Settings,
  ChevronRight, Search, ListMusic, Guitar, BookOpen, Mic2, Image, Cloud,
  Download, MessageSquare, Share2, PlusCircle, ListPlus, Sparkles,
  Radio, ArrowRight, Lightbulb, Compass, Headphones, Church, ShieldCheck,
} from 'lucide-react'
import { PageTitle, SearchBox } from '../components/ui'

const IMG = (name: string) => `${import.meta.env.BASE_URL}help/${name}.jpg`

type Tool = {
  id: string
  icon: typeof Music2
  title: string
  photo: string
  photoCaption: string
  explanation: string
  howTo: string[]
  leadsTo: string
  linkLabel: string
  tip: string
}

const TOOLS: Tool[] = [
  {
    id: 'home',
    icon: Compass,
    title: 'Início (a tela principal)',
    photo: 'home',
    photoCaption: 'A tela Início, com o atalho de acesso rápido e as ferramentas.',
    explanation:
      'É a primeira tela depois de entrar. Aqui ficam os atalhos para tudo: suas músicas, repertórios, grupos, agenda e as ferramentas de estudo. O bloco "Acesso rápido" mostra as cifras que você abriu por último — é só deslizar para o lado e tocar em uma para voltar a ela.',
    howTo: [
      '1. Entre no app. A tela Início abre sozinha.',
      '2. Deslize o bloco "Acesso rápido" para o lado para ver mais cifras.',
      '3. Toque em um cartão para abrir a cifra ou a ferramenta.',
      '4. No celular, use a barra de baixo para trocar de área rápido.',
      '5. Se a tela parecer antiga depois de uma atualização, recarregue com Ctrl+F5 ou feche e abra o app.',
    ],
    leadsTo: '/home',
    linkLabel: 'Ir para o Início',
    tip: 'Não sabe por onde começar? Abra uma cifra em "Acesso rápido" e toque em Tocar.',
  },
  {
    id: 'musicas',
    icon: Music2,
    title: 'Minhas músicas',
    photo: 'musicas',
    photoCaption: 'Lista de cifras salvas, com busca, filtros e o botão de nova música.',
    explanation:
      'É a sua estante de cifras. Tudo o que você cria, importa ou encontra fica guardado aqui, no seu aparelho. Dá para buscar pelo título ou artista, filtrar por gênero e abrir qualquer cifra com um toque.',
    howTo: [
      '1. Toque em "Músicas" na barra de baixo (ou em "Minhas músicas" no menu).',
      '2. Digite parte do título ou do artista na caixa de busca.',
      '3. Use os filtros para ver só um gênero, tom ou status.',
      '4. Toque na cifra para abrir. O botão de três pontinhos abre as opções (editar, compartilhar, excluir).',
      '5. Para criar do zero, toque em "Nova música".',
    ],
    leadsTo: '/mysongs',
    linkLabel: 'Abrir Minhas músicas',
    tip: 'Dê nomes fáceis de lembrar. "Caminho de Luz" é mais fácil de achar do que "cifra nova 3".',
  },
  {
    id: 'newsong',
    icon: PlusCircle,
    title: 'Nova música (cadastrar cifra)',
    photo: 'novamusica',
    photoCaption: 'Formulário de nova música: título, artista, tom e a cifra completa.',
    explanation:
      'Serve para cadastrar uma cifra que você tem no papel, no Word ou na cabeça. Você preenche o título, o artista, o tom e cola a letra com os acordes. O app entende os acordes entre colchetes e colore tudo sozinho.',
    howTo: [
      '1. Em "Minhas músicas", toque em "Nova música".',
      '2. Preencha título, artista, tom, gênero e BPM (pode deixar em branco o que não souber).',
      '3. Cole a cifra no campo grande. Use [colchetes] para os acordes, por exemplo: [G]Canta o dia.',
      '4. Marque as seções com [Intro], [Verso 1], [Refrão] para o modo apresentação organizar.',
      '5. Toque em "Salvar" e confira abrindo a cifra.',
    ],
    leadsTo: '/newsong',
    linkLabel: 'Cadastrar nova música',
    tip: 'Se os acordes ficarem desalinhados, escreva o acorde entre colchetes logo antes da sílaba onde ele entra.',
  },
  {
    id: 'cifra',
    icon: BookOpen,
    title: 'Tela da cifra (ler e tocar)',
    photo: 'cifra',
    photoCaption: 'Cifra aberta com acordes coloridos, rolagem automática e controles.',
    explanation:
      'A tela onde você lê a música. Os acordes aparecem em laranja, as marcações de seção em verde, os comentários em amarelo e as instruções em cinza. Dá para aumentar a fonte, rolar sozinho, mudar o tom e abrir o modo palco.',
    howTo: [
      '1. Abra qualquer música em "Minhas músicas".',
      '2. Use o botão de fonte para aumentar ou diminuir o texto.',
      '3. Toque em "Rolagem" para a cifra descer sozinha enquanto você toca.',
      '4. Use as setas de tom para subir ou descer meio tom.',
      '5. Toque em "Tocar" para abrir o modo apresentação em tela cheia.',
    ],
    leadsTo: '/mysongs',
    linkLabel: 'Escolher uma cifra',
    tip: 'Ajuste a fonte e a velocidade da rolagem antes de começar. Depois é só tocar.',
  },
  {
    id: 'transpor',
    icon: Music2,
    title: 'Transpor (mudar o tom)',
    photo: 'transpor',
    photoCaption: 'Ferramenta de transposição com o tom original e o novo tom.',
    explanation:
      'Muda o tom da música sem você ter que reescrever nada. Se a música está alta demais para a sua voz, desça meio tom; se está baixa, suba. O app recalcula todos os acordes na hora.',
    howTo: [
      '1. Abra a cifra ou a ferramenta "Transpor".',
      '2. Escolha o tom original (o app já preenche se estiver salvo).',
      '3. Toque nas setas + e − até chegar ao tom confortável.',
      '4. Confira se o novo tom aparece em destaque.',
      '5. Volte para a cifra: ela já abre no tom novo.',
    ],
    leadsTo: '/transpose',
    linkLabel: 'Abrir Transpor',
    tip: 'Comece a meio tom acima ou abaixo. Se forçar a voz, desça mais um pouco.',
  },
  {
    id: 'acordes',
    icon: Guitar,
    title: 'Dicionário de acordes',
    photo: 'acordes',
    photoCaption: 'Dicionário com o desenho do acorde no braço do violão.',
    explanation:
      'Mostra como se faz cada acorde no violão e no teclado. É aquele "como é mesmo o Fá com sétima?" resolvido na hora. Toque no acorde e veja onde colocar cada dedo.',
    howTo: [
      '1. Abra "Acordes" no menu ou no rodapé.',
      '2. Toque na nota (Dó, Ré, Mi...) e no tipo (maior, menor, sétima...).',
      '3. Veja o desenho do braço com os dedos numerados.',
      '4. Use as setas para ouvir ou comparar variações.',
      '5. Volte à cifra e aplique o acorde.',
    ],
    leadsTo: '/chords',
    linkLabel: 'Abrir Dicionário de acordes',
    tip: 'Aprenda primeiro os acordes maiores e menores. Depois os com sétima.',
  },
  {
    id: 'repertoires',
    icon: ListMusic,
    title: 'Repertórios (listas de músicas)',
    photo: 'repertorios',
    photoCaption: 'Meus repertórios com a quantidade de músicas de cada lista.',
    explanation:
      'Um repertório é uma lista ordenada de músicas para um culto, ensaio ou evento. Em vez de procurar cifra por cifra, você abre a lista e ela já está na ordem certa.',
    howTo: [
      '1. Abra "Repertórios".',
      '2. Toque em "Novo repertório" e dê um nome (ex.: "Culto de domingo").',
      '3. Adicione músicas pela busca ou pelo botão de adicionar.',
      '4. Arraste para mudar a ordem.',
      '5. Toque em "Tocar" para abrir a lista no modo apresentação.',
    ],
    leadsTo: '/repertoires',
    linkLabel: 'Abrir Repertórios',
    tip: 'Crie um repertório por evento. Fica mais fácil reaproveitar no próximo culto.',
  },
  {
    id: 'newlist',
    icon: ListPlus,
    title: 'Novo repertório',
    photo: 'novorepertorio',
    photoCaption: 'Formulário para criar uma lista e escolher as músicas.',
    explanation:
      'A tela de criação de repertório. Você escolhe nome, descrição, data e quais músicas entram. Pode deixar sem data se ainda não souber.',
    howTo: [
      '1. Em "Repertórios", toque em "Novo repertório".',
      '2. Digite um nome claro.',
      '3. Escolha a data e o grupo, se quiser.',
      '4. Marque as músicas que vão entrar.',
      '5. Toque em "Salvar".',
    ],
    leadsTo: '/newlist',
    linkLabel: 'Criar repertório',
    tip: 'Mantenha de 8 a 12 músicas por repertório para não cansar a equipe.',
  },
  {
    id: 'apresentacao',
    icon: Video,
    title: 'Apresentação ao vivo (modo palco)',
    photo: 'apresentacao',
    photoCaption: 'Modo palco: cifra grande, controles discretos e painel de partes.',
    explanation:
      'É o modo para cantar em público. A cifra fica enorme, com fundo escuro e controles pequenos, para ninguém ver menus na projeção. Funciona no celular, no tablet e no computador ligado na TV.',
    howTo: [
      '1. Abra a cifra ou o repertório e toque em "Tocar".',
      '2. Escolha o repertório e a primeira música.',
      '3. Use as setas para passar e voltar músicas.',
      '4. Toque no ícone de lista para pular para uma parte (Intro, Refrão...).',
      '5. Pressione Esc ou o X para sair do modo palco.',
    ],
    leadsTo: '/live',
    linkLabel: 'Abrir Apresentação ao vivo',
    tip: 'Teste antes no telão. Fonte muito grande corta a cifra; ajuste com os botões de fonte.',
  },
  {
    id: 'harmony',
    icon: Album,
    title: 'Gerador de harmonia',
    photo: 'harmonia',
    photoCaption: 'Sugestões de acordes que combinam com o tom escolhido.',
    explanation:
      'Quando você não sabe qual acorde vem depois, esta ferramenta sugere combinações que soam bem. É como um músico experiente do seu lado dizendo "experimenta um Lá menor aqui".',
    howTo: [
      '1. Abra "Harmonia".',
      '2. Escolha o tom e o modo (maior ou menor).',
      '3. Veja as sugestões de acordes.',
      '4. Toque em uma sugestão para ouvir ou copiar.',
      '5. Leve a ideia para a sua cifra.',
    ],
    leadsTo: '/harmony',
    linkLabel: 'Abrir Gerador de harmonia',
    tip: 'Os acordes com a mesma cor combinam entre si. Comece pelos graus I, IV e V.',
  },
  {
    id: 'busca',
    icon: Search,
    title: 'Buscador de músicas',
    photo: 'busca',
    photoCaption: 'Busca por título, artista ou trecho da letra.',
    explanation:
      'Procura cifras no seu acervo por título, artista ou pedaço da letra. Também sugere músicas parecidas quando você digita o nome de um artista ou gênero.',
    howTo: [
      '1. Toque na lupa no topo da tela.',
      '2. Digite o que lembrar: título, artista ou um trecho.',
      '3. Toque em um resultado para abrir.',
      '4. Use o botão de filtro para refinar por gênero ou tom.',
      '5. Toque no coração para salvar nas favoritas.',
    ],
    leadsTo: '/ai-songs',
    linkLabel: 'Abrir Buscador',
    tip: 'Se não achar, tente só uma palavra. "Luz" acha mais do que o título inteiro.',
  },
  {
    id: 'grupos',
    icon: Users,
    title: 'Grupos (equipes e membros)',
    photo: 'grupos',
    photoCaption: 'Seus grupos com membros, funções e convites.',
    explanation:
      'Serve para equipes: ministério de louvor, coral, banda, grupo de jovens. Dentro de cada grupo ficam os membros, os convites, os repertórios e a agenda da equipe.',
    howTo: [
      '1. Abra "Grupos".',
      '2. Toque em "Novo grupo" e dê um nome.',
      '3. Convide as pessoas por e-mail ou link.',
      '4. Defina quem é líder, músico ou membro.',
      '5. Use as abas do grupo para ver repertórios e agenda.',
    ],
    leadsTo: '/groups',
    linkLabel: 'Abrir Grupos',
    tip: 'Comece com um grupo só. Depois de organizar a equipe, crie os outros.',
  },
  {
    id: 'agenda',
    icon: Calendar,
    title: 'Agenda de encontros',
    photo: 'agenda',
    photoCaption: 'Agenda com os próximos encontros e as músicas de cada um.',
    explanation:
      'Mostra os ensaios, cultos e eventos da equipe em um calendário. Cada encontro tem data, hora, local e a lista de músicas que serão tocadas.',
    howTo: [
      '1. Abra "Agenda".',
      '2. Toque em um dia para ver o que está marcado.',
      '3. Toque em "Novo encontro" para criar.',
      '4. Escolha data, hora, local e o repertório.',
      '5. Salve. O encontro aparece para todos os membros do grupo.',
    ],
    leadsTo: '/agenda',
    linkLabel: 'Abrir Agenda',
    tip: 'Marque o ensaio com antecedência e anexe o repertório. Todo mundo chega sabendo o que estudar.',
  },
  {
    id: 'events',
    icon: Church,
    title: 'Eventos da igreja',
    photo: 'eventos',
    photoCaption: 'Lista de eventos e cultos com data, local e responsáveis.',
    explanation:
      'Um calendário maior, com os eventos da igreja que não são só da sua equipe: cultos especiais, congressos, encontros e programações. Ajuda a enxergar o mês inteiro.',
    howTo: [
      '1. Abra "Eventos" no menu.',
      '2. Navegue pelo mês com as setas.',
      '3. Toque em um evento para ver detalhes.',
      '4. Se for líder, toque em "Novo evento" para cadastrar.',
      '5. Vincule o repertório e os responsáveis.',
    ],
    leadsTo: '/events',
    linkLabel: 'Abrir Eventos',
    tip: 'Use os eventos para planejar o mês e os repertórios para o que será tocado em cada um.',
  },
  {
    id: 'escala',
    icon: Calendar,
    title: 'Escala de grupos',
    photo: 'escala',
    photoCaption: 'Escala de quem toca em cada data e função.',
    explanation:
      'Organiza quem toca em cada dia: vocal, violão, teclado, bateria, som. Evita aquele "quem leva o violão domingo?" de última hora.',
    howTo: [
      '1. Abra "Escala" no menu de grupos.',
      '2. Escolha o grupo e o período.',
      '3. Toque em uma data e escolha a pessoa para cada função.',
      '4. Confirme. A pessoa vê a escala na conta dela.',
      '5. Use o botão de compartilhar para mandar no grupo.',
    ],
    leadsTo: '/scale',
    linkLabel: 'Abrir Escala',
    tip: 'Monte a escala do mês inteiro de uma vez. Depois é só ajustar imprevistos.',
  },
  {
    id: 'ensaio',
    icon: Headphones,
    title: 'Ensaio virtual',
    photo: 'ensaio',
    photoCaption: 'Sala de ensaio com metrônomo, afinação e playback.',
    explanation:
      'Uma sala de ensaio dentro do app: metrônomo, afinador, playbacks e loops para estudar em casa. Ótimo para treinar uma parte difícil sem a banda inteira.',
    howTo: [
      '1. Abra "Ensaio virtual".',
      '2. Escolha o metrônomo e ajuste o BPM da música.',
      '3. Use o afinador para conferir o instrumento.',
      '4. Ligue o playback ou o loop da parte difícil.',
      '5. Pratique devagar e vá aumentando a velocidade.',
    ],
    leadsTo: '/rehearsal',
    linkLabel: 'Abrir Ensaio virtual',
    tip: 'Estude a parte difícil a 70% da velocidade. Só aumente quando errar menos de uma vez em cada dez.',
  },
  {
    id: 'importar',
    icon: Cloud,
    title: 'Importar cifras',
    photo: 'importar',
    photoCaption: 'Importação de arquivos de cifra e backup.',
    explanation:
      'Traz cifras de fora para o app: arquivos de texto, backups antigos e links. Também serve para restaurar tudo se você trocar de celular.',
    howTo: [
      '1. Abra "Importar".',
      '2. Escolha a origem: arquivo, texto colado ou backup.',
      '3. Selecione o arquivo no celular.',
      '4. Confira a prévia e os acordes reconhecidos.',
      '5. Toque em "Importar" para salvar.',
    ],
    leadsTo: '/importer',
    linkLabel: 'Abrir Importar',
    tip: 'Faça um backup antes de importar um arquivo grande. Assim você pode voltar atrás.',
  },
  {
    id: 'transcricao',
    icon: Mic2,
    title: 'Transcrição de áudio',
    photo: 'transcricao',
    photoCaption: 'Transcrição de um áudio em texto e acordes.',
    explanation:
      'Transforma um áudio ou vídeo em texto para você montar a cifra. Útil quando a música só existe gravada e você quer registrar a letra.',
    howTo: [
      '1. Abra "Transcrição".',
      '2. Envie o áudio ou cole o link.',
      '3. Aguarde o processamento.',
      '4. Revise o texto reconhecido e corrija as palavras.',
      '5. Adicione os acordes e salve como música.',
    ],
    leadsTo: '/transcriber',
    linkLabel: 'Abrir Transcrição',
    tip: 'Áudio sem ruído funciona melhor. Grave perto da fonte e sem conversa de fundo.',
  },
  {
    id: 'biblia',
    icon: BookOpen,
    title: 'Bíblia',
    photo: 'biblia',
    photoCaption: 'Leitura bíblica com busca por livro, capítulo e versículo.',
    explanation:
      'A Bíblia dentro do app, para consultar o texto antes de montar o repertório ou durante o estudo. Tem busca por livro, capítulo e versículo.',
    howTo: [
      '1. Abra "Bíblia".',
      '2. Escolha o livro, o capítulo e o versículo.',
      '3. Use a busca para encontrar uma passagem.',
      '4. Toque no versículo para copiar ou compartilhar.',
      '5. Volte ao repertório e relacione a passagem à música.',
    ],
    leadsTo: '/bible',
    linkLabel: 'Abrir Bíblia',
    tip: 'Anote a referência no repertório. Ajuda o dirigente a montar a sequência do culto.',
  },
  {
    id: 'enquetes',
    icon: MessageSquare,
    title: 'Enquetes',
    photo: 'enquetes',
    photoCaption: 'Enquetes para a equipe votar em músicas e horários.',
    explanation:
      'Perguntas rápidas para a equipe decidir junto: qual música abrir o culto, qual horário do ensaio, qual repertório. Todos votam e o resultado aparece na hora.',
    howTo: [
      '1. Abra "Enquetes".',
      '2. Toque em "Nova enquete".',
      '3. Escreva a pergunta e as opções.',
      '4. Defina o prazo e o grupo.',
      '5. Acompanhe os votos e feche quando decidir.',
    ],
    leadsTo: '/polls',
    linkLabel: 'Abrir Enquetes',
    tip: 'Deixe no máximo 4 opções. Muita opção espalha os votos e não decide nada.',
  },
  {
    id: 'galeria',
    icon: Image,
    title: 'Galeria',
    photo: 'galeria',
    photoCaption: 'Fotos e materiais dos ensaios e eventos.',
    explanation:
      'Guarda fotos dos encontros, cartazes e materiais da equipe. Serve como memória dos eventos e para compartilhar com quem não foi.',
    howTo: [
      '1. Abra "Galeria".',
      '2. Toque em "Enviar foto".',
      '3. Escolha a imagem no celular.',
      '4. Adicione uma legenda e o evento.',
      '5. Toque na foto para ampliar ou compartilhar.',
    ],
    leadsTo: '/gallery',
    linkLabel: 'Abrir Galeria',
    tip: 'Envie fotos leves. Fotos gigantes demoram para carregar no celular dos outros.',
  },
  {
    id: 'offline',
    icon: Cloud,
    title: 'Offline e backup',
    photo: 'offline',
    photoCaption: 'Backup, restauração e uso sem internet.',
    explanation:
      'Suas cifras ficam no aparelho e funcionam sem internet. Aqui você exporta um backup e restaura quando trocar de celular ou precisar recuperar algo.',
    howTo: [
      '1. Abra "Offline".',
      '2. Toque em "Exportar backup" para salvar o arquivo.',
      '3. Guarde o arquivo na nuvem ou mande para você mesmo.',
      '4. Para restaurar, toque em "Importar backup" e escolha o arquivo.',
      '5. Confira se as músicas voltaram antes de apagar o backup.',
    ],
    leadsTo: '/offline',
    linkLabel: 'Abrir Offline e backup',
    tip: 'Faça backup toda semana. É o seguro mais barato para não perder seu repertório.',
  },
  {
    id: 'configuracoes',
    icon: Settings,
    title: 'Configurações',
    photo: 'configuracoes',
    photoCaption: 'Ajustes de aparência, cifra, notificações e conta.',
    explanation:
      'Onde você deixa o app do seu jeito: tema, tamanho da fonte, cores dos acordes, rolagem, notificações e sincronização. As mudanças valem para todas as cifras.',
    howTo: [
      '1. Abra "Configurações".',
      '2. Escolha a aparência (tema claro ou escuro).',
      '3. Ajuste a fonte e a rolagem padrão.',
      '4. Ligue ou desligue as notificações.',
      '5. Toque em "Salvar" se aparecer o botão.',
    ],
    leadsTo: '/settings',
    linkLabel: 'Abrir Configurações',
    tip: 'O tema escuro e a fonte média funcionam bem na maioria dos celulares e telões.',
  },
  {
    id: 'conta',
    icon: ShieldCheck,
    title: 'Minha conta',
    photo: 'conta',
    photoCaption: 'Dados do perfil, foto, grupo e segurança.',
    explanation:
      'Seus dados no app: nome, foto, e-mail, telefone e senha. Também mostra os grupos de que você participa e as permissões.',
    howTo: [
      '1. Abra "Minha conta".',
      '2. Toque em "Editar" para mudar nome, foto ou telefone.',
      '3. Salve as alterações.',
      '4. Use "Sair" para desconectar do aparelho.',
      '5. Se esquecer a senha, use "Esqueci minha senha" na tela de entrada.',
    ],
    leadsTo: '/account',
    linkLabel: 'Abrir Minha conta',
    tip: 'Mantenha o e-mail atualizado. É por ele que você recupera a conta.',
  },
  {
    id: 'chat',
    icon: MessageSquare,
    title: 'Chat da equipe',
    photo: 'chat',
    photoCaption: 'Conversa da equipe organizada por grupos.',
    explanation:
      'Um chat simples para combinar ensaio, tirar dúvida e avisar imprevisto sem sair do app. As conversas ficam separadas por grupo.',
    howTo: [
      '1. Abra "Chat".',
      '2. Escolha a conversa do grupo.',
      '3. Digite a mensagem e envie.',
      '4. Use o botão de anexo para mandar uma cifra ou foto.',
      '5. Toque na mensagem para responder ou apagar.',
    ],
    leadsTo: '/chat',
    linkLabel: 'Abrir Chat',
    tip: 'Combine o repertório no chat e salve a decisão na enquete. Fica registrado.',
  },
  {
    id: 'baixar',
    icon: Download,
    title: 'Baixar o app (Android e Windows)',
    photo: 'baixar',
    photoCaption: 'Página de download com Android, Windows e instruções.',
    explanation:
      'Instala o MRQ Cifras no celular Android ou no computador Windows. O app instalado funciona offline e abre mais rápido que o site.',
    howTo: [
      '1. Abra "Baixar aplicativo".',
      '2. No celular, toque em "Baixar para Android" e instale o APK.',
      '3. Se o Android pedir permissão, autorize a instalação de apps desconhecidos.',
      '4. No computador, baixe o instalador do Windows e execute.',
      '5. Abra o app e entre com a mesma conta.',
    ],
    leadsTo: '/download',
    linkLabel: 'Abrir página de download',
    tip: 'Baixe sempre por esta página oficial. Assim você recebe a versão nova.',
  },
]

const FAQ: [string, string][] = [
  ['Preciso de internet para usar o app?', 'Não. As cifras ficam salvas no aparelho. A internet só é necessária para entrar na conta, sincronizar e baixar atualizações.'],
  ['Perdi minhas músicas. O que faço?', 'Abra "Offline" e restaure o backup mais recente. Se não tiver backup, verifique se entrou com a mesma conta de antes.'],
  ['Consigo usar no celular e no computador?', 'Sim. Entre com a mesma conta e ative a sincronização para as cifras aparecerem nos dois.'],
  ['Como mudo o tom de uma música?', 'Abra a cifra e use as setas de tom, ou abra a ferramenta "Transpor". O app recalcula todos os acordes.'],
  ['O que significam as cores dos acordes?', 'Laranja são os acordes, verde são as seções ([Refrão], [Intro]), amarelo são comentários e cinza itálico são instruções.'],
  ['Como coloco a cifra no telão?', 'Abra o repertório e toque em "Tocar". O modo apresentação mostra a cifra grande, com controles discretos.'],
]

export default function Help() {
  const [q, setQ] = useState('')

  const tools = useMemo(() => {
    const term = q.trim().toLowerCase()
    if (!term) return TOOLS
    return TOOLS.filter((t) =>
      `${t.title} ${t.explanation} ${t.howTo.join(' ')} ${t.tip}`.toLowerCase().includes(term),
    )
  }, [q])

  return (
    <div className="min-w-0">
      <PageTitle
        title="Ajuda e guia do app"
        subtitle="Explicado do zero, para quem nunca usou um aplicativo de cifras. Toque em qualquer ferramenta para abrir a tela dela."
      />

      <div className="mb-6 rounded-xl border border-accent/25 bg-gradient-to-r from-accent/10 via-accent/5 to-transparent p-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent/15 text-accent">
            <Sparkles size={18} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold text-text">Comece por aqui (4 passos)</p>
            <ol className="mt-1 list-decimal space-y-1 pl-4 text-sm text-muted">
              <li>Abra <Link className="link" to="/mysongs">Minhas músicas</Link> e escolha uma cifra.</li>
              <li>Use as setas de tom até ficar confortável para a sua voz.</li>
              <li>Monte um <Link className="link" to="/repertoires">repertório</Link> com as músicas do próximo encontro.</li>
              <li>Na hora, toque em <Link className="link" to="/live">Tocar</Link> para abrir o modo apresentação.</li>
            </ol>
          </div>
        </div>
      </div>

      <div className="mb-5 max-w-xl">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar ferramenta (ex.: transpor, repertório, grupo)" />
        <p className="mt-1 text-xs text-muted">
          {tools.length} de {TOOLS.length} ferramentas. {q.trim() ? 'Mostrando só o que combina com a busca.' : 'Role a página para ver todas.'}
        </p>
      </div>

      {tools.length === 0 && (
        <div className="card px-5 py-10 text-center">
          <p className="text-sm text-muted">Nada encontrado para “{q}”. Tente outra palavra, como “cifra”, “agenda” ou “backup”.</p>
        </div>
      )}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {tools.map((tool) => {
          const Icon = tool.icon
          return (
            <article key={tool.id} className="card flex min-w-0 flex-col overflow-hidden">
              <Link to={tool.leadsTo} className="block border-b border-border bg-surface-2/40" aria-label={`Abrir ${tool.title}`}>
                <img
                  src={IMG(tool.photo)}
                  alt={tool.photoCaption}
                  loading="lazy"
                  decoding="async"
                  className="h-40 w-full object-cover object-top"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none' }}
                />
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <div className="mb-2 flex items-center gap-2">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                    <Icon size={17} />
                  </div>
                  <h2 className="min-w-0 text-sm font-semibold leading-tight">{tool.title}</h2>
                </div>

                <p className="text-xs leading-relaxed text-muted">{tool.explanation}</p>

                <details className="group mt-3 rounded-lg border border-border bg-surface-2/40 px-3 py-2">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-xs font-semibold text-accent">
                    Como usar, passo a passo
                    <ChevronRight size={14} className="shrink-0 transition-transform group-open:rotate-90" />
                  </summary>
                  <ol className="mt-2 space-y-1 text-xs text-muted">
                    {tool.howTo.map((step) => <li key={step}>{step}</li>)}
                  </ol>
                </details>

                <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-amber-500/10 px-2.5 py-2 text-[11px] leading-relaxed text-amber-200">
                  <Lightbulb size={13} className="mt-0.5 shrink-0" />
                  <span>{tool.tip}</span>
                </p>

                <Link to={tool.leadsTo}
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-accent hover:underline">
                  {tool.linkLabel} <ArrowRight size={13} />
                </Link>
              </div>
            </article>
          )
        })}
      </section>

      <section className="mt-8">
        <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
          <Radio size={18} className="text-accent" /> Perguntas frequentes
        </h2>
        <div className="space-y-2">
          {FAQ.map(([pergunta, resposta]) => (
            <details key={pergunta} className="card px-4 py-3">
              <summary className="cursor-pointer list-none text-sm font-semibold">{pergunta}</summary>
              <p className="mt-2 text-sm text-muted">{resposta}</p>
            </details>
          ))}
        </div>
      </section>

      <section className="mt-8 rounded-xl border border-border bg-surface p-4">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Share2 size={17} className="text-accent" /> Ainda com dúvida?
        </h2>
        <p className="mt-1 text-sm text-muted">
          Fale com a equipe pelo <Link className="link" to="/chat">chat</Link>, abra uma{' '}
          <Link className="link" to="/polls">enquete</Link> ou volte para o{' '}
          <Link className="link" to="/home">Início</Link>. Você também pode{' '}
          <Link className="link" to="/download">baixar o app</Link> para usar offline.
        </p>
      </section>
    </div>
  )
}
