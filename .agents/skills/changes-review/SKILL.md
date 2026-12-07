---
name: changes-review
description: Revisa alterações do Reuniva com os subagentes QA, security-engineer, architect e tech-lead. Use para revisar um diff local, uma branch ou um PR quanto a testes, segurança, arquitetura, bugs e manutenção.
---

# Revisão de alterações

Use o escopo e a base indicados pelo usuário. Sem indicação, revise as alterações locais em relação a `HEAD`, incluindo arquivos novos relevantes. Informe o escopo usado e consulte as instruções do projeto e a especificação aplicável.

Invoque os quatro subagentes, em paralelo quando houver vagas, com o mesmo escopo, a mesma base e os caminhos relevantes:

| Agente | Responsabilidade |
| --- | --- |
| `QA` | Executar os testes e verificar qualidade, confiabilidade e cobertura dos critérios de aceite. |
| `security-engineer` | Revisar vulnerabilidades introduzidas, avisos de dependências e riscos de configuração. |
| `architect` | Revisar limites arquiteturais, dependências entre camadas e consistência do desenho. |
| `tech-lead` | Revisar clean code, corretude, compatibilidade, bugs e regressões. |

Use as definições de agente do projeto pelo nome. Se a ferramenta permitir delegação, mas não seleção de agente personalizado, leia o TOML correspondente em [`.agents/agents/`](../../agents/) e inclua `developer_instructions` no pedido ao subagente. Se o limite de vagas exigir, distribua as delegações em rodadas até passar pelos quatro. Preserve os arquivos versionados durante a revisão e use os ambientes de teste isolados definidos pelo projeto.

Aguarde os quatro resultados. Consolide achados duplicados e priorize os problemas pelo impacto, citando arquivo e linha, condição que expõe o problema e correção sugerida. Distinga defeitos confirmados de riscos e lacunas de testes. Informe os comandos e resultados relevantes e identifique explicitamente qualquer revisão que tenha ficado pendente. Aplique correções somente se o usuário também tiver solicitado.
