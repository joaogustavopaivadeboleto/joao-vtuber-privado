# Meu VTuber de Skin — privado

Um VTuber só seu, compatível com skins voxel no layout clássico 64×64
(também aceita a legada 64×32 e skins HD múltiplas de 64). Você envia o PNG
da skin, liga a webcam e o boneco acompanha sua cabeça, piscadas, boca e
braços em tempo real, direto no navegador — inclusive como fonte no OBS.

Código próprio, feito para uso pessoal. Não é produto oficial do Minecraft
e não tem afiliação com Mojang ou Microsoft; a skin padrão de teste é
desenhada por código, sem nenhum asset deles.

## Privacidade (o ponto principal)

- **Webcam, microfone e skin são processados só no seu navegador.**
  Nenhum frame de vídeo, áudio ou imagem é enviado para servidor nenhum.
  Não há conta, login, analytics nem banco de dados.
- As **únicas chamadas de rede** são para baixar as bibliotecas públicas
  (three.js e MediaPipe Tasks Vision) e os modelos de tracking, de CDNs
  públicos (jsDelivr e Google Storage). É o mesmo tipo de download que
  qualquer site faz ao abrir; nada seu vai junto.
- O microfone é **opcional e desligado por padrão**; quando ligado, ele só
  mede o volume para abrir a boca. Nada é gravado.
- Quer **100% offline** depois? Baixe `three.module.js`, o pacote
  `@mediapipe/tasks-vision` (arquivo `vision_bundle.mjs` + pasta `wasm/`) e
  os dois arquivos `.task` dos modelos, coloque numa pasta local (ex.:
  `./libs/`) e troque as URLs nas constantes `CDN` no topo do `app.js`
  pelos caminhos locais. O comentário no topo do arquivo explica.

## Como rodar local

Webcam e microfone só funcionam em **contexto seguro**: `localhost` ou
HTTPS. Abrir o `index.html` direto pelo explorador de arquivos (`file://`)
**não** libera a câmera na maioria dos navegadores. Por isso, sirva a pasta
com um servidor local simples:

```powershell
# na pasta do projeto (Windows, com Python instalado)
python -m http.server 8000
```

```bash
# Linux/macOS
python3 -m http.server 8000
```

Depois abra no navegador: <http://localhost:8000>

Alternativas equivalentes: `npx serve .` (Node) ou a extensão “Live Server”
do VS Code. Para parar o servidor: `Ctrl+C` no terminal.

> Por que localhost funciona e arquivo não? Os navegadores tratam
> `localhost` como origem confiável (é a sua própria máquina), então liberam
> câmera/microfone. Um `file://` não tem origem confiável, e um site comum
> em `http://` também não — fora do seu PC, só HTTPS libera a webcam.

## Como usar

1. **Skin**: clique em “Enviar skin PNG…” e escolha o arquivo da sua skin
   (ou teste antes com a skin padrão). Arrastar o avatar gira a câmera;
   roda do mouse dá zoom.
2. **Webcam**: clique em “Iniciar webcam” e permita a câmera. Na primeira
   vez ele baixa os modelos de tracking (alguns MB, só uma vez por cache do
   navegador).
3. **Calibrar**: olhe para a câmera com os braços relaxados e clique em
   “Calibrar” — essa pose vira o “zero” do avatar.
4. Ajuste **espelho** (modo espelho, padrão), **preview** da webcam e o
   **fundo** (transparente em xadrez só para você enxergar, verde para
   chroma key, ou escuro).
5. **Microfone** (opcional): botão separado; faz a boca abrir pelo volume
   da voz, somando com o movimento da boca detectado no rosto.

Enquadre a webcam de modo que apareçam cabeça, ombros e cotovelos — é isso
que o tracking de braços enxerga. Luz de frente ajuda muito.

## Como usar no OBS

1. Rode o servidor local (acima) e deixe ele aberto.
2. No OBS: **Fontes → + → Navegador (Browser Source)**.
3. URL: `http://localhost:8000/?obs=1`
4. Largura/altura sugeridas: **800×1000** (ou o tamanho que você quer o
   boneco na cena). O fundo já vem **transparente** nesse modo e a
   interface some.
5. Ele tenta ligar a webcam sozinho; se o OBS pedir permissão de câmera
   para a fonte, permita. Se aparecer “Clique para iniciar a webcam”,
   clique com o botão direito na fonte → **Interagir** e clique na página.

Parâmetros opcionais na URL: `?obs=1&espelho=0` (desliga o modo espelho) e,
fora do OBS, `?fundo=verde` ou `?fundo=transparente`.

Dica: como o servidor é local, o OBS só enxerga o avatar enquanto o
`python -m http.server` estiver rodando no seu PC. Nada disso sai da sua
máquina.

## Como hospedar de forma privada (se quiser sair do localhost)

Você não precisa hospedar para usar — local já resolve e é o mais privado.
Se um dia quiser abrir de outro aparelho (ex.: tablet como “câmera do
avatar”), as opções, da mais privada para a menos:

1. **Só na sua rede**: rode o servidor local e acesse pelo IP do PC na rede
   de casa. Atenção: fora de `localhost`, o navegador exige **HTTPS** para a
   webcam — então isso só funciona bem com um certificado local ou um túnel
   com HTTPS (abaixo).
2. **Túnel com acesso restrito**: ferramentas como Cloudflare Tunnel +
   **Cloudflare Access** (login só para o seu e-mail) ou Tailscale (só
   aparelhos seus na rede privada) expõem a página com HTTPS sem deixá-la
   pública. É o caminho recomendado se precisar acessar de fora.
3. **Deploy estático com senha/acesso restrito**: qualquer hospedagem de
   site estático (são só 3 arquivos) atrás de autenticação — por exemplo
   Cloudflare Pages + Access, ou Netlify/Vercel com proteção por senha nos
   planos que oferecem. **Não** publique a URL aberta: mesmo sem enviar seus
   dados, qualquer pessoa com o link poderia abrir a página (e usar a
   webcam dela mesma nela).

Em todos os casos a lógica continua a mesma: o processamento é no
navegador de quem abre; o servidor só entrega os arquivos.

## Limitações conhecidas deste MVP

- **Boca simples**: a skin não tem interior de boca, então a abertura é uma
  plaquinha escura sobre a boca que cresce com o `jawOpen`/volume do
  microfone. Lê bem em tamanho de live, mas não é uma boca modelada.
- **Braços aproximados**: seguem ombro→cotovelo da pose (abrir para os
  lados e levantar para frente). Sem antebraço/mãos articulados, e braços
  fora do enquadramento voltam ao movimento idle suave.
- **Cabeça por landmarks**: yaw/pitch/roll estimados da posição do nariz,
  testa, queixo e olhos (com calibração), não da matriz 3D completa.
  Virar demais para o lado satura — é um avatar de frente.
- **Braços clássicos de 4 px**: skins “slim” (braço de 3 px) funcionam,
  mas o braço sai com 4 px de largura.
- **Pernas** só têm balanço idle; sem tracking de pernas.
- Precisa de internet na primeira abertura (CDNs/modelos), salvo se você
  baixar as bibliotecas e apontar o `app.js` para arquivos locais (acima).

## Arquivos

- `index.html` — página e controles (pt-BR)
- `style.css` — visual escuro, fundos e modo OBS
- `app.js` — modelo voxel + UV da skin, tracking (MediaPipe), microfone, UI
- `README.md` — este arquivo
