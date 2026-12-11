# Para Mariana — Jardim Secreto

Aventura 3D em terceira pessoa criada com Three.js e Vite. Na aventura principal, a pessoa jogadora controla Mariana pelo jardim e encontra Guilherme no gazebo no final. A aventura HTML independente permanece preservada nos arquivos do projeto.

## Executar localmente

1. Instale Node.js 18 ou mais recente.
2. Instale as dependências com `npm ci`.
3. Inicie `npm run dev` e abra o endereço local indicado pelo Vite.
4. Para gerar a versão de publicação, execute `npm run build`; para pré-visualizá-la, use `npm run preview`.

O build local inclui `index.html` e a aventura independente `A-Little-Story-for-Mariana.html`. O GitHub Pages publica somente a aventura principal.

## Controles

- WASD ou setas: caminhar.
- Shift: correr.
- Arraste o mouse ou a tela: girar a câmera; roda do mouse: zoom.
- E: interagir; J: abrir o diário; Esc: pausar.
- Celular: joystick, gesto de câmera, botão de interação e botão do diário.

## Publicar no GitHub Pages

1. Crie um repositório GitHub chamado `jardim-secreto`.
2. Na aba **Settings > Pages**, escolha **GitHub Actions** como fonte.
3. Adicione o endereço do repositório como `origin` e envie a branch `main`; o workflow em `.github/workflows/pages.yml` constrói e publica o jogo automaticamente.
4. Depois do primeiro workflow bem-sucedido, o site ficará em `https://SEU-USUARIO.github.io/jardim-secreto/`.

O Pages gratuito requer um repositório público. Repositórios privados podem usar Pages nos planos Pro, Team ou Enterprise. Ao publicar o projeto como público, o código, os modelos, a capa e o MP3 incluídos também ficam acessíveis publicamente. Publique a faixa apenas se tiver autorização para disponibilizá-la na web.

O site salva o progresso no navegador de cada visitante. A versão independente continua no repositório, mas não é incluída no site publicado.

## Sistemas principais

- `src/world.js`: jardim, objetos, colisões, labirinto e cena final.
- `src/player.js`: personagem, aparência, movimento e colisões.
- `src/camera.js`: câmera em terceira pessoa.
- `src/interactions.js`: missões, cartas, diário e salvamento.
- `src/audio.js`: trilha e sons.
- `src/main.js`: interface, controles e renderização.
- `src/style.css`: interface desktop e mobile.