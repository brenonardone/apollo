# Apollo

Conteúdo de poses de fisiculturismo.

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
