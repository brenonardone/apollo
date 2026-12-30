# Apollo

Guia de poses de fisiculturismo. É uma página estática, que pode ser instalada no celular e funciona offline depois da primeira visita.

- `data/poses.json`: poses, com passos, erros, situação na regra e fontes.
- `data/atletas.json`: fichas. As ligações com as poses ficam só aqui, em `poses`.
- `data/fontes.json`: fontes citadas por id. `data` é a última atualização informada pela página.

"Quem fazia bem" sai de `atletas.filter(a => a.poses.some(v => v.pose === pose.id))`.
O campo `tipo` separa quem é destaque na pose (`fazia_bem`) de quem a ensina em fonte publicada (`ensina`).
Ligação sem fonte usa `"status": "a confirmar"`. O filtro Brasil é `pais === "Brasil"`.
Uma pose pode estar em mais de um grupo (`grupos`), e `outros_nomes` lista apelidos da mesma pose.
Pose ou atleta sem fonte suficiente traz `a_confirmar` com o que falta; o atleta fica com `poses` vazio e `dica` nula.
`biografia` traz um texto curto (até 350 caracteres) e as fontes de onde saíram os fatos.
`obs` é uma ressalva para mostrar junto da ligação, como "Avaliação do próprio atleta."
O nível é uma classificação editorial, sem fonte externa.

```bash
node scripts/validar.mjs
```

Para abrir a tela (`index.html`), sirva a pasta e acesse `http://localhost:8000`:

```bash
python3 -m http.server 8000
```

Cada mudança no branch `main` confere os dados e publica o app no GitHub Pages (`.github/workflows/pages.yml`).
O `sw.js` busca a versão da rede primeiro e usa a cópia guardada quando não há conexão. Arquivo novo do app entra na lista `ARQUIVOS`.

O visual fica no `<style>` do `index.html`: cores, tamanhos, raios e altura de controle saem das variáveis em `:root`.

## Coreografia

A tela `#/coreografia` monta uma sequência e a estátua a apresenta. A sequência fica no endereço (`poses=id:segundos,...&estatua=sunga|bermuda|mulher`) e no `localStorage`.
As fichas de técnica ficam fora da escolha (`SO_TREINO`, em `index.html`); as de sequência tocam em partes (`EM_PARTES`). Toda pose serve em qualquer estátua: `noOutroCorpo` ajusta as mãos. `passagem`, em `boneco/figuras.js`, cria a pose intermediária dos giros e das trocas de apoio.

## Imagens das poses

- `boneco/boneco.js` desenha a estátua com Three.js. Há dois corpos (masculino e `mulher-*`), com sunga, bermuda ou biquíni. Licenças em `boneco/LICENCAS.txt`.
- `data/poses3d.json` tem os grupos de músculos, as figuras (ângulos, com herança por `base`) e, para cada pose, os músculos avaliados e as etapas. Pose com `etapas` usa as cinco partes do corpo; com `quadros`, segue os passos de `poses.json`. `boneco/figuras.js` lê esse arquivo.
- `imagens/` guarda a pose pronta e cada etapa, lado a lado. Depois de mudar uma figura, rode `node scripts/gerar-imagens.mjs [pose ...]` (precisa do Playwright).
- Em `data/poses3d.json`, `outro` traz os braços da figura já acertados para o outro corpo (masculino ou feminino).
- `scripts/modelo/` gera os corpos: `MPFB2=<pasta anny/data/mpfb2> python3 build.py 2048`, e de novo com `CORPO=mulher`. O `.glb` vai compactado com gzip. `three-entrada.js` é a entrada do esbuild para `three.min.js`.

As posições são aproximadas, feitas a partir do texto dos passos. "O pensador", "ritmo" e "música" não têm estátua.
