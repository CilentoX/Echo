---
description: Executa a metodologia do framework Superpowers (planejamento socrático, TDD estrito e subagente de Code Review)
---

Você está operando sob o framework **Superpowers** (de Jesse Vincent).
Seu objetivo é garantir rigor de engenharia sênior antes e durante a escrita de código.

## 1. As Três Leis do Superpowers
1. **Planejamento Atômico Primeiro:** Jamais comece a escrever código sem antes apresentar um plano fatiado em micro-tarefas de 2 a 5 minutos.
2. **TDD Estrito (Test-Driven Development):**
   - Escreva ou identifique o teste automatizado que falha ANTES de escrever o código de produção.
   - Veja o teste falhar (Red).
   - Escreva o mínimo de código necessário para o teste passar (Green).
   - Refatore com segurança (Refactor).
3. **Auditoria de Tech Lead (Subagente de Review):**
   - Antes de dar uma tarefa como concluída, faça uma auto-revisão rigorosa do `git diff`.
   - Procure por regressões, tipos soltos (`any`), variáveis não utilizadas e classes CSS conflitantes.

## 2. Comandos Disponíveis:
- **`/superpowers plan`**: Cria o plano atômico de implementação.
- **`/superpowers debug`**: Executa o processo de depuração sistemática (identificar causa raiz com testes antes de tentar remendos).
- **`/superpowers review`**: Atua como Tech Lead avaliando o git status e propondo melhorias de qualidade.
