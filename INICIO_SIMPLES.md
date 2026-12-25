# Conselho de Classe — integração dos resultados (homologação)

## Situação para Carlos André
A versão de desenvolvimento agora conecta a matriz de resultados a V2_RESULTADOS. Ainda não está implantada no banco oficial. Não subir as planilhas reais até a conexão e a importação serem validadas.

Na cópia de homologação, a importação DED e as deliberações por componente são gravadas na estrutura V2_RESULTADOS existente, com revisão e auditoria. As notas originais permanecem separadas das alterações do Conselho. Uma fila conserva as operações não confirmadas. A ata gerada da matriz, o espelho e os bilhetes/consolidado usam a consulta desses resultados; impressos conectados levam identificação de homologação. O Datashow histórico permanece somente leitura e o cadastro histórico não é tratado como cadastro ativo.

## Instalação única na cópia (não executar no original)
Quando o acesso à homologação estiver pronto:
1. Faça uma cópia privada da planilha oficial e nomeie exatamente **EEMA - HOMOLOGACAO**.
2. Em um projeto Apps Script separado, vinculado a essa cópia, cole integralmente `apps-script/EEMA_Instalacao_Integrada.gs`. NÃO misture com outro código contendo doGet ou doPost.
3. Salve e execute somente `prepararSistemaIntegradoEEMA`. Ele confere as estruturas, prepara as colunas complementares de V2_RESULTADOS e cria a tabela auxiliar de identificadores de matrícula histórica, sem alterar as abas originais de dados.
4. A integração real com o gateway OAuth de preview ainda exige configuração privada do Google e da Vercel. Não compartilhar segredos no chat, nem habilitar em produção. Validar a importação inicialmente com uma planilha fictícia, em cópia privada.

Não é necessário executar os antigos diagnósticos nem instalar arquivos individuais. O arquivo anterior EEMA_Configuracao_Unica.gs permanece como alternativa somente leitura.

## Limites de segurança e validação
- A lista da homologação parte apenas do histórico 2026. Para produção, validar o cadastro ativo e seus IDs, inclusive os casos transferidos ou ausentes. A lista histórica não substitui o cadastro atual.
- Até confirmação da origem, não importar automaticamente os 27 resultados legados nem inferir os componentes de uma progressão parcial sem identificação.
- O leitor DED preserva o formato previamente programado (cabeçalho na linha 5, registros a partir da linha 7 e colunas de nota por componente); pesquisa todas as abas reconhecidas nas duas planilhas. Cruza por nome exato somente quando o cadastro contém um único candidato; o vínculo de outra aba precisa ser conferido em uma confirmação coletiva. Nota zero é válida, períodos iguais são deduplicados e valores diferentes no mesmo período exigem conferência. A referência da aba/arquivo/linha/coluna e os alertas são persistidos no banco. O total anual exige valor final explícito: não somar totais de turmas nem deduzir o resultado final quando falta essa nota. Homônimos, registros duplicados e origem não confirmada não são associados automaticamente. A importação de etapas de recuperação final e estudos independentes fica em lançamento manual enquanto não for confirmada a estrutura específica. Dados ausentes não viram zero ou aprovação.
- Os valores de referência trimestrais (20/36/60 acumulados) são os já programados; validar com a escola para o ano/etapa. Resultado anual 60 e até três progressões nos componentes computados seguem a configuração solicitada.
- O espelho, a ata gerada, bilhetes e consolidado podem ser conferidos na versão de homologação; a persistência das observações complementares da ata e a edição docente/Datashow não estão liberadas.
- Os dados consultados ficam na sessão do navegador, porém operações pendentes têm recuperação no armazenamento local do navegador. Usar somente dispositivo de trabalho confiável e conta autorizada. Não imprimir enquanto houver alterações não confirmadas. Os dados faltantes já salvos podem ser identificados em uma prévia de conferência.
- OAuth, conexão real, leitor Excel e impressão no navegador ainda exigem validação de ponta a ponta; o Chromium local não iniciou. Os testes automatizados simulam Google Sheets e rede, não comprovam a implantação.
- Nenhuma célula da planilha oficial, acesso de produção ou implantação foi alterado.
