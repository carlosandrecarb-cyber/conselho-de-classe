'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function mock(){
 const dados={BASE_ESTUDANTES:[['1','ESTUDANTE FICTÍCIO','7R1']],V2_CONTROLE_CONSELHO:[['2026','7R1','3º Trimestre','EM_ANDAMENTO']],V2_DATASHOW:[['2026','7R1','3º Trimestre','ESTUDANTE FICTÍCIO','{"atencao":"Mantém a atenção"}','','',0,'EM_ANDAMENTO',2,'']],V2_AUDITORIA:[]};
 const props={V2_HOMOLOGACAO:'SIM',V2_ANO_BASE:'2026'};
 const a={email:'teste@example.invalid',perfil:'ESPECIALISTA',turmas:['7R1']};
 const norm=x=>String(x||'').trim().toUpperCase();
 const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},v2Linhas_:(ss,n)=>dados[n],v2Norm_:norm,v2Periodo_:(a,d)=>{if(!a.turmas.includes(d.turma))throw Error('TURMA_NAO_AUTORIZADA');return {ano:d.ano,turma:d.turma,tri:d.trimestre}},v2Chave_:(r,k)=>r[0]===k.ano&&r[1]===k.turma&&r[2]===k.tri,
  v2SalvarDatashow_:(ss,a,d)=>{if(dados.V2_CONTROLE_CONSELHO[0][3]==='FINALIZADO')throw Error('CONSELHO_FINALIZADO');const r=dados.V2_DATASHOW[0];if(d.revisao!==r[9])throw Error('CONFLITO_REVISAO');r[4]=JSON.stringify({...JSON.parse(r[4]),...d.registro});r[9]++;dados.V2_AUDITORIA.push(['',a.email,'SALVAR_DATASHOW_CONCLUIDO','DATASHOW',JSON.stringify([d.ano,d.turma,d.trimestre,d.estudante]),r[9]]);return {revisao:r[9]}}};
 vm.createContext(ctx);vm.runInContext(fs.readFileSync('apps-script/EEMA_V2_Compatibilidade.gs','utf8'),ctx);
 return {ctx,dados,a,props};
}
const op=(revisao=2)=>({id:'teste-1',funcao:'salvarAvaliacao',ano:2026,revisao,dados:{turma:'7R1',trimestre:'3º Trimestre',estudante:'ESTUDANTE FICTÍCIO',atencao:'Às vezes se distrai'}});
test('mantém o Datashow V2 e impede trocar o ano sem base validada',()=>{const {ctx,a}=mock();const x=ctx.v2ContextoIntegrado_({},a,{ano:2026});assert.equal(x.avaliacoes['7R1']['ESTUDANTE FICTÍCIO']['3º Trimestre'].atencao,'Mantém a atenção');assert.equal(x.revisoes['7R1|ESTUDANTE FICTÍCIO|3º Trimestre'],2);assert.throws(()=>ctx.v2ContextoIntegrado_({},a,{ano:2027}),/ANO_BASE_NAO_VALIDADO/);assert.throws(()=>ctx.v2ContextoIntegrado_({},{...a,perfil:'PROFESSOR'},{ano:2026}),/ACESSO_NEGADO/)});
test('reenvio após perda de resposta não grava duplicado; conflito preservado',()=>{const {ctx,a,dados}=mock(),o=op();const r=ctx.v2SalvarDatashowLoteIntegrado_({},a,{ano:2026,operacoes:[o]});assert.equal(r.confirmados[0],o.id);assert.equal(dados.V2_DATASHOW[0][9],3);const retry=ctx.v2SalvarDatashowLoteIntegrado_({},a,{ano:2026,operacoes:[o]});assert.equal(retry.confirmados[0],o.id);assert.equal(dados.V2_DATASHOW[0][9],3);const conflict=ctx.v2SalvarDatashowLoteIntegrado_({},a,{ano:2026,operacoes:[{...o,dados:{...o.dados,atencao:'Distrai-se com frequência'}}]});assert.equal(conflict.falhas[0].codigo,'CONFLITO_REVISAO')});
test('conselho finalizado não admite escrita',()=>{const {ctx,a,dados}=mock();dados.V2_CONTROLE_CONSELHO[0][3]='FINALIZADO';const r=ctx.v2SalvarDatashowLoteIntegrado_({},a,{ano:2026,operacoes:[op()]});assert.equal(r.falhas[0].codigo,'CONSELHO_FINALIZADO');assert.equal(dados.V2_DATASHOW[0][9],2)});
