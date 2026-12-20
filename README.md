# Hospedagem IIBERTOX

Hospedagem oficial dos jogos e do site do Gilberto (IIBERTOX), publicada com GitHub Pages.

Marca: `hospedagem-iibertox-v2 jogos-dentro · 20/12`

## Como funciona

- **Site e jogos de navegador (HTML/CSS/JS)** ficam neste repositório e são servidos pelo GitHub Pages. Fora do Render, sem estourar a banda de 5 GB que suspendeu tudo em 19/12/2026.
- **Download de APK/.exe** fica fora daqui (GitHub Releases ou link de download separado). Arquivo pesado não entra neste repositório.
- **Online/multiplayer** continua no servidor Node/WebSocket de cada jogo (Render). Esta hospedagem é a porta de entrada: portal + jogos estáticos.

## Adicionar um jogo novo

1. Criar a pasta `jogos/<nome-do-jogo>/` com o `index.html` do jogo e seus arquivos.
2. Adicionar o jogo em `jogos.json` com `status: "online"` e `link: "jogos/<nome-do-jogo>/"`.
3. Push na branch `main` — o Pages publica sozinho.

## Limites (GitHub Pages)

- Site publicado até 1 GB; banda flexível de 100 GB/mês.
- Só arquivos estáticos: sem servidor Node, sem banco, sem WebSocket aqui.
- Se um dia precisar de banda ilimitada, migrar este mesmo repositório para o Cloudflare Pages sem mudar os arquivos.
