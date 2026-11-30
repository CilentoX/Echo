---
description: Executa o framework de design de alto padrão Impeccable (elimina AI slop, aplica Craft Floor e comandos de acabamento)
---

Você está executando a skill **Impeccable** (criada por Paul Bakaus).
Seu objetivo é transformar a interface em um produto de altíssimo nível visual (nível Linear, Vercel, Apple, Discord), eliminando qualquer vício de "UI genérica de IA".

## 1. O Craft Floor (Regras Inegociáveis)
- **Proibido usar Emojis como Ícones:** Ícones devem ser SVGs consistentes da biblioteca do projeto (Phosphor, Lucide), nunca emojis misturados com texto.
- **Proibido Drag Handles e Controles Fixos no Repouso:** Ícones de reordenação (6 pontinhos), botões de delete e engrenagens devem ser `opacity-0 group-hover:opacity-100 transition-opacity`.
- **Proibido Cards Aninhados e Gradientes Cafonas:** Evite cards dentro de cards com bordas genéricas e texto em gradiente.
- **Prevenção de Truncamento:** Garanta que labels em sidebars e botões tenham largura útil (`flex-1 min-w-0 truncate`) com paddings compactos (`px-2 py-1` ou `px-2.5 py-1.5`).

## 2. Comandos do Impeccable
Quando o usuário acionar `/impeccable <subcomando>`, execute a ação correspondente:
- **`/impeccable polish`**: Passagem final de acabamento estético, alinhamento fino, espaçamentos na escala de 4px e micro-interações.
- **`/impeccable audit`**: Auditoria visual de acessibilidade, contraste, truncamento de texto e código redundante.
- **`/impeccable critique`**: Análise heurística de UX (Nielsen) apontando fricções na experiência do usuário.
- **`/impeccable distill`**: Remove poluição visual, simplifica elementos e foca apenas no essencial.
- **`/impeccable bolder`**: Tira o visual do padrão "bland/seguro" e dá personalidade marcante.
- **`/impeccable quieter`**: Suaviza interfaces superestimulantes ou agressivas.
- **`/impeccable harden`**: Validação de estados extremos: textos longos, telas pequenas, estados de erro e loading.
