---
description: Audita e aplica as diretrizes de ergonomia da Vercel (Web Interface Guidelines) para interfaces modernas
---

Revise os arquivos de interface ou a tela indicada com base nas **Web Interface Guidelines da Vercel**:

## Regras de Ergonomia & Layout:
1. **Tipografia & Legibilidade:**
   - Evite truncamentos agressivos (`...`) em labels com menos de 20 caracteres. Se truncar, use tooltips ou aumente a largura útil do container.
   - Use fontes e pesos adequados para hierarquia (ex: `font-semibold` apenas em títulos e estados ativos; `text-mut` em rótulos secundários).
2. **Espaçamento e Densidade:**
   - Densidade proporcional: listas de canais e navegações devem ser compactas (`py-1.5` ou `py-1` com `px-2`), evitando rolagem desnecessária.
   - Alinhamento de ícones e texto: sempre use `flex items-center gap-2` com ícones em tamanho fixo (`shrink-0 size-4` ou `size-3.5`).
3. **Estados de Interação:**
   - Todo botão ou item clicável DEVE ter estados visíveis para `hover`, `active`, `focus-visible` e `disabled`.
   - Use `cursor-pointer` explicitamente em elementos clicáveis.
4. **Sem Código Morto ou Conflitos:**
   - Elimine classes Tailwind redundantes ou conflitantes (ex: `p-2 px-4`).
   - Evite `!important` a menos que seja para sobrepor bibliotecas de terceiros resistentes.
