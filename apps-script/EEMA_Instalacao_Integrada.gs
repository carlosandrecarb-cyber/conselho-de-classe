/**
 * EEMA — CONFIGURAÇÃO ÚNICA, RESULTADOS INTEGRADOS EM HOMOLOGAÇÃO.
 * Arquivo gerado automaticamente. Usar somente em projeto separado, na cópia
 * chamada exatamente EEMA - HOMOLOGACAO. Não substituir o servidor oficial.
 * Executar prepararSistemaIntegradoEEMA na CÓPIA. Instala colunas e identificadores de teste.
 * O gateway precisa validar a conta Google antes de chamar doPost.
 * Não publicar até configurar o gateway de preview. Não compartilhar a chave.
 */
function doGet(){return v2Json_({servico:'EEMA',modo:'HOMOLOGACAO_RESULTADOS',escrita:v2ResultadosAtivos_()})}
function doPost(e){
  try{
    const p=JSON.parse(e.postData.contents),props=PropertiesService.getScriptProperties();
    if(props.getProperty('V2_HOMOLOGACAO')!=='SIM'||props.getProperty('V2_LAYOUT_MATRICULAS')!=='HISTORICO_DATASHOW')return v2Json_({sucesso:false,codigo:'HOMOLOGACAO_NAO_CONFIGURADA'});
    const s=props.getProperty('V2_GATEWAY_SECRET');
    if(!s||!v2Igual_(p.gateway,s))return v2Json_({sucesso:false,codigo:'NAO_AUTORIZADO'});
    const email=String(p.email||'').trim().toLowerCase(),ss=v2Banco_(),a=v2Acesso_(ss,email);
    if(p.funcao==='sessaoV2')return v2Json_({sucesso:true,dados:{perfil:a.perfil,turmas:a.turmas}});
    if(['carregarContextoIntegradoV2','salvarResultadosLoteV2'].includes(p.funcao)){const lock=LockService.getScriptLock();lock.waitLock(20000);try{return v2Json_({sucesso:true,dados:p.funcao==='carregarContextoIntegradoV2'?v2ResContexto_(ss,a,p.dados||{}):v2SalvarResultadosLote_(ss,a,p.dados||{})})}finally{lock.releaseLock()}}
    return v2Json_({sucesso:false,codigo:'OPERACAO_NAO_HABILITADA'});
  }catch(e){
    const permitidos=['ACESSO_NEGADO','ANO_BASE_NAO_VALIDADO','ANO_SEM_MATRICULAS','CONTROLE_DUPLICADO','REGISTRO_DUPLICADO','REGISTRO_INVALIDO','HOMOLOGACAO_NAO_CONFIGURADA','BANCO_NAO_CONFIGURADO','BANCO_INCORRETO','ABA_AUSENTE','ESTRUTURA_RESULTADOS_DIVERGENTE','REVISAO_RESULTADO_INCOMPLETA','REGISTRO_RESULTADO_INVALIDO','MATRICULA_DUPLICADA','AUDITORIA_PENDENTE'];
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

/* Regras compartilhadas entre matriz, servidor Apps Script e testes. */
var EEMAResultados=(function(){
 'use strict';
 const C=['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'];
 const especiais=new Set(['Arte','Educação Física','Ensino Religioso']);
 const ET=['1º Trimestre','2º Trimestre','3º Trimestre','Recuperação Final','Estudos Independentes','FINAL'];
 const AP='APROVADO(A)',PP='APROVADO(A) COM PROGRESSÃO PARCIAL',RP='REPROVADO(A)',PEND='NÃO CONFERIDO',PC='PROGRESSÃO PARCIAL',AC=AP+' PELO CONSELHO';
 const clone=x=>JSON.parse(JSON.stringify(x||{}));
 const limite=e=>e==='1º Trimestre'?20:e==='2º Trimestre'?36:60;
 const nota=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100?v:(()=>{throw Error('NOTA_INVALIDA')})();
 const sitNota=(n,e)=>e==='FINAL'?(n>=60?AP:PC):n>=limite(e)?'APROVADO':e==='Estudos Independentes'?'EI':'REC';
 function visao(x,e){
  const r=clone(x);r.componentes=r.componentes||{};
  for(const c of C){
   const i=r.componentes[c]||(r.componentes[c]={});
   i.nota=i.notaConselho??i.notaOriginal??null;i.alterado=!!i.decisaoConselho;
   i.notaAnterior=i.notaOriginal??null;
   i.situacao=e==='FINAL'&&especiais.has(c)?AP:i.divergenciaPendente?PEND:i.decisaoConselho||i.situacaoOriginal||PEND;
  }
  if(e==='FINAL'){
   const lista=C.filter(c=>!especiais.has(c)).map(c=>r.componentes[c]);
   const pend=lista.filter(i=>[PC,RP].includes(i.situacao));r.status=lista.some(i=>i.situacao===PEND)?PEND:r.decisaoFinal===RP?RP:pend.length===0?AP:pend.length<=3?PP:RP;
   for(const i of pend)i.situacao=r.status===RP?RP:PC;
   r.prog=C.filter(c=>[PC,RP].includes(r.componentes[c].situacao)).join(', ');
  }
  return r;
 }
 function cruzamento(e,m){
  const esperados=e==='FINAL'?['Total final']:['1º Trimestre','2º Trimestre','3º Trimestre'].slice(0,ET.indexOf(e)+1);
  if(!['FINAL','1º Trimestre','2º Trimestre','3º Trimestre'].includes(e)||!Array.isArray(m.periodos)||m.periodos.length!==esperados.length)throw Error('REGISTRO_INVALIDO');
  if(m.ambiguo===true)return {nota:null,alerta:'Identidade não confirmada: estudante homônimo ou cadastro duplicado.',referencias:[],conflito:false,pendente:true};
  let total=0;const faltas=[],conflitos=[],referencias=[];
  for(let j=0;j<esperados.length;j++){
   const p=m.periodos[j];if(!p||p.rotulo!==esperados[j]||!Array.isArray(p.origens)||p.origens.length>8)throw Error('REGISTRO_INVALIDO');
   const valores=new Set();
   for(const o of p.origens){
    if(!o||!['A','B'].includes(o.arquivo)||typeof o.aba!=='string'||!o.aba.trim()||o.aba.length>100||!Number.isInteger(o.linha)||o.linha<7||!Number.isInteger(o.coluna)||o.coluna<1)throw Error('REGISTRO_INVALIDO');
    const v=nota(o.nota);valores.add(v);referencias.push({periodo:p.rotulo,arquivo:o.arquivo,aba:o.aba,linha:o.linha,coluna:o.coluna,nota:v});
   }
   if(p.excesso===true||valores.size>1)conflitos.push(p.rotulo);
   else if(!valores.size)faltas.push(p.rotulo);
   else total+=[...valores][0];
  }
  if(m.cruzado===true&&m.vinculoConferido!==true)throw Error('VINCULO_NAO_CONFERIDO');
  const alerta=[faltas.length?'Nota não localizada: '+faltas.join(', '):'',conflitos.length?'Valores divergentes: '+conflitos.join(', '):''].filter(Boolean).join(' | ');
  if(!alerta&&total>100)return {nota:null,alerta:'Soma de notas superior a 100; conferir períodos.',referencias,conflito:true,pendente:true};
  return {nota:alerta?null:total,alerta,referencias,conflito:conflitos.length>0,pendente:!!alerta};
 }
 function aplicar(base,e,mudancas){
  if(!ET.includes(e)||!Array.isArray(mudancas)||!mudancas.length||mudancas.length>120)throw Error('REGISTRO_INVALIDO');
  const r=clone(base);r.componentes=r.componentes||{};
  for(const m of mudancas){
   if(!m||typeof m!=='object')throw Error('REGISTRO_INVALIDO');
   if(m.tipo==='geral'){
    if(e!=='FINAL')throw Error('DECISAO_INVALIDA');
    if(m.valor==='APROVAR_TODOS'||m.valor==='NAO_APROVAR_TODOS'){
     for(const c of C.filter(c=>!especiais.has(c))){const i=r.componentes[c]||(r.componentes[c]={});i.decisaoConselho=m.valor==='APROVAR_TODOS'?AC:PC;i.divergenciaPendente=false}
     delete r.decisaoFinal;delete r.justificativaFinal;
    }else if(m.valor===RP){
     if(visao(r,e).status===PEND||typeof m.motivo!=='string'||!m.motivo.trim()||m.motivo.length>2000)throw Error('DECISAO_INVALIDA');
     r.decisaoFinal=RP;r.justificativaFinal=m.motivo.trim();
    }else throw Error('DECISAO_INVALIDA');continue;
   }
   const c=m.componente;if(!C.includes(c))throw Error('COMPONENTE_INVALIDO');
   if(e==='FINAL'&&especiais.has(c)&&!['importar','importar_cruzado'].includes(m.tipo))throw Error('DECISAO_INVALIDA');
   const i=r.componentes[c]||(r.componentes[c]={});
   if(m.tipo==='importar_cruzado'){
    const x=cruzamento(e,m);
    i.origem='IMPORTACAO_DED_CRUZADA';i.referenciasFonte=x.referencias;
    i.cruzado=m.cruzado===true;i.vinculoConferido=m.vinculoConferido===true; i.alertaFonte=x.alerta;delete i.divergencia;
    if(x.pendente){i.divergenciaPendente=true;if(!i.decisaoConselho&&i.notaOriginal==null)i.situacaoOriginal=PEND;continue}
    if(i.decisaoConselho&&i.notaOriginal!==x.nota){i.divergencia='Nova fonte '+x.nota+'; deliberação preservada';i.divergenciaPendente=true;continue}
    i.notaOriginal=x.nota;i.situacaoOriginal=sitNota(x.nota,e);i.divergenciaPendente=false;delete i.divergencia;
   }else if(m.tipo==='importar'){
    const a=m.a===null?null:nota(m.a),b=m.duas?(m.b===null?null:nota(m.b)):null;
    if(a===null&&b===null)continue;
    i.origem='IMPORTACAO_DED';
    if(m.duas&&a!==b){i.divergencia='Fonte A '+(a??'ausente')+' / Fonte B '+(b??'ausente');i.divergenciaPendente=true;if(!i.decisaoConselho){i.notaOriginal=null;i.situacaoOriginal=PEND}continue}
    const n=a??b;
    if(i.decisaoConselho&&i.notaOriginal!==n){i.divergencia='Nova fonte '+n+'; deliberação preservada';i.divergenciaPendente=true;continue}
    i.notaOriginal=n;i.situacaoOriginal=sitNota(n,e);i.divergenciaPendente=false;delete i.divergencia;
   }else if(m.tipo==='nota'){
    const n=nota(m.valor);i.notaConselho=n;i.decisaoConselho=e==='FINAL'&&n>=60?AC:sitNota(n,e);i.divergenciaPendente=false;
    // Nova decisão por componente exige reavaliar eventual retenção geral.
    delete r.decisaoFinal;delete r.justificativaFinal;
   }else if(m.tipo==='situacao'){
    const permitidas=e==='FINAL'?[AC,PC,PEND]:['APROVADO','REC','EI',PEND];
    if(!permitidas.includes(m.valor))throw Error('DECISAO_INVALIDA');
    i.decisaoConselho=m.valor;i.divergenciaPendente=false;delete r.decisaoFinal;delete r.justificativaFinal;
   }else throw Error('REGISTRO_INVALIDO');
  }
  return visao(r,e)
 }
 return {C,ET,AP,PP,RP,PEND,PC,AC,visao,aplicar,cruzamento};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=EEMAResultados;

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

function prepararSistemaIntegradoEEMA(){prepararIntegracaoEEMA();prepararResultadosNaCopiaEEMA()}
