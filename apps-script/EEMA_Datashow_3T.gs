/** Registro qualitativo do 3º trimestre. Histórico do 2º permanece intocado. */
const EEMA_QUAL_HEADERS=['Ano','Turma','Trimestre','Estudante','RegistroJSON','LinhaLegada','DataLegada','QuantidadeLancamentos','Estado','Revisao','MigradoEm'];
const EEMA_QUAL_CAMPOS=['disciplina','atencao','conversa','interesse','participacao','aprendizagem','organizacao','atividades_sala','tarefa_casa','presenca','caracteristica','observacoes','outras_situacoes','acoes_escola','acoes_familia'];
const EEMA_QUAL_TRI='3º Trimestre',EEMA_QUAL_ORIGEM='2º Trimestre';
function v2QualAcoes_(registro){
 const r={...registro};
 const criterios=r.criterios||{convivencia:r.disciplina,atencao:r.atencao,conversa:r.conversa,interesse:r.interesse,participacao:r.participacao,aprendizagem:r.aprendizagem,organizacao:r.organizacao,ativ_sala:r.atividades_sala,tarefas_casa:r.tarefa_casa,frequencia:r.presenca};
  const ESCOLA = ['Reforçar os combinados da turma.','Orientar o estudante individualmente.','Reforçar positivamente os avanços.','Propor atividades de reforço.','Realizar agrupamentos temporários','Propor atividades diferenciadas.','Organizar o mapeamento na sala','Criar oportunidades de participação.','Orientar sobre rotina de estudos.','Orientar o estudante sobre planejamento e organização.','Acompanhar a frequência escolar.','Agendar reunião com a família para acompanhamento.'];
  const FAMILIA = ['Acompanhar a organização dos materiais.','Estabelecer rotina para realização das tarefas de casa','Não deixar o filho faltar sem justificativa','Acompanhar os cadernos do filho','Visitar a escola de vez em quando','Fortalecer hábitos de estudos em casa','Incentivar a leitura em casa','Verificar sempre o uniforme escolar'];
  const CRITERIOS = [
    ['convivencia','Convivência','Convive bem com todos','Às vezes precisa de orientação para conviver bem','Tem dificuldade de convivência'],
    ['atencao','Atenção','Mantém a atenção','Às vezes se distrai','Distrai-se com frequência'],
    ['conversa','Conversa','A conversa não atrapalha as aulas','A conversa às vezes atrapalha as aulas','A conversa atrapalha as aulas com frequência'],
    ['interesse','Interesse','Demonstra interesse nas aulas','Às vezes demonstra interesse nas aulas','Demonstra pouco interesse nas aulas'],
    ['participacao','Participação','Participa das aulas','Participa das aulas quando incentivado','Participa pouco das aulas'],
    ['aprendizagem','Aprendizagem','Aprende conforme o esperado','Aprende com a ajuda','Apresenta dificuldades na aprendizagem'],
    ['organizacao','Organização','É organizado','Às vezes precisa de lembretes para se organizar','Tem dificuldade para se organizar'],
    ['ativ_sala','Atividades em sala','Realiza as atividades em sala','Realiza parte das atividades em sala','Deixa as atividades sem fazer em sala'],
    ['tarefas_casa','Tarefas de casa','Faz as tarefas de casa regularmente','Às vezes faz as tarefas de casa','Raramente faz as tarefas de casa'],
    ['frequencia','Frequência','Comparece regularmente às aulas','Tem algumas faltas','Tem muitas faltas']
  ];
  const norm = x=>String(x??'').trim().toUpperCase().replace(/\s+/g,' ');
  const limpa=x=>String(x??'').replace(/🟢|🟡|🔴/g,'').trim();
  function nivel(id,valor){const c=CRITERIOS.find(x=>x[0]===id);if(!c||!valor)return -1;
    const v=limpa(valor);const i=c.slice(2).findIndex(x=>norm(x)===norm(v));
    if(i>=0)return i;return String(valor).startsWith('🟢')?0:String(valor).startsWith('🟡')?1:String(valor).startsWith('🔴')?2:-1}
  function familia(criterios){
    const n={};CRITERIOS.forEach(([k])=>n[k]=nivel(k,criterios?.[k]));
    const x=new Set();if(n.organizacao>0)x.add(0);if(n.tarefas_casa>0||n.ativ_sala>0)x.add(1);if(n.frequencia>0)x.add(2);
    if(n.ativ_sala>0||n.aprendizagem>0)x.add(3);if(Object.values(n).some(v=>v===2))x.add(4);
    if(['convivencia','atencao','interesse','participacao','aprendizagem','ativ_sala','tarefas_casa'].some(k=>n[k]>0))x.add(5);
    return FAMILIA.filter((_,i)=>x.has(i))
  }
 r.acoes_escola=ESCOLA.join('; ');r.acoes_familia=familia(criterios).join('; ');delete r.familiaManualIncluidas;delete r.familiaManualExcluidas;
 return r;
}
function v2QualBanco_(ss,a,d){
 const ano=v2HomologacaoAno_(d);if(a.perfil!=='ESPECIALISTA'||!v2ResultadosAtivos_())throw Error('ACESSO_NEGADO');
 const sh=v2ResHeaders_(ss,'V2_DATASHOW',EEMA_QUAL_HEADERS),audit=ss.getSheetByName('V2_AUDITORIA');
 if(!audit)throw Error('ABA_AUSENTE');
 const mat=v2ResMatriculas_(ss,ano,a.turmas),ctrl=v2Linhas_(ss,'V2_CONTROLE_CONSELHO'),aud=v2Linhas_(ss,'V2_AUDITORIA'),map=new Map();
 const rows=sh.getDataRange().getDisplayValues();
 for(let i=1;i<rows.length;i++){const r=rows[i];if(String(r[0]).trim()!==ano)continue;
  const k=JSON.stringify([v2Norm_(r[1]),r[2],v2Norm_(r[3])]);if(map.has(k))throw Error('REGISTRO_DUPLICADO');
  let registro;try{registro=JSON.parse(r[4])}catch(e){throw Error('REGISTRO_INVALIDO')}
  const rev=Number(r[9]);if(!registro||typeof registro!=='object'||Array.isArray(registro)||!Number.isInteger(rev)||rev<1)throw Error('REGISTRO_INVALIDO');
  map.set(k,{row:r,registro,rev,pos:i+1,turma:v2Norm_(r[1])});
 }
 return {ano,sh,audit,mat,ctrl,aud,map};
}
function v2QualItem_(b,t,al,tri){
 const nomes=[...new Set([t,al.origemTurma||t])];
 const arr=nomes.map(x=>b.map.get(JSON.stringify([x,tri,al.nome]))).filter(Boolean);
 if(arr.length>1)throw Error('REGISTRO_DUPLICADO');return arr[0]||null;
}
function v2QualTrava_(b,t){if(b.ctrl.some(r=>String(r[0])===b.ano&&v2Norm_(r[1])===t&&r[2]===EEMA_QUAL_TRI&&r[3]==='FINALIZADO'))throw Error('CONSELHO_FINALIZADO')}
function v2QualAppend_(sh,rows){
 if(!rows.length)return;
 const start=sh.getLastRow()+1,need=start+rows.length-1;
 if(need>sh.getMaxRows())sh.insertRowsAfter(sh.getMaxRows(),need-sh.getMaxRows());
 sh.getRange(start,1,rows.length,rows[0].length).setValues(rows);
}
function v2QualCampos_(x){
 const r={};for(const k of EEMA_QUAL_CAMPOS){if(typeof x[k]!=='string'||x[k].length>4000)throw Error('REGISTRO_INVALIDO');r[k]=x[k]}
 if(JSON.stringify(r).length>40000)throw Error('REGISTRO_INVALIDO');
 return v2QualAcoes_(r);
}
function v2QualChaveAudit_(ano,al){return JSON.stringify([ano,al.id,EEMA_QUAL_TRI])}
function v2QualAudit_(a,estado,chave,rev,id,antes,depois){
 return [new Date().toISOString(),a.email,estado,'DATASHOW_3T',chave,rev,id,antes||'',depois||''];
}
function v2ReplicarDatashow3T_(ss,a,d){
 const b=v2QualBanco_(ss,a,d),t=v2Norm_(d.turma),turmas=t==='TODAS'?Object.keys(b.mat):[t];
 if(!turmas.length||turmas.some(t=>!a.turmas.includes(t)||!Object.prototype.hasOwnProperty.call(b.mat,t)))throw Error('TURMA_NAO_AUTORIZADA');
 const rows=[],ini=[],fim=[],agora=new Date().toISOString();let existentes=0,semOrigem=0,bloqueadas=0;
 for(const t of turmas){
  try{v2QualTrava_(b,t)}catch(e){bloqueadas++;continue}
  for(const al of b.mat[t]){
   if(v2QualItem_(b,t,al,EEMA_QUAL_TRI)){existentes++;continue}
   const src=v2QualItem_(b,t,al,EEMA_QUAL_ORIGEM);if(!src){semOrigem++;continue}
   const json=JSON.stringify(v2QualAcoes_(src.registro));if(json.length>40000)throw Error('REGISTRO_INVALIDO');
   const chave=v2QualChaveAudit_(b.ano,al),id='REPLICAR_'+Utilities.getUuid();
   ini.push(v2QualAudit_(a,'REPLICAR_2T_INICIADO',chave,1,id,src.row[4],json));
   fim.push(v2QualAudit_(a,'REPLICAR_2T_CONCLUIDO',chave,1,id,'',json));
   rows.push([b.ano,t,EEMA_QUAL_TRI,al.nome,json,src.pos,src.row[6],1,'REPLICADO_2T',1,agora]);
  }
 }
 v2QualAppend_(b.audit,ini);SpreadsheetApp.flush();
 v2QualAppend_(b.sh,rows);SpreadsheetApp.flush();
 v2QualAppend_(b.audit,fim);SpreadsheetApp.flush();
 return {copiados:rows.length,existentes,semOrigem,bloqueadas};
}
function v2SalvarDatashow3TLote_(ss,a,d){
 const b=v2QualBanco_(ss,a,d),ops=d.operacoes;
 if(!Array.isArray(ops)||!ops.length||ops.length>10)throw Error('REGISTRO_INVALIDO');
 const confirmados=[],revisoes={},falhas=[],ids=new Set(),alunos=new Set();
 for(const op of ops){
  const id=String(op?.id||'');try{
   if(!/^[\w.-]{1,150}$/.test(id)||ids.has(id)||op.funcao!=='salvarAvaliacao'||String(op.ano)!==b.ano||!Number.isInteger(op.revisao)||op.revisao<0)throw Error('REGISTRO_INVALIDO');ids.add(id);
   const x=op.dados||{},t=v2Norm_(x.turma),n=v2Norm_(x.estudante);
   if(x.trimestre!==EEMA_QUAL_TRI||!a.turmas.includes(t))throw Error('PERIODO_INVALIDO');
   const al=(b.mat[t]||[]).filter(a=>a.nome===n);if(al.length!==1||alunos.has(al[0].id))throw Error('ESTUDANTE_INVALIDO');alunos.add(al[0].id);
   v2QualTrava_(b,t);
   const reg=v2QualCampos_(x),chave=v2QualChaveAudit_(b.ano,al[0]),ck=t+'|'+n+'|'+EEMA_QUAL_TRI;
   const ant=v2QualItem_(b,t,al[0],EEMA_QUAL_TRI),rev=ant?.rev||0,nova=op.revisao+1;
   const eventos=b.aud.filter(r=>r[1]===a.email&&r[3]==='DATASHOW_3T'&&r[4]===chave&&Number(r[5])===nova&&r[6]===id);
   const bate=(row)=>{try{const q=JSON.parse(row[8]);return EEMA_QUAL_CAMPOS.every(k=>q[k]===reg[k])}catch{return false}};
   if(eventos.some(r=>r[2]==='SALVAR_DATASHOW_CONCLUIDO'&&bate(r))){confirmados.push(id);revisoes[id]={chave:ck,revisao:nova};continue}
   if(rev===nova&&ant&&EEMA_QUAL_CAMPOS.every(k=>ant.registro[k]===reg[k])&&eventos.some(r=>r[2]==='SALVAR_DATASHOW_INICIADO'&&bate(r))){
     v2QualAppend_(b.audit,[v2QualAudit_(a,'SALVAR_DATASHOW_CONCLUIDO',chave,nova,id,'',JSON.stringify(ant.registro))]);SpreadsheetApp.flush();
     confirmados.push(id);revisoes[id]={chave:ck,revisao:nova};continue
   }
   if(rev!==op.revisao)throw Error('CONFLITO_REVISAO');
   const novo={...(ant?.registro||{}),...reg};
   // Evitar que um objeto de critérios legado sobreponha os campos já atualizados.
   delete novo.criterios;delete novo.conclusao;delete novo.outrasSituacoes;delete novo.familiaManualIncluidas;delete novo.familiaManualExcluidas;
   const json=JSON.stringify(novo);if(json.length>40000)throw Error('REGISTRO_INVALIDO');
   v2QualAppend_(b.audit,[v2QualAudit_(a,'SALVAR_DATASHOW_INICIADO',chave,nova,id,ant?.row[4],json)]);SpreadsheetApp.flush();
   const row=[b.ano,ant?.turma||t,EEMA_QUAL_TRI,n,json,ant?.row[5]||'',ant?.row[6]||'',Number(ant?.row[7]||0)+1,'EM_ANDAMENTO',nova,new Date().toISOString()];
   if(ant)b.sh.getRange(ant.pos,1,1,row.length).setValues([row]);else v2QualAppend_(b.sh,[row]);
   SpreadsheetApp.flush();
   v2QualAppend_(b.audit,[v2QualAudit_(a,'SALVAR_DATASHOW_CONCLUIDO',chave,nova,id,'',json)]);SpreadsheetApp.flush();
   confirmados.push(id);revisoes[id]={chave:ck,revisao:nova};
  }catch(e){falhas.push({id,codigo:['CONFLITO_REVISAO','REGISTRO_INVALIDO','REGISTRO_DUPLICADO','PERIODO_INVALIDO','ESTUDANTE_INVALIDO','CONSELHO_FINALIZADO','AUDITORIA_PENDENTE'].includes(String(e.message))?e.message:'ERRO_GRAVACAO_DATASHOW'})}
 }
 return {confirmados,revisoes,falhas};
}
