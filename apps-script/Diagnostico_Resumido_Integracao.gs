/**
 * Executar no editor da planilha. SOMENTE LEITURA, sem criar/editar abas.
 * Não revela nomes, identificadores, notas, valores JSON ou segredos.
 * Produz uma linha curta de log por categoria para evitar truncamento.
 */
function diagnosticoResumidoIntegracaoEEMA() {
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  const rows=n=>{const s=ss.getSheetByName(n);return s&&s.getLastRow()>1?s.getDataRange().getDisplayValues().slice(1):[]};
  const canon=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'');
  const nomeChaves=['NOME','NOMEESTUDANTE','NOMEALUNO','ESTUDANTE','ALUNO','NOMECOMPLETO'];
  const idChaves=['ID','ESTUDANTEID','ALUNOID','IDESTUDANTE','IDALUNO','MATRICULA','CODIGOALUNO','CODIGO','IDMATRICULA'];
  const listaChaves=['ALUNOS','ESTUDANTES','MATRICULAS','LISTA','DADOSALUNOS','DADOS'];
  const camposPermitidos=new Set([...nomeChaves,...idChaves,...listaChaves,'NUMERO','NUM','N','NUMCHAMADA','NUMEROCHAMADA','CHAMADA','TURMA','ANO','ANOLETIVO','STATUS','SITUACAO','ATIVO','DISCIPLINA','ATENCAO','CONVERSA','INTERESSE','PARTICIPACAO','APRENDIZAGEM','ORGANIZACAO','ATIVIDADESSALA','TAREFACASA','PRESENCA','CARACTERISTICA','OBSERVACOES','OUTRASSITUACOES','ACOESESCOLA','ACOESFAMILIA','CRITERIOS','CONCLUSAO','CONCLUSAOGERAL','PARECER','ENCAMINHAMENTOS','AVALIACAO']);
  const anoSeguro=x=>/^20\d{2}$/.test(String(x).trim())?String(x).trim():'ANO_NAO_RECONHECIDO';
  const triSeguro=x=>{const n=String(x||'').match(/^[123](?:[º°o])?\s*(?:trimestre)?$/i);return n?n[0][0]+'T':'ETAPA_NAO_RECONHECIDA'};
  const inc=(o,k,n=1)=>o[k]=(o[k]||0)+n;
  const log=(nome,obj)=>console.log(nome+' '+JSON.stringify(obj));
  function resumoJSON(aba,col,periodo){
    const formas={},periodos={},chaves=new Set(),internas=new Set();let validos=0,invalidos=0,objetos=0,comNome=0,comId=0,semNome=0,outras=0;
    function info(o){
      if(!o||typeof o!=='object'||Array.isArray(o))return;
      objetos++;const ks=Object.keys(o).map(canon);ks.forEach(k=>{if(camposPermitidos.has(k))internas.add(k);else outras++});
      if(ks.some(k=>nomeChaves.includes(k)))comNome++;else semNome++;
      if(ks.some(k=>idChaves.includes(k)))comId++
    }
    for(const r of rows(aba)){
      inc(periodos,periodo(r));let v;
      try{v=JSON.parse(r[col]);validos++}catch{invalidos++;continue}
      if(Array.isArray(v)){inc(formas,'ARRAY');v.forEach(info)}
      else if(v&&typeof v==='object'){
        const ks=Object.keys(v);ks.forEach(k=>{if(camposPermitidos.has(canon(k)))chaves.add(canon(k))});
        let lista=false;for(const k of ks)if(listaChaves.includes(canon(k))&&Array.isArray(v[k])){inc(formas,'OBJETO_COM_LISTA');v[k].forEach(info);lista=true;break}
        if(!lista){inc(formas,'OBJETO');info(v)}
      }else inc(formas,'PRIMITIVO')
    }
    log(aba,{periodos,formas,validos,invalidos,objetos,comNome,comId,semNome,campos:[...chaves].sort(),camposInternos:[...internas].sort(),outrosCampos:outras})
  }
  resumoJSON('BASE_ESTUDANTES',3,r=>anoSeguro(r[1]));
  resumoJSON('V2_DATASHOW',4,r=>anoSeguro(r[0])+'|'+triSeguro(r[2]));
  const controles={};for(const r of rows('V2_CONTROLE_CONSELHO'))inc(controles,anoSeguro(r[0])+'|'+triSeguro(r[2]));log('CONTROLES',controles);
  const ultimos={};for(const r of rows('AVALIACOES_CONSELHO'))inc(ultimos,anoSeguro(r[1])+'|'+triSeguro(r[2]));log('HISTORICO_CONSELHO',ultimos);
  const seguros=new Set(['APROVADO','APROVADA','APROVADOA','APROVACAODIRETA','APROVADODIRETO','APROVADADIRETA','REPROVADO','REPROVADA','REPROVADOA','RECUPERACAO','REC','RECUPERACAOTRIMESTRAL','ESTUDOSINDEPENDENTES','EI','PROGRESSAOPARCIAL','PP','APROVADOCOMPROGRESSAOPARCIAL','APROVADOACOMPROGRESSAOPARCIAL','APROVADOPELOCONSELHO','APROVADOAPELOCONSELHO','REPROVADOPELOCONSELHO','NAOCONFERIDO','PENDENTE','EMRECUPERACAO','SEMRESULTADO','SATISFATORIO','INSATISFATORIO','AP','REP','PROVA','APROVADOCOMDEPENDENCIA']);
  function rotulo(v){const k=canon(v);return !k?'VAZIO':seguros.has(k)?k:'OUTRO_NAO_EXIBIDO'}
  const etapasRT={},sitRT={};for(const r of rows('RESULTADOS_TRIMESTRAIS')){inc(etapasRT,triSeguro(r[2]));for(const x of r.slice(4,13))inc(sitRT,rotulo(x))}
  log('RESULTADOS_TRIMESTRAIS',{etapas:etapasRT,situacoes:sitRT});
  const etapasP={},tipoP={};for(const r of rows('PONTOS_DED')){inc(etapasP,triSeguro(r[1]));for(const x of r.slice(3,12))inc(tipoP,!String(x).trim()?'VAZIO':/^\d+(?:[.,]\d+)?$/.test(String(x).trim())?'NUMERICO':'OUTRO')}
  log('PONTOS_DED',{etapas:etapasP,tipos:tipoP});
  const sitF={};let pp=0;for(const r of rows('RESULTADOS_FINAIS')){inc(sitF,rotulo(r[3]));if(String(r[4]||'').trim())pp++}
  log('RESULTADOS_FINAIS',{situacoes:sitF,comCampoProgressaoPreenchido:pp});
}
