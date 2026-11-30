---
description: Realiza auditoria visual completa via MCP Chrome DevTools (screenshot + análise visual de layout)
---

Você deve realizar uma auditoria visual da interface atual usando a visão multimodal e o MCP **chrome-devtools**:

## Passos da Auditoria:
1. **Navegação & Captura:**
   - Se o servidor de desenvolvimento estiver ativo (ex: `http://localhost:5173`), chame a ferramenta `navigate_page` para abrir a página.
   - Em seguida, use `take_screenshot` para capturar a imagem da interface renderizada.
2. **Inspeção Visual (com sua visão multimodal):**
   - **Truncamento:** Há textos cortados com `...` precocemente?
   - **Ícones Duplicados:** Há ícones duplicados ou sobrepostos?
   - **Poluição Visual:** Há controles (drag handles, botões) visíveis que deveriam aparecer apenas no hover?
   - **Espaçamento / Padding:** Há elementos colados nas bordas ou esmagados?
   - **Alinhamento:** Os itens da lista e ícones estão centralizados verticalmente?
3. **Relatório e Correção:**
   - Aponte a lista de problemas visuais encontrados com o arquivo e linha correspondentes.
   - Forneça a correção exata no código para deixar a interface limpa e profissional.
