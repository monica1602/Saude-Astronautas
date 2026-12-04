# SpaceHealth AI — Saúde de Astronautas

**Perceber a mudança antes que ela vire problema.**

Protótipo para o desafio **“Create a Health Monitoring Software for Astronauts”** do NASA Space Apps Challenge 2026.

- **Site:** https://monica1602.github.io/Saude-Astronautas/
- **Projeto completo** (10 soluções, matriz comparativa, arquitetura, MVP, plano de 48 h, pitch): https://monica1602.github.io/Saude-Astronautas/projeto.html
- **Apresentação em slides:** [PDF](apresentacao/SpaceHealth-AI-apresentacao.pdf) · [PowerPoint editável](apresentacao/SpaceHealth-AI-apresentacao.pptx)
- **Vídeo narrado (2 min 18 s):** [assistir](apresentacao/SpaceHealth-AI-video.mp4)

> **Todos os dados são fictícios.** Este software não é dispositivo médico, não faz diagnóstico e não substitui o protocolo médico da missão nem a equipe médica.

![Visão geral](docs/tela-painel.png)

## O que faz

Em uma missão longa (ex.: trânsito para Marte), o SpaceHealth AI:

- compara cada indicador com a **linha de base pessoal** da astronauta (não com tabelas genéricas);
- mostra **tendências** e percebe quando vários indicadores mudam **juntos** (sono, recuperação, bem-estar);
- detecta **dados ausentes** e **falhas de sensor**, que são sinalizados e ignorados nas análises;
- gera **alertas demonstrativos** com explicação e o próximo passo segundo o protocolo aprovado;
- prepara **relatório**, exportação (JSON, CSV, PDF) e **pacote de sincronização** com a Terra, com fila quando não há comunicação;
- funciona **offline** depois de carregado; registros ficam só no navegador.

## As 6 telas

| Tela | Conteúdo |
|---|---|
| Visão geral | Alertas, estado por sistema do corpo, indicadores com tendência e origem, tarefas, resumo semanal |
| Corpo | Silhueta com regiões clicáveis (também por teclado) e indicadores de cada sistema |
| Histórico | Gráficos com a faixa da variação habitual, comparação de períodos, correlação, tabela acessível |
| Bem-estar | Registro de humor, estresse, fadiga, sono, sintomas e anotações |
| Alertas | Prioridade, o que mudou, próximo passo, decisão “acompanhar” ou “encaminhar” |
| Relatório | Resumo para a equipe médica, qualidade dos dados, exportação, sincronização, revisão e auditoria |

![Alertas](docs/tela-alertas.png)

## Como demonstrar (cenário fictício)

1. Abra o site e arraste **“Dia da missão exibido”** para o dia **112**.
2. Avance devagar: no dia **120** aparece o alerta do evento solar simulado; no **123**, a temperatura sem medição.
3. A partir do dia **128** o sono piora aos poucos. No dia **131** surge o **padrão combinado** (prioridade média); no **133**, prioridade alta.
4. No dia **132**, o oxímetro falha (valor 0) e o software marca “falha de sensor”.
5. No dia **141**, abra **Alertas** → “Encaminhar à equipe médica”; marque “Simular perda de comunicação” e, em **Relatório**, clique em “Preparar pacote de sincronização”. Desmarque a perda de comunicação para enviar a fila.

![Histórico](docs/tela-historico.png)

## Como funciona a análise (`js/motor.js`)

- **Validação:** valor ausente → “sem medição”; fora da faixa física → “falha de sensor”.
- **Linha de base:** mediana dos 7 primeiros dias válidos; escala = 1,4826 × desvio absoluto mediano (com mínimo por indicador).
- **Desvio:** (valor − mediana) ÷ escala, só na direção que preocupa.
- **Tendência:** regressão linear dos últimos 7 dias (relevante se a mudança semanal ≥ 1,5 × escala e R² ≥ 0,5).
- **Estados:** atenção (desvio ≥ 2 ou tendência relevante); alerta (desvio ≥ 3 ou ≥ 2 por 3 dias seguidos).
- **Padrão combinado:** 3 ou mais indicadores de sono/recuperação/bem-estar alterados ao mesmo tempo.

Os limites são **demonstrativos**. Em uso real, devem ser definidos pela equipe médica da missão.

## Dados

Dados fisiológicos individuais de astronautas não são públicos. O protótipo usa 30 dias de **dados sintéticos** gerados com semente fixa (`js/dados.js`), identificados como fictícios. Fontes usadas para escolher os indicadores: [NASA Human Research Program](https://www.nasa.gov/hrp/), [NASA Human Research Roadmap](https://humanresearchroadmap.nasa.gov/), [NASA Life Sciences Data Archive](https://lsda.jsc.nasa.gov/), [NASA OSDR](https://osdr.nasa.gov/).

## Estrutura

```
index.html      protótipo (6 telas)
projeto.html    análise completa do desafio
css/style.css   estilos (inclui versão para impressão)
js/motor.js     regras de análise (sem dependências)
js/dados.js     dados fictícios
js/grafico.js   gráficos em SVG
js/app.js       interface
js/projeto.js   soluções, critérios e pontuação ponderada
tests/          testes automatizados
```

Site estático, sem build e sem bibliotecas externas.

## Rodar localmente e testar

```bash
python3 -m http.server 8080   # abra http://localhost:8080
node --test tests/*.test.mjs  # Node 18 ou superior
```

## Publicar no GitHub Pages

1. No GitHub, abra o repositório → **Settings** → **Pages**.
2. Em **Source**, escolha **Deploy from a branch**.
3. Em **Branch**, escolha **main** e a pasta **/ (root)** → **Save**.
4. Após 1–2 minutos o site aparece em https://monica1602.github.io/Saude-Astronautas/

## Limitações

- Sem validação clínica; regras e limites são demonstrativos.
- Um único astronauta fictício; linha de base com apenas 7 dias.
- Dados só no navegador (localStorage).
- Correlação não indica causa.
