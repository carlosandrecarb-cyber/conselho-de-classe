/**
 * ADAPTADOR EM HOMOLOGAÇÃO — leitura de BASE_ESTUDANTES conforme cabeçalhos
 * confirmados: DATA_HORA | ANO_LETIVO | TURMA | DADOS_ALUNOS_JSON.
 * O diagnóstico de 20/12 mostrou 453 linhas sem ano/JSON válido apesar dos
 * cabeçalhos. Aceitar formato legado apenas após conferência explícita.
 * Formato desconhecido, identidade ambígua ou duplicidade bloqueia a integração;
 * nunca substitui uma lista oficial por uma lista vazia ou de outro ano.
 */
function v2MatriculaChave_(x){return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'')}
function v2MatriculaCampo_(obj,aliases){
  const keys=Object.keys(obj).filter(k=>aliases.includes(v2MatriculaChave_(k)));
  if(keys.length>1){const vs=keys.map(k=>String(obj[k]??'').trim());if(new Set(vs).size!==1)throw Error('MATRICULA_CAMPO_AMBIGUO')}
  return keys.length?obj[keys[0]]:undefined
}
function v2MatriculaObjetos_(v){
  if(Array.isArray(v)){
    if(v.some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('MATRICULA_JSON_NAO_RECONHECIDO');
    return v;
  }
  if(!v||typeof v!=='object')throw Error('MATRICULA_JSON_NAO_RECONHECIDO');
  const n=v2MatriculaCampo_(v,['NOME','NOMEESTUDANTE','NOMEALUNO','ESTUDANTE','ALUNO','NOMECOMPLETO']);
  if(typeof n==='string'&&n.trim())return [v];
  const lista=v2MatriculaCampo_(v,['ALUNOS','ESTUDANTES','MATRICULAS','LISTA','DADOSALUNOS']);
  if(Array.isArray(lista))return v2MatriculaObjetos_(lista);
  throw Error('MATRICULA_JSON_NAO_RECONHECIDO');
}
function v2MatriculasJSON_(ss,ano,turmas){
  ano=String(ano||'');
  if(!/^20\d{2}$/.test(ano)||!Array.isArray(turmas))throw Error('PERIODO_INVALIDO');
  const permitidas=new Set(turmas.map(v2Norm_)),alunos=Object.create(null),chaves=new Set(),ids=new Set();
  for(const r of v2Linhas_(ss,'BASE_ESTUDANTES')){
    if(String(r[1]).trim()!==ano)continue;
    const t=v2Norm_(r[2]);if(!permitidas.has(t))continue;
    let entradas;try{entradas=v2MatriculaObjetos_(JSON.parse(String(r[3]||'')))}catch(e){throw Error(String(e.message).startsWith('MATRICULA_')?e.message:'MATRICULA_JSON_INVALIDO')}
    for(const o of entradas){
      const nomeBruto=v2MatriculaCampo_(o,['NOME','NOMEESTUDANTE','NOMEALUNO','ESTUDANTE','ALUNO','NOMECOMPLETO']);
      if(typeof nomeBruto!=='string'||!nomeBruto.trim())throw Error('MATRICULA_NOME_INVALIDO');
      const nome=v2Norm_(nomeBruto),numero=v2MatriculaCampo_(o,['NUMERO','NUM','NUMCHAMADA','NUMEROCHAMADA','CHAMADA','N']);
      const id=v2MatriculaCampo_(o,['ID','ESTUDANTEID','ALUNOID','IDESTUDANTE','IDALUNO','MATRICULA','CODIGOALUNO']);
      const tJson=v2MatriculaCampo_(o,['TURMA']);if(tJson!=null&&v2Norm_(tJson)!==t)throw Error('MATRICULA_TURMA_DIVERGENTE');
      const anoJson=v2MatriculaCampo_(o,['ANOLETIVO']);if(anoJson!=null&&String(anoJson).trim()!==ano)throw Error('MATRICULA_ANO_DIVERGENTE');
      const chave=JSON.stringify([ano,t,nome]);if(chaves.has(chave))throw Error('MATRICULA_DUPLICADA');chaves.add(chave);
      // Um identificador pode existir em uma matrícula histórica, mas não
      // deduzimos ID a partir do número de chamada nem do nome do estudante.
      const sid=(typeof id==='string'||typeof id==='number')?String(id).trim():'';
      if(sid){const ik=JSON.stringify([ano,sid]);if(ids.has(ik))throw Error('MATRICULA_ID_DUPLICADO');ids.add(ik)}
      const list=alunos[t]||(alunos[t]=[]);list.push({nome,numero:typeof numero==='number'||typeof numero==='string'?numero:'',id:sid})
    }
  }
  if(!Object.keys(alunos).length)throw Error('ANO_SEM_MATRICULAS');
  return alunos
}
/**
 * O histórico tem ano explícito e turma/nome: pode ser consultado sem
 * transformar seus participantes em lista ativa. Sem IDs, sem edição.
 */
function v2MatriculasHistorico_(ss,ano,turmas){
  const permitidas=new Set(turmas.map(v2Norm_)),alunos=Object.create(null),chaves=new Set();
  for(const r of v2Linhas_(ss,'V2_DATASHOW')){
    if(String(r[0]).trim()!==ano)continue;
    const t=v2Norm_(r[1]),nome=v2Norm_(r[3]);if(!permitidas.has(t)||!nome)continue;
    const k=JSON.stringify([ano,t,nome]);if(chaves.has(k))continue;chaves.add(k);
    (alunos[t]||(alunos[t]=[])).push({nome,numero:'',id:'',historico:true});
  }
  if(!Object.keys(alunos).length)throw Error('ANO_SEM_MATRICULAS');
  return alunos
}
function v2LayoutMatriculas_(){
  return PropertiesService.getScriptProperties().getProperty('V2_LAYOUT_MATRICULAS')||'JSON';
}
function v2MatriculasLegado_(ss,ano,turmas,aba){
  const p=PropertiesService.getScriptProperties();
  if(p.getProperty('V2_ANO_BASE')!==ano||p.getProperty('V2_MATRICULAS_CONFERIDAS')!=='SIM')throw Error('MATRICULAS_LEGADAS_NAO_VALIDADAS');
  if(!['BASE_ESTUDANTES','ESTUDANTES'].includes(aba))throw Error('MATRICULA_FONTE_INVALIDA');
  const permitidas=new Set(turmas.map(v2Norm_)),alunos=Object.create(null),chaves=new Set();
  for(const r of v2Linhas_(ss,aba)){
    const t=v2Norm_(r[2]);if(!permitidas.has(t))continue;
    const numero=String(r[0]??'').trim(),nome=v2Norm_(r[1]);
    if(!nome||/^20\d{2}$/.test(nome)||!/^\d+$/.test(numero))throw Error('MATRICULA_LEGADA_INVALIDA');
    const chave=JSON.stringify([ano,t,nome]);if(chaves.has(chave))throw Error('MATRICULA_DUPLICADA');chaves.add(chave);
    // Número da chamada NÃO é ID. Não associar resultados automaticamente.
    (alunos[t]||(alunos[t]=[])).push({nome,numero,id:'',fonte:aba});
  }
  if(!Object.keys(alunos).length)throw Error('ANO_SEM_MATRICULAS');
  return alunos
}
function v2MatriculasIntegradas_(ss,ano,turmas){
  ano=String(ano||'');if(!/^20\d{2}$/.test(ano)||!Array.isArray(turmas))throw Error('PERIODO_INVALIDO');
  const layout=v2LayoutMatriculas_();
  if(layout==='HISTORICO_DATASHOW')return v2MatriculasHistorico_(ss,ano,turmas);
  if(layout==='BASE_ABC'||layout==='ESTUDANTES_ABC')return v2MatriculasLegado_(ss,ano,turmas,layout==='BASE_ABC'?'BASE_ESTUDANTES':'ESTUDANTES');
  if(layout!=='JSON')throw Error('MATRICULA_FONTE_INVALIDA');
  return v2MatriculasJSON_(ss,ano,turmas)
}
function v2MatriculaExiste_(ss,k,nome){
  if(v2LayoutMatriculas_()==='HISTORICO_DATASHOW')throw Error('HISTORICO_SOMENTE_LEITURA');
  const lista=v2MatriculasIntegradas_(ss,k.ano,[k.turma])[k.turma]||[];
  if(lista.filter(a=>a.nome===nome).length!==1)throw Error('ESTUDANTE_INVALIDO');
}
/**
 * Salvar na MESMA estrutura V2_DATASHOW. Chamado somente pelo adaptador
 * autenticado e com ScriptLock já adquirido. Mantém as colunas legadas,
 * a revisão e os eventos de auditoria da implementação fornecida.
 * Nunca chamar como rota autônoma.
 */
function v2SalvarDatashowIntegrado_(ss,a,d){
  if(a.perfil!=='ESPECIALISTA')throw Error('ACESSO_NEGADO');
  const k=v2Periodo_(a,d),nome=v2Norm_(d.estudante);
  v2MatriculaExiste_(ss,k,nome);
  const c=v2Linhas_(ss,'V2_CONTROLE_CONSELHO').filter(r=>v2Chave_(r,k));
  if(c.length>1)throw Error('CONTROLE_DUPLICADO');
  if(c.some(r=>r[3]==='FINALIZADO'))throw Error('CONSELHO_FINALIZADO');
  const registroNovo=v2RegistroIntegrado_(d.registro||{});
  const sh=ss.getSheetByName('V2_DATASHOW'),linhas=sh.getDataRange().getDisplayValues(),matches=[];
  for(let i=1;i<linhas.length;i++)if(v2Chave_(linhas[i],k)&&v2Norm_(linhas[i][3])===nome)matches.push(i);
  if(matches.length>1)throw Error('REGISTRO_DUPLICADO');
  const i=matches.length?matches[0]:-1,ant=i>=0?linhas[i]:null,rev=ant?Number(ant[9]):0;
  if(!Number.isInteger(rev)||rev<0||!Number.isInteger(d.revisao)||d.revisao!==rev)throw Error('CONFLITO_REVISAO');
  const registro=ant?JSON.parse(ant[4]):{};
  if(!registro||typeof registro!=='object'||Array.isArray(registro))throw Error('REGISTRO_INVALIDO');
  Object.assign(registro,registroNovo);
  const json=JSON.stringify(registro);if(json.length>40000)throw Error('REGISTRO_INVALIDO');
  const agora=new Date().toISOString(),chave=JSON.stringify([k.ano,k.turma,k.tri,nome]),audit=ss.getSheetByName('V2_AUDITORIA');
  audit.appendRow([agora,a.email,'SALVAR_DATASHOW_INICIADO','DATASHOW',chave,rev+1,'',ant?ant[4]:'',json]);
  const row=[k.ano,k.turma,k.tri,nome,json,ant?ant[5]:'',ant?ant[6]:'',ant?Number(ant[7]):0,'EM_ANDAMENTO',rev+1,ant?ant[10]:''];
  if(i>=0)sh.getRange(i+1,1,1,row.length).setValues([row]);else sh.appendRow(row);
  SpreadsheetApp.flush();
  audit.appendRow([agora,a.email,'SALVAR_DATASHOW_CONCLUIDO','DATASHOW',chave,rev+1,'','','']);
  SpreadsheetApp.flush();
  return {revisao:rev+1,estado:'EM_ANDAMENTO'}
}
