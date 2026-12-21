# controlo-de-tempo-por-tarefa

Organização do estudo no Notion (página "Planeamento de estudo") e o widget Android que a acompanha.

- `widget/`: código do widget Android "Semana em curso" do Claude (`widget.js`, `widget.json`). Mostra as tarefas da semana atual (segunda a domingo) pela "Data planeada", lidas através do conector Notion, a partir da vista "Widget (semana)" da base "Tarefas do Planeamento".
- `esboco-notion/`: esboço da página de planeamento (design canvas): `Main.dc.html` com a página principal e `Registo.dc.html` com o registo de cada tarefa.

Ficam fora do repositório: a amostra de dados reais do Notion (`widget/replies.json`) e os ficheiros que o verificador do widget gera.
