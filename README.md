# Conselho de Classe EEMA — integração em homologação

**Não mesclar nem publicar em produção. Nenhuma alteração no banco oficial foi realizada.**

## Situação
A estrutura V2 protegida do Apps Script fornecida pelo responsável permanece a referência. Ela já possui autorização por e-mail e turma, revisão de cada avaliação, bloqueio do conselho finalizado e auditoria. O protótipo anterior de autenticação por senha e banco paralelo foi descartado.

- Layout completo e impressos continuam disponíveis com os dados fictícios de demonstração.
- Preparado primeiro conector para o Datashow V2 existente. Os demais módulos não se conectam ao banco real até verificar as estruturas de resultados, matrículas, docentes, controles e atas. 
- Diagnóstico real recebido: BASE_ESTUDANTES tem DATA_HORA, ANO_LETIVO, TURMA, DADOS_ALUNOS_JSON (453 linhas). A leitura antiga de nome na segunda coluna era incorreta. O adaptador de homologação reconhece objetos/listas de matrículas, filtra pelo ano e bloqueia formato desconhecido ou identidade ambígua. O formato JSON efetivo ainda precisa ser conferido. ESTUDANTES tem 437 linhas; esta diferença não significa que 16 estudantes desapareceram e não pode ser corrigida excluindo registros.
- O lote de Datashow utiliza a revisão e o método de salvamento existentes; falha de revisão não é sobrescrita. Uma resposta perdida é confirmada somente se a revisão, conteúdo e auditoria de conclusão coincidirem. Não promete sincronização instantânea.

## Diagnóstico real — 20/12/2026
| Aba | Linhas registradas | Tratamento |
|---|---:|---|
| BASE_ESTUDANTES | 453 | Ano e matrícula em JSON; conferir estrutura interna, não sobrescrever a base. |
| ESTUDANTES | 437 | Cadastro legado sem ano; comparar por matrícula e situação, não usar como autoridade automaticamente. |
| V2_DATASHOW | 453 | Preservar registros, revisões e metadados legados. |
| AVALIACOES_CONSELHO | 5512 | Histórico original preservado. |
| Cópia de AVALIACOES_CONSELHO | 5364 | Preservar como cópia, não somar à fonte. |
| V2_RESULTADOS | 0 | Estrutura existente, não instalar banco paralelo. |
| RESULTADOS_TRIMESTRAIS | 27 | Dados legados sem ano explícito; conferir ano e etapa. |
| PONTOS_DED | 54 | Notas legadas sem ano explícito; conservar ausente diferente de zero. |
| RESULTADOS_FINAIS | 27 | Situação geral e progressões legadas; não deduzir situações por componente. |
| V2_CONTROLE_CONSELHO / V2_REGISTROS_DOCENTES / V2_AUDITORIA | 0 | Abas existentes sem registros no diagnóstico; não preencher artificialmente. |
| V2_ACESSOS | 1 | Preservar autorização existente. |

A saída anterior foi truncada depois dos cabeçalhos das abas de turma. Para concluir a conferência, criar temporariamente um arquivo de script no editor e colar apps-script/Diagnostico_Resumido_Integracao.gs; executar diagnosticoResumidoIntegracaoEEMA. A saída é curta, por categoria, sem nomes, identificadores ou notas individuais. Solicitar também a confirmação do ano dos três legados sem ano. Não implantar nada nesta etapa.

## Estrutura proposta para notas e deliberações (ainda não instalada)
Manter as dez colunas de V2_RESULTADOS e, após confirmar o modelo, acrescentar NotaOriginal, NotaConselho, SituacaoOriginal, DecisaoConselho, Justificativa, Origem e ReferenciaFonte. Identidade: Ano + Turma + EstudanteID + Componente + Etapa. Não usar número da chamada como identificador estável. Se não houver ID, criar uma correspondência explícita em cópia de teste antes de migrar.

apps-script/EEMA_V2_Plano_Resultados.gs é somente leitura: exige ano legado explicitamente validado na cópia, associa notas e situações por matrícula/etapa/componente, conserva nota zero e a situação da fonte, aponta linhas sem matrícula/ID, etapas desconhecidas, notas inválidas e duplicidades. Os resultados gerais permanecem candidatos separados, não confirmados. Não há rota pública ou rotina de escrita desses candidatos. V2_RESULTADOS permanece intacta.

## Cópia de homologação — depois da conferência
1. Backup da planilha e do script; conferir a base, as abas V2 e as divergências.
2. Em cópia separada, revisar apps-script/EEMA_V2_Compatibilidade.gs conjuntamente com EEMA_V2_Matriculas.gs. Adicionar às rotas protegidas V2 conforme comentários. Manter a autenticação V2, não substituir a tabela V2_DATASHOW, nem instalar o rascunho V3. Configurar V2_ANO_BASE, V2_HOMOLOGACAO, V2_PLANILHA_ID (da cópia) e chave de gateway própria da cópia. Confirmar os campos JSON, os cabeçalhos e as revisões. A rota direta legada carregarDatashowV2 foi bloqueada no gateway até corrigir a interpretação do cadastro. O adaptador de escrita usa a estrutura V2 existente e exige lock/autorização do doPost.
3. Criar cliente OAuth Web do Google para o endereço estável de preview na Vercel; restringir origem e validar o e-mail via V2_ACESSOS. Configuração de preview: GOOGLE_CLIENT_ID (identificador público), EEMA_APPS_SCRIPT_URL (URL de teste), V2_GATEWAY_SECRET (segredo compartilhado, nunca disponibilizado no navegador), EEMA_HOMOLOGACAO=1. O gateway rejeita produção e qualquer função não permitida. Não configurar essas variáveis com a planilha oficial.
4. Testar com **dados fictícios**, dois navegadores, sessões expiradas, falta de conexão, conflito de revisão, fechamento de conselho, reenvio e dados completos. Conferir escaping e armazenamento de dados locais antes de utilizar registros pessoais. O token Google de curta duração fica na sessão do navegador neste protótipo; não utilizar em computador compartilhado. O novo gateway é rascunho e ainda precisa do teste OAuth real.
5. Mapear V2_RESULTADOS e outras abas com os cabeçalhos do diagnóstico, migrar apenas quando a estrutura for confirmada, verificar contagens e amostras, validar documentos e regras de situação (incluindo limites da matriz) pela escola. Não criar uma segunda fonte de resultados.
6. Definir permissões docentes e acesso a deliberações publicadas com a equipe. A participação docente real ainda não está habilitada nesta integração.
7. Só após aprovação, concluir a migração e configurar implantação de produção com proteção equivalente, sem liberar os códigos antigos.

## Testes
npm test — regras, gateway e compatibilidade V2 em dados fictícios e dependências simuladas.
node --check api/conselho.js — sintaxe do gateway (a biblioteca Google será instalada na build Vercel; não executada localmente).
tests/smoke.py — teste visual/PDF pendente, depende de Chromium/Playwright e de servidor local.
