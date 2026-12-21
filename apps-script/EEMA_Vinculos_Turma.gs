/** Deliberações de matrícula atual; histórico do Datashow permanece intocado.
 * Somente o RPC institucional chama as funções de escrita sob ScriptLock.
 */
const EEMA_VINC_HEADERS=['Ano','EstudanteID','TurmaHistorica','TurmaAnterior','TurmaAtual','EvidenciaJSON','ConfirmadoEm','ConfirmadoPor'];
function v2VinculosLer_(ss,ano){
 const sh=ss.getSheetByName('V2_VINCULOS_TURMA'),map=new Map();if(!sh)return map;
 v2ResHeaders_(ss,'V2_VINCULOS_TURMA',EEMA_VINC_HEADERS);
 for(const r of sh.getDataRange().getDisplayValues().slice(1)){
  if(String(r[0])!==ano)continue;
  const id=String(r[1]),origem=v2Norm_(r[2]),anterior=v2Norm_(r[3]),atual=v2Norm_(r[4]),ant=map.get(id);
  if(!id||!origem||!anterior||!atual||!r[5]||!r[6]||!r[7]||(ant?(ant.origem!==origem||ant.atual!==anterior):origem!==anterior))throw Error('VINCULO_TURMA_INVALIDO');
  map.set(id,{origem,atual,evidencia:r[5]});
 }
 return map;
}
function v2ConferirVinculos_(ss,a,d){
 const ano=v2HomologacaoAno_(d);if(a.perfil!=='ESPECIALISTA'||!v2ResultadosAtivos_())throw Error('ACESSO_NEGADO');
 if(!Array.isArray(d.decisoes)||!d.decisoes.length||d.decisoes.length>1000)throw Error('REGISTRO_INVALIDO');
 const mat=v2ResMatriculas_(ss,ano,a.turmas),alunos=Object.entries(mat).flatMap(([turma,lista])=>lista.map(x=>({...x,turma}))),idx=v2ResIndice_(ss,ano);
 const registrados=new Set([...idx.map.keys()].map(k=>JSON.parse(k)[2]));
 const controles=v2Linhas_(ss,'V2_CONTROLE_CONSELHO'),finalizadas=new Set(controles.filter(r=>String(r[0])===ano&&r[3]==='FINALIZADO').map(r=>v2Norm_(r[1])));
 const linhas=[],confirmados=[],falhas=[],vistos=new Set(),agora=new Date().toISOString();
 for(const x of d.decisoes){
  const id=String(x?.id||'');try{
   const al=alunos.find(z=>z.id===id),anterior=v2Norm_(x?.anterior),dest=v2Norm_(x?.destino),evidencia=String(x?.evidencia||'');
   if(!al||vistos.has(id)||!a.turmas.includes(dest)||!a.turmas.includes(anterior)||alunos.filter(z=>z.nome===al.nome).length!==1)throw Error('ESTUDANTE_INVALIDO');
   vistos.add(id);
   if(!evidencia||evidencia.length>4000)throw Error('REGISTRO_INVALIDO');
   if(al.turma===dest&&al.vinculoEvidencia===evidencia){confirmados.push(id);continue}
   if(al.turma!==anterior)throw Error('CONFLITO_REVISAO');
   if(dest!==anterior&&(registrados.has(id)||finalizadas.has(anterior)||finalizadas.has(dest)))throw Error('VINCULO_COM_RESULTADO');
   linhas.push([ano,id,al.origemTurma||anterior,anterior,dest,evidencia,agora,a.email]);confirmados.push(id);
  }catch(e){falhas.push({id,codigo:['ESTUDANTE_INVALIDO','REGISTRO_INVALIDO','CONFLITO_REVISAO','VINCULO_COM_RESULTADO'].includes(e.message)?e.message:'ERRO_SERVIDOR'})}
 }
 if(linhas.length){
  let sh=ss.getSheetByName('V2_VINCULOS_TURMA');
  if(!sh){sh=ss.insertSheet('V2_VINCULOS_TURMA');sh.getRange(1,1,1,EEMA_VINC_HEADERS.length).setValues([EEMA_VINC_HEADERS]);sh.setFrozenRows(1)}
  v2ResHeaders_(ss,'V2_VINCULOS_TURMA',EEMA_VINC_HEADERS);
  const start=sh.getLastRow()+1,need=start+linhas.length-1-sh.getMaxRows();if(need>0)sh.insertRowsAfter(sh.getMaxRows(),need);
  sh.getRange(start,1,linhas.length,EEMA_VINC_HEADERS.length).setValues(linhas);SpreadsheetApp.flush();
 }
 return {confirmados,falhas};
}
