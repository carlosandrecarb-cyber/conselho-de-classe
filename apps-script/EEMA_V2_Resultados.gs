/** Resultados integrados — somente cópia de homologação. Usa V2_RESULTADOS.
 * Cada nova revisão contém um bloco completo de nove componentes. As revisões
 * anteriores permanecem no banco; o registro em branco/legado não é migrado.
 */
const EEMA_RES_HEADERS=['Ano','Turma','EstudanteID','Componente','Etapa','Situacao','Confirmado','Revisao','AtualizadoEm','AtualizadoPor','NotaOriginal','NotaConselho','SituacaoOriginal','DecisaoConselho','Justificativa','Origem','ReferenciaFonte','OperacaoID','RegistroJSON'];
const EEMA_MAT_HEADERS=['Ano','Turma','EstudanteID','Estudante','Fonte'];
function v2ResultadosAtivos_(){return PropertiesService.getScriptProperties().getProperty('V2_RESULTADOS_HABILITADOS')==='SIM'}
function v2ResChave_(ano,t,id,e){return JSON.stringify([String(ano),t,id,e])}
function v2ResHeaders_(ss,n,h){const s=ss.getSheetByName(n);if(!s||s.getLastColumn()<h.length||s.getRange(1,1,1,h.length).getDisplayValues()[0].some((x,i)=>x!==h[i]))throw Error('ESTRUTURA_RESULTADOS_DIVERGENTE');return s}
function v2ResMatriculas_(ss,ano,turmas){
 const sh=v2ResHeaders_(ss,'V2_MATRICULAS_INTEGRADAS',EEMA_MAT_HEADERS),out=Object.create(null),ids=new Set(),nomes=new Set();
 for(const r of sh.getDataRange().getDisplayValues().slice(1)){
  if(String(r[0])!==ano)continue;
  const t=v2Norm_(r[1]),id=String(r[2]),nome=v2Norm_(r[3]),k=JSON.stringify([t,nome]);
  if(!t||!nome||!id||ids.has(id)||nomes.has(k))throw Error('MATRICULA_DUPLICADA');
  ids.add(id);nomes.add(k);if(turmas.includes(t))(out[t]||(out[t]=[])).push({nome,id,numero:'',historico:true});
 }
 return out
}
function v2ResIndice_(ss,ano){
 const sh=v2ResHeaders_(ss,'V2_RESULTADOS',EEMA_RES_HEADERS),map=new Map(),ops=new Map(),grupos=new Map(),revs=new Set();
 for(const r of sh.getDataRange().getDisplayValues().slice(1)){
  if(String(r[0])!==ano)continue;
  const k=v2ResChave_(ano,r[1],r[2],r[4]),rev=Number(r[7]),op=r[17],g=JSON.stringify([k,rev,op]);
  if(!op||!Number.isInteger(rev)||rev<1||!EEMAResultados.ET.includes(r[4])||!EEMAResultados.C.includes(r[3]))throw Error('REGISTRO_RESULTADO_INVALIDO');
  const a=grupos.get(g)||[];a.push(r);grupos.set(g,a);
 }
 for(const rows of grupos.values()){
  const r=rows[0],k=v2ResChave_(ano,r[1],r[2],r[4]),rev=Number(r[7]),op=r[17];
  if(rows.length!==9||new Set(rows.map(x=>x[3])).size!==9||rows.filter(x=>x[18]).length!==1||rows.some(x=>x[9]!==r[9]))throw Error('REVISAO_RESULTADO_INCOMPLETA');
  let envelope;try{envelope=JSON.parse(rows.find(x=>x[18])[18])}catch(e){throw Error('REGISTRO_RESULTADO_INVALIDO')}
  if(!envelope||!envelope.registro||!Array.isArray(envelope.mudancas))throw Error('REGISTRO_RESULTADO_INVALIDO');
  const rk=JSON.stringify([k,rev]);if(revs.has(rk))throw Error('REGISTRO_RESULTADO_INVALIDO');revs.add(rk);
  const item={rev,op,autor:r[9],r:envelope.registro,mudancas:envelope.mudancas};
  const ant=map.get(k);if(ant&&ant.rev===rev)throw Error('REGISTRO_RESULTADO_INVALIDO');
  if(!ant||rev>ant.rev)map.set(k,item);
  if(ops.has(op))throw Error('REGISTRO_RESULTADO_INVALIDO');ops.set(op,{...item,k});
 }
 return {sh,map,ops}
}
function v2ResContexto_(ss,a,d){
 const out=v2ContextoIntegrado_(ss,a,d);
 if(!v2ResultadosAtivos_())return out;
 const ano=String(d.ano),mat=v2ResMatriculas_(ss,ano,a.turmas),idx=v2ResIndice_(ss,ano);
 out.estudantes=mat;out.turmas=Object.keys(mat).sort();
 const concluido=new Set(v2Linhas_(ss,'V2_AUDITORIA').filter(r=>r[2]==='SALVAR_RESULTADO_CONCLUIDO').map(r=>JSON.stringify([r[4],Number(r[5]),r[6]])));
 for(const [k,i] of idx.map)if(!concluido.has(JSON.stringify([k,i.rev,i.op])))throw Error('AUDITORIA_PENDENTE');
 out.modulos.push('RESULTADOS');out.resultadoFinalDisponivel=true;out.resultadosEditaveis=true;out.revisoesResultados={};out.registrosResultados={};out.resultadosFinais={};out.resultadosTrimestrais={};out.pontos={};
 for(const [t,alunos] of Object.entries(mat))for(const aluno of alunos)for(const e of EEMAResultados.ET){
  const k=v2ResChave_(ano,t,aluno.id,e),item=idx.map.get(k);if(!item)continue;
  const r=EEMAResultados.visao(item.r,e),ck=t+'|'+aluno.nome+'|'+e;
  out.revisoesResultados[ck]=item.rev;out.registrosResultados[ck]=r;
  const p=out.pontos[t+'_'+e]||(out.pontos[t+'_'+e]={});p[aluno.nome]=Object.fromEntries(EEMAResultados.C.map(c=>[c,r.componentes[c].nota]));
  if(e==='FINAL'){(out.resultadosFinais[t]||(out.resultadosFinais[t]={}))[aluno.nome]=r}
  else (out.resultadosTrimestrais[t+'_'+e]||(out.resultadosTrimestrais[t+'_'+e]={}))[aluno.nome]=Object.fromEntries(EEMAResultados.C.map(c=>[c,r.componentes[c].situacao]));
 }
 return out
}
// Chamado sob o ScriptLock pelo servidor protegido.
function v2SalvarResultadosLote_(ss,a,d){
 const ano=v2HomologacaoAno_(d);if(a.perfil!=='ESPECIALISTA'||!v2ResultadosAtivos_())throw Error('ACESSO_NEGADO');
 const ops=d.operacoes;if(!Array.isArray(ops)||!ops.length||ops.length>10)throw Error('REGISTRO_INVALIDO');
 const mat=v2ResMatriculas_(ss,ano,a.turmas),idx=v2ResIndice_(ss,ano),audit=ss.getSheetByName('V2_AUDITORIA'),ctrl=v2Linhas_(ss,'V2_CONTROLE_CONSELHO'),eventos=v2Linhas_(ss,'V2_AUDITORIA');
 if(!audit)throw Error('ABA_AUSENTE');
 const confirmados=[],revisoes={},falhas=[],rows=[],audits=[],fim=[],vistos=new Set();
 const agora=new Date().toISOString();
 for(const op of ops){
  const id=String(op?.id||'');try{
   if(!/^[\w.-]{1,150}$/.test(id)||vistos.has(id)||op.funcao!=='salvarResultado'||String(op.ano)!==ano)throw Error('REGISTRO_INVALIDO');vistos.add(id);
   const x=op.dados||{},t=v2Norm_(x.turma),e=String(x.trimestre),n=v2Norm_(x.estudante);
   if(!a.turmas.includes(t)||!EEMAResultados.ET.includes(e))throw Error('PERIODO_INVALIDO');
   if(ctrl.some(r=>String(r[0])===ano&&v2Norm_(r[1])===t&&r[2]===e&&r[3]==='FINALIZADO'))throw Error('CONSELHO_FINALIZADO');
   const aluno=(mat[t]||[]).filter(z=>z.nome===n);if(aluno.length!==1)throw Error('ESTUDANTE_INVALIDO');
   const k=v2ResChave_(ano,t,aluno[0].id,e),chave=t+'|'+n+'|'+e,ant=idx.map.get(k),rev=ant?.rev||0,exist=idx.ops.get(id);
   if(exist){
    if(exist.k!==k||exist.autor!==a.email||exist.rev!==op.revisao+1||JSON.stringify(exist.mudancas)!==JSON.stringify(x.mudancas))throw Error('CONFLITO_REVISAO');
    if(!eventos.some(r=>r[2]==='SALVAR_RESULTADO_CONCLUIDO'&&r[4]===k&&Number(r[5])===exist.rev&&r[6]===id))fim.push([agora,a.email,'SALVAR_RESULTADO_CONCLUIDO','RESULTADO',k,exist.rev,id,'','']);
    confirmados.push(id);revisoes[id]={chave,revisao:exist.rev};continue
   }
   if(!Number.isInteger(op.revisao)||op.revisao!==rev)throw Error('CONFLITO_REVISAO');
   if(!Array.isArray(x.mudancas))throw Error('REGISTRO_INVALIDO');
   for(const m of x.mudancas){if(m?.tipo==='importar_cruzado'&&Array.isArray(m.periodos)&&m.periodos.some(p=>Array.isArray(p?.origens)&&p.origens.some(o=>v2Norm_(o?.aba)!==t))&&(m.cruzado!==true||m.vinculoConferido!==true))throw Error('VINCULO_NAO_CONFERIDO')}
   const r=EEMAResultados.aplicar(ant?.r||{},e,x.mudancas),novo=rev+1,json=JSON.stringify({registro:r,mudancas:x.mudancas});
   if(json.length>40000)throw Error('REGISTRO_INVALIDO');
   for(const c of EEMAResultados.C){const i=r.componentes[c];rows.push([ano,t,aluno[0].id,c,e,i.situacao,i.situacao===EEMAResultados.PEND?'NAO':'SIM',novo,agora,a.email,i.notaOriginal??'',i.notaConselho??'',i.situacaoOriginal||'',i.decisaoConselho||'',r.justificativaFinal?"'"+r.justificativaFinal:'',i.origem||'CONSELHO',i.referenciasFonte?JSON.stringify(i.referenciasFonte):'',id,c===EEMAResultados.C[0]?json:''])}
   audits.push([agora,a.email,'SALVAR_RESULTADO_INICIADO','RESULTADO',k,novo,id,ant?JSON.stringify(ant.r):'',JSON.stringify(r)]);
   fim.push([agora,a.email,'SALVAR_RESULTADO_CONCLUIDO','RESULTADO',k,novo,id,'','']);
   idx.map.set(k,{rev:novo,r});idx.ops.set(id,{k,rev:novo,r,autor:a.email,mudancas:x.mudancas});confirmados.push(id);revisoes[id]={chave,revisao:novo};
  }catch(err){falhas.push({id,codigo:['CONFLITO_REVISAO','REGISTRO_INVALIDO','NOTA_INVALIDA','DECISAO_INVALIDA','COMPONENTE_INVALIDO','VINCULO_NAO_CONFERIDO','PERIODO_INVALIDO','CONSELHO_FINALIZADO','ESTUDANTE_INVALIDO'].includes(err.message)?err.message:'ERRO_SERVIDOR'})}
 }
 const append=(sh,rs)=>{if(rs.length){const start=sh.getLastRow()+1,need=start+rs.length-1-sh.getMaxRows();if(need>0)sh.insertRowsAfter(sh.getMaxRows(),need);sh.getRange(start,1,rs.length,rs[0].length).setValues(rs)}};
 append(audit,audits);append(idx.sh,rows);SpreadsheetApp.flush();append(audit,fim);SpreadsheetApp.flush();
 return {confirmados,revisoes,falhas}
}
/** Ativação SOMENTE da cópia. Cria identificadores para a lista HISTÓRICA,
 * sem confundi-la com cadastro ativo. Não importa os 27 resultados legados.
 * Exige execução de prepararIntegracaoEEMA antes, na cópia isolada.
 */
