/**
 * EEMA — CONFIGURAÇÃO ÚNICA, CONSULTA HISTÓRICA PROTEGIDA.
 * Arquivo gerado automaticamente. Usar somente em projeto separado, na cópia
 * chamada exatamente EEMA - HOMOLOGACAO. Não substituir o servidor oficial.
 * Executar prepararIntegracaoEEMA apenas uma vez. Nenhuma célula é alterada.
 * O gateway precisa validar a conta Google antes de chamar doPost.
 * Não publicar até configurar o gateway de preview. Não compartilhar a chave.
 */
function doGet(){return v2Json_({servico:'EEMA',modo:'CONSULTA_HISTORICA',escrita:false})}
function doPost(e){
  try{
    const p=JSON.parse(e.postData.contents),props=PropertiesService.getScriptProperties();
    if(props.getProperty('V2_HOMOLOGACAO')!=='SIM'||props.getProperty('V2_LAYOUT_MATRICULAS')!=='HISTORICO_DATASHOW')return v2Json_({sucesso:false,codigo:'HOMOLOGACAO_NAO_CONFIGURADA'});
    const s=props.getProperty('V2_GATEWAY_SECRET');
    if(!s||!v2Igual_(p.gateway,s))return v2Json_({sucesso:false,codigo:'NAO_AUTORIZADO'});
    const email=String(p.email||'').trim().toLowerCase(),ss=v2Banco_(),a=v2Acesso_(ss,email);
    if(p.funcao==='sessaoV2')return v2Json_({sucesso:true,dados:{perfil:a.perfil,turmas:a.turmas}});
    if(p.funcao==='carregarContextoIntegradoV2')return v2Json_({sucesso:true,dados:v2ContextoIntegrado_(ss,a,p.dados||{})});
    return v2Json_({sucesso:false,codigo:'OPERACAO_NAO_HABILITADA'});
  }catch(e){
    const permitidos=['ACESSO_NEGADO','ANO_BASE_NAO_VALIDADO','ANO_SEM_MATRICULAS','CONTROLE_DUPLICADO','REGISTRO_DUPLICADO','REGISTRO_INVALIDO','HOMOLOGACAO_NAO_CONFIGURADA','BANCO_NAO_CONFIGURADO','BANCO_INCORRETO','ABA_AUSENTE'];
    const msg=String(e.message||'');
    return v2Json_({sucesso:false,codigo:permitidos.includes(msg)?msg:'ERRO_SERVIDOR'});
  }
}
function v2Json_(x){return ContentService.createTextOutput(JSON.stringify(x)).setMimeType(ContentService.MimeType.JSON)}
function v2Igual_(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;let n=0;for(let i=0;i<a.length;i++)n|=a.charCodeAt(i)^b.charCodeAt(i);return n===0}
function v2Banco_(){
  const id=PropertiesService.getScriptProperties().getProperty('V2_PLANILHA_ID');if(!id)throw Error('BANCO_NAO_CONFIGURADO');
  const ss=SpreadsheetApp.openById(id);if(ss.getName()!=='EEMA - HOMOLOGACAO')throw Error('BANCO_INCORRETO');return ss;
}
function v2Linhas_(ss,n){const sh=ss.getSheetByName(n);if(!sh)throw Error('ABA_AUSENTE');return sh.getDataRange().getDisplayValues().slice(1)}
function v2Norm_(x){return String(x||'').trim().toUpperCase().replace(/\s+/g,' ')}
// Acesso histórico: apenas especialistas explicitamente cadastrados.
// Não depende do cabeçalho inconsistente do cadastro de estudantes.
function v2Acesso_(ss,email){
  const a=v2Linhas_(ss,'V2_ACESSOS').filter(r=>String(r[0]).trim().toLowerCase()===email);
  if(!email||a.length!==1||v2Norm_(a[0][1])!=='ESPECIALISTA'||!['SIM','TRUE','ATIVO'].includes(v2Norm_(a[0][2])))throw Error('ACESSO_NEGADO');
  const ano=PropertiesService.getScriptProperties().getProperty('V2_ANO_BASE');
  const turmas=[...new Set(v2Linhas_(ss,'V2_DATASHOW').filter(r=>String(r[0])===ano).map(r=>v2Norm_(r[1])).filter(Boolean))].sort();
  return {email,perfil:'ESPECIALISTA',turmas};
}
function prepararIntegracaoEEMA(){
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  if(!ss||ss.getName()!=='EEMA - HOMOLOGACAO')throw Error('Abra somente a copia EEMA - HOMOLOGACAO. Nenhuma alteracao realizada.');
  const lock=LockService.getScriptLock();lock.waitLock(20000);
  try{
    const props=PropertiesService.getScriptProperties(),id=props.getProperty('V2_PLANILHA_ID');
    if(id&&id!==ss.getId())throw Error('Projeto configurado para outro banco. Use projeto separado associado a copia.');
    const headers={
      V2_DATASHOW:['Ano','Turma','Trimestre','Estudante','RegistroJSON','LinhaLegada','DataLegada','QuantidadeLancamentos','Estado','Revisao','MigradoEm'],
      V2_CONTROLE_CONSELHO:['Ano','Turma','Trimestre','Estado','EstudanteReferencia','Revisao','AtualizadoEm','AtualizadoPor','MotivoReabertura'],
      V2_ACESSOS:['Email','Perfil','Ativo','AtualizadoEm','AtualizadoPor']
    };
    for(const [n,esperado] of Object.entries(headers)){
      const sh=ss.getSheetByName(n);
      if(!sh||sh.getLastColumn()<esperado.length||sh.getRange(1,1,1,esperado.length).getDisplayValues()[0].some((v,i)=>v!==esperado[i]))throw Error('Estrutura divergente: '+n);
    }
    const historico=v2Linhas_(ss,'V2_DATASHOW'),periodos={},chaves=new Set();
    for(const r of historico){
      const a=String(r[0]).trim(),t=v2Norm_(r[1]),tri=String(r[2]).trim(),n=v2Norm_(r[3]),rev=Number(r[9]);
      let x;try{x=JSON.parse(r[4])}catch(e){throw Error('Registro qualitativo invalido: JSON')}
      if(!/^20\d{2}$/.test(a)||!t||!n||! /^[123]º Trimestre$/.test(tri)||!x||typeof x!=='object'||Array.isArray(x)||!Number.isInteger(rev)||rev<1)throw Error('Registro qualitativo invalido');
      const k=JSON.stringify([a,t,tri,n]);if(chaves.has(k))throw Error('Registro qualitativo duplicado');chaves.add(k);
      periodos[a+' | '+tri]=(periodos[a+' | '+tri]||0)+1;
    }
    const ano='2026';if(!historico.some(r=>String(r[0]).trim()===ano))throw Error('Historico de 2026 nao encontrado');
    const acessos=v2Linhas_(ss,'V2_ACESSOS'),especialistas=acessos.filter(r=>v2Norm_(r[1])==='ESPECIALISTA'&&['SIM','TRUE','ATIVO'].includes(v2Norm_(r[2]))&&String(r[0]).trim());
    if(!especialistas.length)throw Error('Nenhum especialista ativo cadastrado');
    const eSet=new Set();for(const r of acessos){const e=String(r[0]).trim().toLowerCase();if(!e||eSet.has(e))throw Error('Cadastro de acesso incompleto ou duplicado');eSet.add(e)}
    // Não altera credenciais do servidor original nem nenhuma célula. O arquivo
    // único não oferece rota de escrita, mesmo se as propriedades mudarem.
    props.setProperties({V2_PLANILHA_ID:ss.getId(),V2_HOMOLOGACAO:'SIM',V2_ANO_BASE:ano,V2_LAYOUT_MATRICULAS:'HISTORICO_DATASHOW'});
    if(!props.getProperty('V2_GATEWAY_SECRET'))props.setProperty('V2_GATEWAY_SECRET',Utilities.getUuid()+Utilities.getUuid()+Utilities.getUuid());
    const resumo={estado:'PREPARADO PARA CONSULTA DE HOMOLOGACAO',ano,periodos,registros:historico.length,especialistas:especialistas.length,escrita:false,aprovacoesOficiais:false,implantado:false};
    console.log(JSON.stringify(resumo));return resumo;
  }finally{lock.releaseLock()}
}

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

