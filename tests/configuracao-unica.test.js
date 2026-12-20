'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function ambiente(){
 const props={},logs=[],sheets={
  V2_DATASHOW:[['Ano','Turma','Trimestre','Estudante','RegistroJSON','LinhaLegada','DataLegada','QuantidadeLancamentos','Estado','Revisao','MigradoEm'],['2026','6R1','2º Trimestre','FICTICIO','{"atencao":"Mantém a atenção"}','','','','EM_ANDAMENTO','1','']],
  V2_CONTROLE_CONSELHO:[['Ano','Turma','Trimestre','Estado','EstudanteReferencia','Revisao','AtualizadoEm','AtualizadoPor','MotivoReabertura']],
  V2_ACESSOS:[['Email','Perfil','Ativo','AtualizadoEm','AtualizadoPor'],['equipe@example.invalid','ESPECIALISTA','SIM','',''],['prof@example.invalid','PROFESSOR','SIM','','']]
 };
 let nome='EEMA - HOMOLOGACAO',uuid=0;
 const ss={getName:()=>nome,getId:()=>'copia',getSheetByName:n=>{
  const rows=sheets[n];return rows?{getLastColumn:()=>rows[0].length,getRange:()=>({getDisplayValues:()=>[rows[0]]}),getDataRange:()=>({getDisplayValues:()=>rows})}:null
 }};
 const ctx={console:{log:x=>logs.push(x)},SpreadsheetApp:{getActiveSpreadsheet:()=>ss,openById:id=>{assert.equal(id,'copia');return ss}},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k],setProperty:(k,v)=>props[k]=v,setProperties:o=>Object.assign(props,o)})},Utilities:{getUuid:()=>('00000000-0000-0000-0000-'+String(++uuid).padStart(12,'0'))},LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},ContentService:{MimeType:{JSON:'json'},createTextOutput:x=>({setMimeType:()=>JSON.parse(x)})}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('apps-script/EEMA_Configuracao_Unica.gs','utf8'),ctx);
 return {ctx,props,sheets,logs,renomeia:n=>nome=n,post:p=>ctx.doPost({postData:{contents:JSON.stringify(p)}})};
}
test('configuração única recusa planilha fora da cópia e mantém outro banco intocado',()=>{
 const a=ambiente();a.renomeia('Banco oficial');assert.throws(()=>a.ctx.prepararIntegracaoEEMA(),/copia/);assert.deepEqual(a.props,{});
 a.renomeia('EEMA - HOMOLOGACAO');a.props.V2_PLANILHA_ID='original';assert.throws(()=>a.ctx.prepararIntegracaoEEMA(),/outro banco/);assert.equal(a.props.V2_PLANILHA_ID,'original')
});
test('configuração verifica estrutura, preserva células, não registra segredo e é repetível',()=>{
 const a=ambiente(),antes=JSON.stringify(a.sheets);const r=a.ctx.prepararIntegracaoEEMA();assert.equal(r.registros,1);assert.equal(r.escrita,false);const s=a.props.V2_GATEWAY_SECRET;assert.ok(s.length>32);a.ctx.prepararIntegracaoEEMA();assert.equal(a.props.V2_GATEWAY_SECRET,s);assert.equal(JSON.stringify(a.sheets),antes);assert.ok(!a.logs.join('').includes(s))
});
test('consulta autenticada de especialista funciona; docentes e toda escrita são recusados',()=>{
 const a=ambiente();a.ctx.prepararIntegracaoEEMA();const p={gateway:a.props.V2_GATEWAY_SECRET,email:'equipe@example.invalid',funcao:'carregarContextoIntegradoV2',dados:{ano:2026}};
 assert.equal(a.post({...p,gateway:'errado'}).codigo,'NAO_AUTORIZADO');assert.equal(a.post({...p,email:'prof@example.invalid'}).codigo,'ACESSO_NEGADO');
 const r=a.post(p);assert.equal(r.sucesso,true);assert.equal(r.dados.somenteLeitura,true);assert.equal(r.dados.periodosQualitativos['2º Trimestre'],1);
 for(const f of ['salvarDatashowLoteV2','salvarDatashowV2','salvarResultadosV2'])assert.equal(a.post({...p,funcao:f}).codigo,'OPERACAO_NAO_HABILITADA');
 a.renomeia('Banco oficial');assert.equal(a.post(p).codigo,'BANCO_INCORRETO')
});
test('duplicidade ou cabeçalho divergente não habilita configuração',()=>{
 const a=ambiente();a.sheets.V2_DATASHOW.push([...a.sheets.V2_DATASHOW[1]]);assert.throws(()=>a.ctx.prepararIntegracaoEEMA(),/duplicado/);assert.deepEqual(a.props,{});
 const b=ambiente();b.sheets.V2_DATASHOW[0][3]='Outro';assert.throws(()=>b.ctx.prepararIntegracaoEEMA(),/Estrutura divergente/);assert.deepEqual(b.props,{})
});
