/**
 * PLANO DE LEITURA — NÃO GRAVA, NÃO MIGRA, NÃO CALCULA APROVAÇÃO.
 * Requer EEMA_V2_Matriculas.gs. Os três legados não possuem ano;
 * não aproveitar a data da importação como ano letivo.
 * Validar V2_ANO_LEGADO_RESULTADOS manualmente após a confirmação da escola,
 * somente na CÓPIA DE HOMOLOGAÇÃO. Não expor esta função pela API.
 */
const EEMA_V2_COMPONENTES_RESULTADO=['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'];
const EEMA_V2_CABECALHO_RESULTADO=['Ano','Turma','EstudanteID','Componente','Etapa','Situacao','Confirmado','Revisao','AtualizadoEm','AtualizadoPor'];
// Colunas propostas (a instalar após validação, NÃO por este arquivo).
const EEMA_V2_CABECALHO_RESULTADO_NOVO=['NotaOriginal','NotaConselho','SituacaoOriginal','DecisaoConselho','Justificativa','Origem','ReferenciaFonte'];
function v2EtapaLegada_(v){
  const k=v2MatriculaChave_(v);
  if(['1','1TRIMESTRE','1T'].includes(k))return '1º Trimestre';
  if(['2','2TRIMESTRE','2T'].includes(k))return '2º Trimestre';
  if(['3','3TRIMESTRE','3T'].includes(k))return '3º Trimestre';
  if(['FINAL','RESULTADOFINAL'].includes(k))return 'FINAL';
  if(['EI','ESTUDOSINDEPENDENTES'].includes(k))return 'Estudos Independentes';
  return '';
}
function v2NotaLegada_(v){
  const s=String(v??'').trim();if(!s)return {valor:null,ausente:true};
  if(!/^\d+(?:[.,]\d+)?$/.test(s))return {valor:null,invalida:true};
  const n=Number(s.replace(',','.'));return Number.isFinite(n)&&n>=0&&n<=100?{valor:n}:{valor:null,invalida:true}
}
function v2CabecalhoConferir_(ss,n,esperados){
  const sh=ss.getSheetByName(n);if(!sh||sh.getLastColumn()<esperados.length)throw Error('CABECALHO_RESULTADO_DIVERGENTE');
  const r=sh.getRange(1,1,1,esperados.length).getDisplayValues()[0];
  if(r.some((x,i)=>String(x).trim()!==esperados[i]))throw Error('CABECALHO_RESULTADO_DIVERGENTE');
}
function v2PlanoResultadosLegados_(ss,ano,turmas){
  ano=String(ano||'');const p=PropertiesService.getScriptProperties();
  if(p.getProperty('V2_HOMOLOGACAO')!=='SIM'||p.getProperty('V2_ANO_LEGADO_RESULTADOS')!==ano||!/^20\d{2}$/.test(ano))throw Error('ANO_LEGADO_NAO_VALIDADO');
  const comps=EEMA_V2_COMPONENTES_RESULTADO;
  v2CabecalhoConferir_(ss,'RESULTADOS_TRIMESTRAIS',['Data_Atualização','Turma','Trimestre','Nome do Estudante',...comps]);
  v2CabecalhoConferir_(ss,'PONTOS_DED',['Turma','Trimestre','Estudante',...comps]);
  v2CabecalhoConferir_(ss,'RESULTADOS_FINAIS',['Data_Atualização','Turma','Nome do Estudante','Situação Final','Progressões Parciais']);
  v2CabecalhoConferir_(ss,'V2_RESULTADOS',EEMA_V2_CABECALHO_RESULTADO);
  const alunos=v2MatriculasIntegradas_(ss,ano,turmas),idx=new Map(),map=new Map();
  const resumo={ano,linhas:{trimestrais:0,pontos:0,finais:0},linhasAssociadas:0,semMatricula:0,semId:0,etapasDesconhecidas:0,notasInvalidas:0,notasAusentes:0,situacoesAusentes:0,duplicidades:0,linhasV2Existentes:v2Linhas_(ss,'V2_RESULTADOS').length,candidatosComponente:0,geraisPendentesDeConferencia:0,prontoParaMigrar:false};
  Object.entries(alunos).forEach(([t,lista])=>lista.forEach(a=>idx.set(JSON.stringify([t,a.nome]),a)));
  const gerais=[],fontesVistas=new Set();
  function aluno(t,n){
    const a=idx.get(JSON.stringify([t,n]));if(!a){resumo.semMatricula++;return null}
    if(!a.id){resumo.semId++;return null}
    resumo.linhasAssociadas++;return a
  }
  function insere(t,a,etapa,c,tipo,valor,ref){
    const k=JSON.stringify([ano,t,a.id,c,etapa]),f=k+'|'+tipo;
    if(fontesVistas.has(f)){resumo.duplicidades++;return}
    fontesVistas.add(f);
    const reg=map.get(k)||{ano,turma:t,estudanteId:a.id,componente:c,etapa,confirmado:false,notaOriginal:null,situacaoOriginal:'',referencias:{}};
    // Preservar separadamente nota e situação recebidas da origem.
    if(tipo==='nota')reg.notaOriginal=valor;else reg.situacaoOriginal=valor;
    reg.referencias[tipo]=ref;map.set(k,reg);
  }
  v2Linhas_(ss,'RESULTADOS_TRIMESTRAIS').forEach((r,i)=>{
    resumo.linhas.trimestrais++;const t=v2Norm_(r[1]),a=aluno(t,v2Norm_(r[3])),etapa=v2EtapaLegada_(r[2]);if(!etapa)resumo.etapasDesconhecidas++;if(!a||!etapa)return;
    comps.forEach((c,j)=>{const v=String(r[4+j]??'').trim();if(!v){resumo.situacoesAusentes++;return}insere(t,a,etapa,c,'situacao',v,'RESULTADOS_TRIMESTRAIS!'+(i+2))})
  });
  v2Linhas_(ss,'PONTOS_DED').forEach((r,i)=>{
    resumo.linhas.pontos++;const t=v2Norm_(r[0]),a=aluno(t,v2Norm_(r[2])),etapa=v2EtapaLegada_(r[1]);if(!etapa)resumo.etapasDesconhecidas++;if(!a||!etapa)return;
    comps.forEach((c,j)=>{const n=v2NotaLegada_(r[3+j]);if(n.ausente){resumo.notasAusentes++;return}if(n.invalida){resumo.notasInvalidas++;return}insere(t,a,etapa,c,'nota',n.valor,'PONTOS_DED!'+(i+2))})
  });
  const geraisVistos=new Set();
  v2Linhas_(ss,'RESULTADOS_FINAIS').forEach((r,i)=>{
    resumo.linhas.finais++;const t=v2Norm_(r[1]),a=aluno(t,v2Norm_(r[2]));if(!a)return;
    const k=JSON.stringify([ano,t,a.id]);if(geraisVistos.has(k)){resumo.duplicidades++;return}geraisVistos.add(k);
    // Não converter a situação geral em aprovações por disciplina nem deduzir
    // progressões do texto livre. Conferência com a escola é obrigatória.
    gerais.push({ano,turma:t,estudanteId:a.id,situacaoOriginal:String(r[3]??''),progressaoOriginal:String(r[4]??''),referencia:'RESULTADOS_FINAIS!'+(i+2),confirmado:false})
  });
  resumo.candidatosComponente=map.size;resumo.geraisPendentesDeConferencia=gerais.length;
  return {resumo,candidatosPrivados:[...map.values()],geraisPrivados:gerais}
}