function prepararResultadosNaCopiaEEMA(){
 const ss=SpreadsheetApp.getActiveSpreadsheet(),p=PropertiesService.getScriptProperties();
 if(!ss||ss.getName()!=='EEMA - HOMOLOGACAO'||p.getProperty('V2_PLANILHA_ID')!==ss.getId()||p.getProperty('V2_HOMOLOGACAO')!=='SIM')throw Error('BANCO_INCORRETO');
 const lock=LockService.getScriptLock();lock.waitLock(20000);
 try{
  const ano=p.getProperty('V2_ANO_BASE'),rs=ss.getSheetByName('V2_RESULTADOS');
  if(!rs||rs.getLastColumn()<10||rs.getRange(1,1,1,10).getDisplayValues()[0].some((x,i)=>x!==EEMA_RES_HEADERS[i]))throw Error('ESTRUTURA_RESULTADOS_DIVERGENTE');
  if(rs.getLastColumn()===10&&rs.getLastRow()===1){if(rs.getMaxColumns()<EEMA_RES_HEADERS.length)rs.insertColumnsAfter(rs.getMaxColumns(),EEMA_RES_HEADERS.length-rs.getMaxColumns());rs.getRange(1,11,1,EEMA_RES_HEADERS.length-10).setValues([EEMA_RES_HEADERS.slice(10)])}else v2ResHeaders_(ss,'V2_RESULTADOS',EEMA_RES_HEADERS);
  v2ResHeaders_(ss,'V2_AUDITORIA',['DataHora','Autor','Operacao','Entidade','Chave','Revisao','Motivo','AnteriorJSON','NovoJSON']);
  const turmas=[...new Set(v2Linhas_(ss,'V2_DATASHOW').filter(r=>String(r[0])===ano).map(r=>v2Norm_(r[1])))],hist=v2MatriculasHistorico_(ss,ano,turmas);
  let mat=ss.getSheetByName('V2_MATRICULAS_INTEGRADAS');
  if(!mat){mat=ss.insertSheet('V2_MATRICULAS_INTEGRADAS');mat.getRange(1,1,1,5).setValues([EEMA_MAT_HEADERS]);const rows=Object.entries(hist).flatMap(([t,list])=>list.map(a=>[ano,t,Utilities.getUuid(),/^[=+\-@]/.test(a.nome)?"'"+a.nome:a.nome,'HISTORICO_DATASHOW_HOMOLOGACAO']));mat.getRange(2,1,rows.length,5).setValues(rows);}
  const valid=v2ResMatriculas_(ss,ano,turmas);for(const [t,list] of Object.entries(hist)){const n=new Set((valid[t]||[]).map(a=>a.nome));if(n.size!==list.length||list.some(a=>!n.has(a.nome)))throw Error('MATRICULA_DIVERGENTE')}
  v2ResIndice_(ss,ano);SpreadsheetApp.flush();p.setProperty('V2_RESULTADOS_HABILITADOS','SIM');
  console.log('RESULTADOS HABILITADOS SOMENTE NA COPIA; nenhum resultado legado importado.')
 }finally{lock.releaseLock()}
}
