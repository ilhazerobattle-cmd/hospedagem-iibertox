# Assets

Na v2-visual, **todos os modelos e texturas continuam gerados por código** (`js/models.js` + `js/textures.js`) em tempo de execução
(personagem articulado, animais, veículos, casas, prédios, árvores, placas e janelas),
para o jogo ser leve e funcionar sem baixar arquivos pesados.

Para evoluir o visual depois, coloque aqui modelos `.glb` e texturas PBR
(ex.: `assets/models/personagem.glb`, `assets/textures/grama/`) e carregue-os
em `js/models.js` / `js/world.js`. Use apenas assets próprios ou livres (CC0/CC-BY),
registrando a licença de cada um neste arquivo.
