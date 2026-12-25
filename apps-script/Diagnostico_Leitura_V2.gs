/**
 * Acrescentar ao fim do Código.gs existente e executar somente esta função.
 * Não cria abas, não escreve nas células, não lê registros de estudantes.
 * Exibe SOMENTE metadados: cabeçalhos, número de linhas e estado da configuração.
 */
function diagnosticoEstruturaConselhoV2() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('Abra o Apps Script pela planilha do Conselho.');
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('V2_PLANILHA_ID');
  const abas = [
    'CONFIG_TURMAS','CONFIG_SERVIDORES','BASE_ESTUDANTES','AVALIACOES_CONSELHO',
    'V2_CONTROLE_CONSELHO','V2_ATI','V2_CRONOGRAMA','V2_AVALIACAO_ELETRONICA',
    'V2_MODELOS_BILHETES','V2_REGISTROS_DOCENTES','V2_RESULTADOS',
    'V2_AUDITORIA','V2_ACESSOS','V2_DATASHOW'
  ].map(nome => {
    const sh = ss.getSheetByName(nome);
    if (!sh) return {aba:nome, existe:false};
    const colunas = sh.getLastColumn();
    return {aba:nome, existe:true, registros:Math.max(0,sh.getLastRow()-1),
      cabecalhos:colunas?sh.getRange(1,1,1,colunas).getDisplayValues()[0]:[]};
  });
  console.log(JSON.stringify({
    bancoConfigurado:!!id, bancoCorrespondeAPlanilha:!!id && id===ss.getId(),
    gatewayConfigurado:!!props.getProperty('V2_GATEWAY_SECRET'), abas
  }, null, 2));
}
