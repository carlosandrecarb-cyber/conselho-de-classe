# Conselho de Classe EEMA — integração em homologação

**Atualização: matriz de resultados integrada em código.** `EEMA_Instalacao_Integrada.gs` é o arquivo único para a cópia isolada; `prepararSistemaIntegradoEEMA` prepara a consulta histórica e a escrita de resultados na cópia. Nenhum dado real é enviado automaticamente. A aba V2_RESULTADOS recebe revisões completas por estudante, etapa e componente, com auditoria e notas originais e deliberações separadas. As telas de matriz, bilhetes, espelho, ata gerada e consolidado consultam os resultados. Importação cruzada DED em todas as abas de até duas planilhas, com conferência coletiva dos vínculos de outra turma, alerta individual da nota ausente, conflitos por componente/período, proteção contra homônimos e referência de origem salva (arquivo, aba, linha e coluna). A edição qualitativa histórica, observações complementares da ata e participação docente continuam bloqueadas. Ver INICIO_SIMPLES.md. Os dados oficiais continuam intocados e a autenticação e importação de arquivos reais ainda não foram validadas.


**Não mesclar nem publicar em produção. Nenhuma alteração no banco oficial foi realizada.**

## Instalação simplificada
Para evitar que o responsável execute vários diagnósticos e edite funções isoladas, ver [INICIO_SIMPLES.md](INICIO_SIMPLES.md). O arquivo `apps-script/EEMA_Configuracao_Unica.gs` é a alternativa de consulta histórica protegida. O novo `apps-script/EEMA_Instalacao_Integrada.gs` oferece também resultados em uma cópia, mantendo o histórico somente leitura. As instruções técnicas abaixo são para desenvolvimento posterior, não uma sequência de tarefas a executar agora.

## Situação
A estrutura V2 protegida do Apps Script fornecida pelo responsável permanece a referência. Ela já possui autorização por e-mail e turma, revisão de cada avaliação, bloqueio do conselho finalizado e auditoria. O protótipo anterior de autenticação por senha e banco paralelo foi descartado.

- Layout completo e impressos continuam disponíveis com os dados fictícios de demonstração.
- Preparado primeiro conector para o Datashow V2 existente. Os demais módulos não se conectam ao banco real até verificar as estruturas de resultados, matrículas, docentes, controles e atas. 
- Diagnóstico real recebido: BASE_ESTUDANTES possui cabeçalho de ano e JSON, mas nenhuma das 453 linhas apresenta ano reconhecível na coluna B ou JSON válido na D. Portanto o cabeçalho não descreve os dados atuais. A hipótese A=número, B=nome, C=turma deve ser comparada ao Datashow e a ESTUDANTES (437 linhas), sem excluir ou converter registros.
- O lote de Datashow utiliza a revisão e o método de salvamento existentes; falha de revisão não é sobrescrita. Uma resposta perdida é confirmada somente se a revisão, conteúdo e auditoria de conclusão coincidirem. Não promete sincronização instantânea.

## Diagnóstico real — 20/12/2026
| Aba | Linhas registradas | Tratamento |
|---|---:|---|
| BASE_ESTUDANTES | 453 | Cabeçalho de JSON incompatível com os valores; não sobrescrever. |
| ESTUDANTES | 437 | Cadastro legado sem ano; comparar por matrícula e situação, não usar como autoridade automaticamente. |
| V2_DATASHOW | 453 | JSON válido, todos de 2026 / 2º trimestre. Preservar registros, revisões e metadados. |
| AVALIACOES_CONSELHO | 5512 | Todas as linhas diagnosticadas de 2026 / 2º trimestre. Histórico original preservado. |
| Cópia de AVALIACOES_CONSELHO | 5364 | Preservar como cópia, não somar à fonte. |
| V2_RESULTADOS | 0 | Estrutura existente, não instalar banco paralelo. |
| RESULTADOS_TRIMESTRAIS | 27 | 3º trimestre; 240 situações APROVADO e 3 REC. Ano e finalidade ainda não confirmados. |
| PONTOS_DED | 54 | 27 linhas 3º trimestre, 27 com etapa não reconhecida pelo diagnóstico inicial; 486 células numéricas. Ano não explícito. |
| RESULTADOS_FINAIS | 27 | 26 aprovados, 1 aprovado com progressão parcial, mas nenhuma linha tem campo de componentes em progressão preenchido. Não deduzir a disciplina. |
| V2_CONTROLE_CONSELHO / V2_REGISTROS_DOCENTES / V2_AUDITORIA | 0 | Abas existentes sem registros no diagnóstico; não preencher artificialmente. |
| V2_ACESSOS | 1 | Preservar autorização existente. |

O diagnóstico resumido de 18:47 confirmou os períodos acima. A referência qualitativa não deve ser renomeada para 3º trimestre. Oferecer escolha manual do 2º trimestre (disponível) ou outro trimestre somente quando realmente houver registro.

Conferência específica disponível ao desenvolvimento (não exigir repetição manual do responsável): apps-script/Diagnostico_Reconciliacao_EEMA.gs, função diagnosticoReconciliacaoEEMA. Compara somente contagens das chaves de turma+nome nas colunas B/C de BASE_ESTUDANTES e ESTUDANTES com V2_DATASHOW 2026/2T, números de chamada, quantidade por turma e associações dos três legados. Não mostra nomes ou notas. Verificar etapa das 27 linhas de PONTOS_DED e confirmar se os dados são reais de 2026 e qual cadastro é ativo.