function v2LayoutMatriculas_(){return 'HISTORICO_DATASHOW'}
function v2MatriculasIntegradas_(ss,ano,turmas){return v2MatriculasHistorico_(ss,ano,turmas)}

function v2HomologacaoAno_(d){
  const p=PropertiesService.getScriptProperties();
  if(p.getProperty('V2_HOMOLOGACAO')!=='SIM')throw new Error('HOMOLOGACAO_NAO_CONFIGURADA');
  const ano=String(d.ano||''),base=p.getProperty('V2_ANO_BASE');
  // O cadastro possui ano letivo. Esta trava adicional impede testar ano não validado.
  if(!/^20\d{2}$/.test(ano)||ano!==base)throw new Error('ANO_BASE_NAO_VALIDADO');
  return ano;
}
function v2ContextoIntegrado_(ss,a,d){
  const ano=v2HomologacaoAno_(d);
  // Nesta primeira integração não expõe os rascunhos nem dados privados a docentes.
  if(a.perfil!=='ESPECIALISTA')throw new Error('ACESSO_NEGADO');
  const out={ano:Number(ano),turmas:a.turmas,estudantes:{},avaliacoes:{},revisoes:{},controles:{},
    modulos:['DATASHOW'],resultadoFinalDisponivel:false,fonteMatriculas:v2LayoutMatriculas_(),somenteLeitura:v2LayoutMatriculas_()==='HISTORICO_DATASHOW',periodosQualitativos:{}};
  out.estudantes=v2MatriculasIntegradas_(ss,ano,a.turmas);
  out.turmas=Object.keys(out.estudantes).sort();
  const professores=new Set(out.turmas);
  for(const r of v2Linhas_(ss,'V2_CONTROLE_CONSELHO')){
    const t=v2Norm_(r[1]),tri=r[2];if(String(r[0])!==ano||!professores.has(t))continue;
    const k=t+'|'+tri;if(Object.prototype.hasOwnProperty.call(out.controles,k))throw Error('CONTROLE_DUPLICADO');
    out.controles[k]=String(r[3]||'NAO_FINALIZADO');
  }
  for(const r of v2Linhas_(ss,'V2_DATASHOW')){
    const t=v2Norm_(r[1]),tri=r[2],nome=v2Norm_(r[3]);if(String(r[0])!==ano||!professores.has(t))continue;
    const k=t+'|'+nome+'|'+tri;if(Object.prototype.hasOwnProperty.call(out.revisoes,k))throw Error('REGISTRO_DUPLICADO');
    const rev=Number(r[9]);if(!Number.isInteger(rev)||rev<1)throw Error('REGISTRO_INVALIDO');
    const reg=JSON.parse(r[4]);if(!reg||typeof reg!=='object'||Array.isArray(reg))throw Error('REGISTRO_INVALIDO');
    out.revisoes[k]=rev;out.periodosQualitativos[tri]=(out.periodosQualitativos[tri]||0)+1;
    const alunos=out.avaliacoes[t]||(out.avaliacoes[t]={});
    const trimestres=alunos[nome]||(alunos[nome]={});trimestres[tri]=reg;
  }
  return out;
}
