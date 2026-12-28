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

## Imagens das poses

- `data/figuras.json` descreve o boneco de cada pose e de cada passo, com a parte do corpo em destaque.
- `figura.js` monta o boneco e o desenha em 3D no navegador.
- `boneco/` guarda a estátua 3D nova (Three.js, corpo, texturas e licenças). `data/poses3d.json` diz quais poses já a usam, com ângulos, músculos e as cinco etapas. As demais continuam no boneco antigo.
- `scripts/modelo/` gera a estátua: `MPFB2=<pasta anny/data/mpfb2> python3 build.py 2048` cria `corpo.glb` (vai compactado com gzip) e as texturas. `three-entrada.js` é a entrada do esbuild para `three.min.js`.
- `imagens/` guarda as versões paradas. Depois de mudar uma figura, rode `node scripts/gerar-imagens.mjs` (precisa do Playwright).

As posições são aproximadas, feitas a partir do texto dos passos. "O pensador", "ritmo" e "música" não têm boneco.
