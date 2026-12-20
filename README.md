# Conselho de Classe EEMA — integração (homologação)
**Não publicar esta versão em produção antes da validação e migração do banco.**
A branch de desenvolvimento está isolada da versão em uso. Não contém as credenciais nem o endereço oficial do Apps Script.

## Fluxo
Definir o ano letivo → cadastros/lotação → registros docentes → Datashow por trimestre → matriz de recuperação → Estudos Independentes → resultado final → impressos da fase → consolidado pedagógico.
No consolidado, selecionar manualmente o trimestre de referência qualitativo, mantendo o resultado acadêmico final do ano letivo escolhido. O usuário pode imprimir por turma ou estudante. 
As 12 ações escolares são marcadas. As orientações familiares são propostas pelos critérios assinalados, com possibilidade de complementar ou retirar. Leitura e uniforme seguem como opções manuais, pois não há critério específico para inferi-las.

## Garantias propostas, ainda em homologação
- Sem valor presumido para nota ausente: não conferido. Mantidos os limites acumulados da matriz anterior (20/36/60, a conferir pela escola). Resultado final: 60 pontos, até três componentes em progressão parcial, Arte, EF e ER como aprovado(a), conforme regras solicitadas para esta versão.
- Alterações ficam na fila local por ano e conta; confirmação da planilha somente depois da resposta com IDs aceitos. Lote com até 50 operações. Retentativa ao retornar à página ou à rede. Sem promessa de tempo de sincronização.
- O banco proposto registra os eventos de atualização em aba nova, com data, usuário, operação e dados, sem apagar as abas anteriores. A fila preserva alterações não confirmadas ao trocar turma.
- Acesso de teste por usuário, servidor e atribuição de turma/componente. Deliberação final reservada à equipe pedagógica. Perfil docente ainda precisa ser validado com a equipe e em dispositivos independentes.

## Próximo passo indispensável
1. Obter o Código.gs atual vinculado à **planilha oficial do conselho** (não inserir dados pessoais nem credenciais no GitHub).
2. Inventariar nomes e colunas das abas, identificadores dos estudantes, turmas, notas, avaliações, deliberações, lotação e históricos. Fazer uma cópia/backup integral, sem mexer na fonte.
3. Em cópia de teste somente, revisar apps-script/EEMA_Integracao_V3.gs e integrar o adaptador da estrutura existente. O arquivo é um protótipo de backend, não migração. Configurar usuários fictícios, testar o contrato, mensagens, sincronização, concorrência, reabertura em outro aparelho, recuperação de falhas e impressão.
4. Migrar registros confirmados da fonte para a aba/estrutura validada por ano, sem suprimir divergências; conferir totais e amostras. Ainda não há migração implementada porque o código e as colunas efetivamente usados não foram verificados. Não inicializar a versão oficial com um banco vazio.
5. Conferir proteção dos dados oficiais e desativar acessos antigos inseguros, rotacionar credenciais previamente incorporadas ao código e revisar a visibilidade do repositório. Nunca manter nomes reais ou senhas em HTML público.
6. Só depois aprovar o PR e publicar em produção.

## Testes locais
node tests/core.test.js — regras e dados de demonstração.
node --check eema-integracao.js — sintaxe JavaScript.
O teste de interface e PDF tests/smoke.py exige Chromium/Playwright instalados e servidor HTTP na porta 8765. Ainda não executado: binário Chromium indisponível nesta sessão. 
O backend Apps Script e desempenho com base completa não foram testados no Google. Impressos ainda precisam de conferência visual e com planilhas reais anonimizadas antes de uso oficial.
