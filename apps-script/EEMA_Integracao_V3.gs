/**
 * EEMA Integração V3 — ADICIONAR SOMENTE A UMA CÓPIA DE TESTE da planilha.
 * Não modifica nem apaga abas existentes. A implantação antiga permanece intocada.
 * Antes de ativar: verificar o Código.gs atual e o cadastro oficial.
 * Nesta cópia, doPost(e) deve retornar eemaV3DoPost(e), sem expor o roteador antigo.
 * Executar eemaV3Instalar() e configurar os usuários de teste pelo editor.
 */
var EEMA_V3_SHEET = 'EEMA_EVENTOS_V3';
var EEMA_V3_VERSION = 'eema-v3';
var EEMA_V3_TRI = ['1º Trimestre','2º Trimestre','3º Trimestre','Recuperação Final','Estudos Independentes','FINAL'];
var EEMA_V3_COMP = ['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'];

function eemaV3Instalar(){
  var ss=SpreadsheetApp.getActiveSpreadsheet();
  if(!ss)throw Error('Execute no Apps Script vinculado à cópia da planilha.');
  var sh=ss.getSheetByName(EEMA_V3_SHEET);
  if(!sh){sh=ss.insertSheet(EEMA_V3_SHEET);sh.getRange(1,1,1,7).setValues([['ID_OPERACAO','ANO','DATA_UTC','USUARIO','FUNCAO','CHAVE','DADOS_JSON']]);sh.setFrozenRows(1)}
  return 'Estrutura instalada. Nenhuma aba anterior foi modificada.';
}
function eemaV3Hash(s){
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s,Utilities.Charset.UTF_8).map(function(b){return ('0'+(b&255).toString(16)).slice(-2)}).join('');
}
function eemaV3ConfigurarUsuario(email,nome,senha,perfil,turmas,componentes){
  // Executar apenas no editor privilegiado; não disponibilizar pela API.
  email=String(email||'').trim().toLowerCase();
  if(!email||!senha||String(senha).length<12)throw Error('Use uma senha forte, exclusiva, com pelo menos 12 caracteres.');
  if(['supervisor','professor'].indexOf(perfil)<0)throw Error('Perfil inválido');
  var salt=Utilities.getUuid(), props=PropertiesService.getScriptProperties();
  props.setProperty('EEMA_V3_USUARIO_'+email,JSON.stringify({email:email,nome:nome,perfil:perfil,turmas:turmas||[],componentes:componentes||[],salt:salt,hash:eemaV3Hash(salt+'|'+senha)}));
}
function eemaV3Json(obj){return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON)}
function eemaV3Autenticar(dados){
  var email=String(dados.email||'').trim().toLowerCase();
  var cache=CacheService.getScriptCache(), limit='EEMA_V3_TENTATIVAS_'+eemaV3Hash(email);
  var n=Number(cache.get(limit)||0);if(n>=8)throw Error('Aguarde alguns minutos antes de tentar novamente.');
  cache.put(limit,String(n+1),600);
  var raw=PropertiesService.getScriptProperties().getProperty('EEMA_V3_USUARIO_'+email);
  var user=raw?JSON.parse(raw):null;
  if(!user||eemaV3Hash(user.salt+'|'+String(dados.password||''))!==user.hash)throw Error('Credenciais inválidas.');
  cache.remove(limit);
  var token=Utilities.getUuid()+Utilities.getUuid();
  delete user.hash;delete user.salt;
  cache.put('EEMA_V3_SESSAO_'+eemaV3Hash(token),JSON.stringify(user),21600);
  return Object.assign({sucesso:true,versao:EEMA_V3_VERSION,token:token},user);
}
function eemaV3Sessao(token){
  if(!token)throw Error('Sessão necessária.');
  var raw=CacheService.getScriptCache().get('EEMA_V3_SESSAO_'+eemaV3Hash(String(token)));
  if(!raw)throw Error('Sessão expirada. Entre novamente, sem apagar os rascunhos.');
  var session=JSON.parse(raw);
  // Verificar cadastro novamente: desativação e mudanças de escopo entram em vigor.
  var u=PropertiesService.getScriptProperties().getProperty('EEMA_V3_USUARIO_'+session.email);
  if(!u)throw Error('Usuário desativado.');
  var user=JSON.parse(u);delete user.hash;delete user.salt;return user;
}
function eemaV3Ano(v){
  var a=Number(v);if(!Number.isInteger(a)||a<2020||a>2100)throw Error('Ano letivo inválido.');return a
}
function eemaV3Norm(s){return String(s||'').trim().toUpperCase().replace(/\s+/g,' ')}
function eemaV3GetSheet(){
  var s=SpreadsheetApp.getActiveSpreadsheet().getSheetByName(EEMA_V3_SHEET);
  if(!s)throw Error('Estrutura não instalada. Execute eemaV3Instalar na cópia de teste.');
  return s
}
function eemaV3Vazio(){
  return {turmas:[],lotacao:[],estudantes:{},avaliacoes:{},resultadosTrimestrais:{},resultadosFinais:{},pontos:{},matrizesProfessor:{},atasFinais:{}}
}
function eemaV3Aplica(p,fn,d){
  var t=String(d.turma||''),tri=String(d.trimestre||''),key=t+'_'+tri,al=eemaV3Norm(d.estudante);
  if(fn==='salvarEstudantes'){p.estudantes[t]=d.alunos||[];if(p.turmas.indexOf(t)<0)p.turmas.push(t)}
  else if(fn==='salvarLotacaoGlobal'){p.lotacao=Array.isArray(d)?d:[]}
  else if(fn==='salvarAvaliacao'){
    if(!p.avaliacoes[t])p.avaliacoes[t]={};if(!p.avaliacoes[t][al])p.avaliacoes[t][al]={};p.avaliacoes[t][al][tri]=d;
  }else if(fn==='salvarResultadosGerais'){
    var dest=tri==='FINAL'?p.resultadosFinais:p.resultadosTrimestrais;var k=tri==='FINAL'?t:key;
    if(!dest[k])dest[k]={};
    Object.keys(d.avaliacoes||{}).forEach(function(n){var name=eemaV3Norm(n);dest[k][name]=Object.assign({},dest[k][name]||{},d.avaliacoes[n])});
  }else if(fn==='salvarPontos'){
    if(!p.pontos[key])p.pontos[key]={};Object.keys(d.pontos||{}).forEach(function(n){var name=eemaV3Norm(n);p.pontos[key][name]=Object.assign({},p.pontos[key][name]||{},d.pontos[n])});
  }else if(fn==='salvarAtaFinal'){p.atasFinais[t]=String(d.observacoes||'')}else if(fn==='salvarMatrizProfessor'){p.matrizesProfessor[t+'_'+d.componente+'_'+tri]=d}
}
function eemaV3Carregar(ano){
  var rows=eemaV3GetSheet().getDataRange().getValues(), p=eemaV3Vazio();
  for(var i=1;i<rows.length;i++)if(Number(rows[i][1])===ano){var fn=rows[i][4];eemaV3Aplica(p,fn,JSON.parse(rows[i][6]))}
  return p
}
function eemaV3Permitido(u,fn,d){
  if(u.perfil==='supervisor')return;
  if(u.perfil!=='professor')throw Error('Perfil não autorizado.');
  if(u.turmas.indexOf(d.turma)<0)throw Error('Turma não atribuída ao docente.');
  if(fn==='salvarMatrizProfessor'){
    if(u.componentes.indexOf(d.componente)<0||d.trimestre==='FINAL')throw Error('Componente ou fase não autorizada.');
    d.professor=u.nome;return
  }
  if(fn==='salvarResultadosGerais'&&d.trimestre!=='FINAL'){
    Object.keys(d.avaliacoes||{}).forEach(function(n){Object.keys(d.avaliacoes[n]).forEach(function(c){if(u.componentes.indexOf(c)<0)throw Error('Componente não atribuído ao docente.')})});
    return
  }
  throw Error('Ação reservada à equipe pedagógica.');
}
function eemaV3Validar(fn,d){
  if(['salvarEstudantes','salvarLotacaoGlobal','salvarAvaliacao','salvarResultadosGerais','salvarPontos','salvarMatrizProfessor','salvarAtaFinal'].indexOf(fn)<0)throw Error('Operação desconhecida.');
  if(fn==='salvarLotacaoGlobal'){if(!Array.isArray(d))throw Error('Lotação inválida');return}
  if(!d||!/^[-\w ]{1,30}$/.test(String(d.turma||'')))throw Error('Turma obrigatória.');
  if(fn==='salvarEstudantes'){if(!Array.isArray(d.alunos))throw Error('Estudantes inválidos');return}
  if(EEMA_V3_TRI.indexOf(d.trimestre)<0)throw Error('Fase inválida.');
  if(fn==='salvarAvaliacao'&&(!d.estudante||EEMA_V3_TRI.slice(0,3).indexOf(d.trimestre)<0))throw Error('Avaliação incompleta.');
  if(fn==='salvarResultadosGerais'&&d.trimestre==='FINAL'){
    Object.keys(d.avaliacoes||{}).forEach(function(n){
      var r=d.avaliacoes[n], comp=r.componentes||{};
      if(!r.status||!Object.keys(comp).length)throw Error('Resultado final sem componentes.');
      var aprov= ['APROVADO(A)','APROVADO(A) PELO CONSELHO'];
      var pend=0, inc=0;
      EEMA_V3_COMP.forEach(function(c){var s=comp[c]&&comp[c].situacao;if(['Arte','Educação Física','Ensino Religioso'].indexOf(c)>=0){if(aprov.indexOf(s)<0)throw Error('Componente sem pendência não aprovado.');return}
        if(s==='PROGRESSÃO PARCIAL'||s==='REPROVADO(A)')pend++;else if(aprov.indexOf(s)<0)inc++});
      if(inc&&r.status!=='NÃO CONFERIDO')throw Error('Há componentes não conferidos.');
      if(r.status==='APROVADO(A)'&&pend)throw Error('Aprovação com pendências inconsistentes.');
      if(r.status==='APROVADO(A) COM PROGRESSÃO PARCIAL'&&(pend<1||pend>3))throw Error('Progressão Parcial deve ter de 1 a 3 componentes.');
    })
  }
}
function eemaV3Lote(u,ops){
  if(!Array.isArray(ops)||!ops.length||ops.length>50)throw Error('Lote inválido.');
  // Escrita atômica sob lock: uma confirmação só é devolvida após setValues + flush.
  var lock=LockService.getScriptLock();lock.waitLock(25000);
  try{
    var sh=eemaV3GetSheet(), rows=sh.getDataRange().getValues(), ids={};
    for(var i=1;i<rows.length;i++)ids[String(rows[i][0])]=String(rows[i][3]);
    var novos=[], confirmados=[];
    ops.forEach(function(o){
      var id=String(o.id||'');if(!/^[a-zA-Z0-9.-]{1,150}$/.test(id))throw Error('ID de operação inválido.');
      var year=eemaV3Ano(o.ano),fn=o.funcao,d=o.dados;
      eemaV3Validar(fn,d);eemaV3Permitido(u,fn,d);
      if(ids[id]){if(ids[id]!==u.email)throw Error('ID duplicado de outro usuário.');confirmados.push(id);return}
      var json=JSON.stringify(d);if(json.length>45000)throw Error('Lote excede o limite de armazenamento; divida a operação.');
      novos.push([id,year,new Date().toISOString(),u.email,fn,String(o.key||''),json]);ids[id]=u.email;confirmados.push(id);
    });
    if(novos.length){sh.getRange(sh.getLastRow()+1,1,novos.length,7).setValues(novos);SpreadsheetApp.flush()}
    return {sucesso:true,confirmados:confirmados}
  }finally{lock.releaseLock()}
}
function eemaV3Filtrar(p,u){
  if(u.perfil==='supervisor')return p;
  p.atasFinais={};p.turmas=p.turmas.filter(function(t){return u.turmas.indexOf(t)>=0});
  p.lotacao=p.lotacao.filter(function(x){return String(x.email||'').toLowerCase()===u.email});
  ['estudantes','avaliacoes','resultadosFinais'].forEach(function(f){Object.keys(p[f]).forEach(function(k){if(u.turmas.indexOf(k)<0)delete p[f][k]})});
  ['resultadosTrimestrais','pontos','matrizesProfessor'].forEach(function(f){Object.keys(p[f]).forEach(function(k){if(u.turmas.indexOf(k.split('_')[0])<0)delete p[f][k]})});
  return p
}
function eemaV3DoPost(e){
  try{
    var q=JSON.parse(e.postData.contents),d=q.dados||{},fn=q.funcao;
    if(fn==='eemaV3Login')return eemaV3Json(eemaV3Autenticar(d));
    var u=eemaV3Sessao(q.token),ano=eemaV3Ano(q.ano);
    if(fn==='eemaV3Lote')return eemaV3Json(eemaV3Lote(u,d.operacoes));
    if(fn==='carregarTudo')return eemaV3Json(eemaV3Filtrar(eemaV3Carregar(ano),u));
    if(fn==='carregarAvaliacoesTurma'){
      var p=eemaV3Filtrar(eemaV3Carregar(ano),u),t=d.turma,tri=d.trimestre,r={avaliacoes:{}};
      r.avaliacoes[t]={};Object.keys(p.avaliacoes[t]||{}).forEach(function(n){var a=p.avaliacoes[t][n][tri];if(a){r.avaliacoes[t][n]={};r.avaliacoes[t][n][tri]=a}});return eemaV3Json(r)
    }
    throw Error('Operação não autorizada. Use a versão integrada.');
  }catch(err){return eemaV3Json({erro:String(err.message||err)})}
}