## Modos de matrícula na cópia de homologação
- HISTORICO_DATASHOW: usa participantes registrados no próprio histórico de 2026; somente leitura, sem assumir matrícula ativa e sem escrita. A interface sinaliza consulta histórica. As abas de resultados e impressão oficial ainda ficam bloqueadas.
- BASE_ABC / ESTUDANTES_ABC: hipótese de colunas A/B/C, exige ano validado e V2_MATRICULAS_CONFERIDAS=SIM após comparação; não atribui ano automaticamente e não usa número de chamada como ID. Não migrar resultados sem correspondência estável.
- JSON: reservado para fonte cujo JSON realmente corresponde ao cabeçalho; não funciona com os 453 registros atuais.
- V2_ANO_BASE continua obrigatório na cópia. Não alterar propriedades da planilha oficial.
- Resultado geral isolado não é convertido em aprovação/reprovação de componentes. A informação original com progressão parcial sem componentes fica pendente de conferência.

## Estrutura de notas e deliberações (implementada em código, ainda não instalada no banco oficial)
Manter as dez colunas de V2_RESULTADOS e, apenas na cópia, acrescentar NotaOriginal, NotaConselho, SituacaoOriginal, DecisaoConselho, Justificativa, Origem, ReferenciaFonte, OperacaoID e RegistroJSON. Cada revisão acrescenta um bloco de nove componentes (JSON em uma linha), conservando as anteriores. A tabela V2_MATRICULAS_INTEGRADAS fornece IDs persistentes na cópia para os participantes históricos. Identidade: Ano + Turma + EstudanteID + Componente + Etapa. Não usar número da chamada como identificador estável. Se não houver ID, criar uma correspondência explícita em cópia de teste antes de migrar.

apps-script/EEMA_V2_Plano_Resultados.gs é somente leitura: exige ano legado explicitamente validado na cópia, associa notas e situações por matrícula/etapa/componente, conserva nota zero e a situação da fonte, aponta linhas sem matrícula/ID, etapas desconhecidas, notas inválidas e duplicidades. Os resultados gerais permanecem candidatos separados, não confirmados. Não há rota pública ou rotina de escrita desses candidatos. V2_RESULTADOS permanece intacta.

## Cópia de homologação — depois da conferência
1. Backup da planilha e do script; conferir a base, as abas V2 e as divergências.
2. Em cópia separada, revisar apps-script/EEMA_V2_Compatibilidade.gs conjuntamente com EEMA_V2_Matriculas.gs. Adicionar às rotas protegidas V2 conforme comentários. Manter a autenticação V2, não substituir a tabela V2_DATASHOW, nem instalar o rascunho V3. Configurar V2_ANO_BASE, V2_HOMOLOGACAO, V2_PLANILHA_ID (da cópia) e chave de gateway própria da cópia. Confirmar os campos JSON, os cabeçalhos e as revisões. A rota direta legada carregarDatashowV2 foi bloqueada no gateway até corrigir a interpretação do cadastro. O adaptador de escrita usa a estrutura V2 existente e exige lock/autorização do doPost.
3. Criar cliente OAuth Web do Google para o endereço estável de preview na Vercel; restringir origem e validar o e-mail via V2_ACESSOS. Configuração de preview: GOOGLE_CLIENT_ID (identificador público), EEMA_APPS_SCRIPT_URL (URL de teste), V2_GATEWAY_SECRET (segredo compartilhado, nunca disponibilizado no navegador), EEMA_HOMOLOGACAO=1. O gateway rejeita produção e qualquer função não permitida. Não configurar essas variáveis com a planilha oficial.
4. Testar com **dados fictícios**, dois navegadores, sessões expiradas, falta de conexão, conflito de revisão, fechamento de conselho, reenvio e dados completos. Conferir escaping e armazenamento de dados locais antes de utilizar registros pessoais. O token Google de curta duração e os dados de consulta ficam na sessão do navegador neste protótipo, com limpeza na saída. A fila legada de rascunhos locais precisa revisão antes de habilitar escrita real; não utilizar em computador compartilhado. O novo gateway é rascunho e ainda precisa do teste OAuth real.
5. Mapear V2_RESULTADOS e outras abas com os cabeçalhos do diagnóstico, migrar apenas quando a estrutura for confirmada, verificar contagens e amostras, validar documentos e regras de situação (incluindo limites da matriz) pela escola. Não criar uma segunda fonte de resultados.
6. Definir permissões docentes e acesso a deliberações publicadas com a equipe. A participação docente real ainda não está habilitada nesta integração.
7. Só após aprovação, concluir a migração e configurar implantação de produção com proteção equivalente, sem liberar os códigos antigos.

## Testes
npm run gerar:servidor — recompõe o arquivo único de consulta histórica.
npm test — regras, gateway, compatibilidade V2 e configuração única (34 testes Node, além das verificações do núcleo, com dados fictícios e dependências simuladas).
node --check api/conselho.js — sintaxe do gateway (a biblioteca Google será instalada na build Vercel; não executada localmente).
npm run gerar:integrado — recompõe o servidor único integrado.

tests/smoke.py — tentativa de execução bloqueada: /usr/lib/chromium/chromium não está disponível no ambiente. Validação visual/PDF e OAuth de ponta a ponta pendentes.
