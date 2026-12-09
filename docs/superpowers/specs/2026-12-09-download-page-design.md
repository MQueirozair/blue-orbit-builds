# Design: página moderna de instalação

## Intenção

Tornar a página de downloads do MRQ Cifras mais clara e profissional para usuários comuns, priorizando a instalação no dispositivo atual.

## Escopo

- Destacar o dispositivo detectado e seu botão de download.
- Organizar os demais sistemas em cartões compactos.
- Preservar os links existentes de Windows e Android.
- Manter macOS e iPhone com instruções quando não houver instalador publicado.
- Remover comandos técnicos de compilação da interface pública.
- Preservar a paleta escura e o acento `#00FF7F`.

## Fora do escopo

- Gerar ou assinar instaladores Apple.
- Alterar o fluxo de autenticação ou sincronização.
- Mudar a estrutura dos downloads no Drive.

## Abordagens consideradas

1. Polimento leve da estrutura atual: menor risco, mas pouca melhoria na orientação do usuário.
2. Destaque moderno com download recomendado: melhor equilíbrio entre clareza, visual e reaproveitamento do código existente. **Escolhida.**
3. Página estilo loja: mais completa, mas adiciona informação e complexidade desnecessárias.

## Resultado esperado

O usuário deve entender imediatamente qual versão instalar, clicar no botão principal e encontrar os outros sistemas sem precisar ler comandos de desenvolvimento.
