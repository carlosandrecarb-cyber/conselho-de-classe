'use strict';
// Gera um único arquivo para um projeto Apps Script NOVO ligado à cópia.
// A consulta do histórico é somente leitura; nenhum método legado de escrita é exposto.
const fs=require('node:fs');
const pasta='apps-script/';
const cab=`/**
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
function v2Norm_(x){return String(x||'').trim().toUpperCase().replace(/\\s+/g,' ')}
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
      if(!/^20\\d{2}$/.test(a)||!t||!n||! /^[123]º Trimestre$/.test(tri)||!x||typeof x!=='object'||Array.isArray(x)||!Number.isInteger(rev)||rev<1)throw Error('Registro qualitativo invalido');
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
`;
// Exporta somente funções de leitura. As demais ficam nos módulos de desenvolvimento.
const mat=fs.readFileSync(pasta+'EEMA_V2_Matriculas.gs','utf8').split('function v2LayoutMatriculas_()')[0];
const hist=`function v2LayoutMatriculas_(){return 'HISTORICO_DATASHOW'}\nfunction v2MatriculasIntegradas_(ss,ano,turmas){return v2MatriculasHistorico_(ss,ano,turmas)}\n`;
const compat=fs.readFileSync(pasta+'EEMA_V2_Compatibilidade.gs','utf8');
const leitura=compat.slice(compat.indexOf('function v2HomologacaoAno_'),compat.indexOf('const EEMA_V2_CAMPOS_QUALI'));
fs.writeFileSync(pasta+'EEMA_Configuracao_Unica.gs',cab+'\n'+mat+'\n'+hist+'\n'+leitura);
