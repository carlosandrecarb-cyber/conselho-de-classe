'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const comps=['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'];
const v2=['Ano','Turma','EstudanteID','Componente','Etapa','Situacao','Confirmado','Revisao','AtualizadoEm','AtualizadoPor'];
function ambiente(){
 const tabelas={
 BASE_ESTUDANTES:[['DATA_HORA','ANO_LETIVO','TURMA','DADOS_ALUNOS_JSON'],['','2026','7R1','{"nome":"ALUNO FICTICIO","numero":1,"id":"FIC-1"}']],
 RESULTADOS_TRIMESTRAIS:[['Data_Atualização','Turma','Trimestre','Nome do Estudante',...comps],['','7R1','1º Trimestre','ALUNO FICTICIO','APROVADO']],
 PONTOS_DED:[['Turma','Trimestre','Estudante',...comps],['7R1','1º Trimestre','ALUNO FICTICIO','0','12,5','']],
 RESULTADOS_FINAIS:[['Data_Atualização','Turma','Nome do Estudante','Situação Final','Progressões Parciais'],['','7R1','ALUNO FICTICIO','APROVADO(A)','']],
 V2_RESULTADOS:[v2]};
 const props={V2_HOMOLOGACAO:'SIM',V2_ANO_LEGADO_RESULTADOS:'2026'};
 const ss={getSheetByName:n=>tabelas[n]?{getLastColumn:()=>tabelas[n][0].length,getRange:()=>({getDisplayValues:()=>[tabelas[n][0]]})}:null};
 const ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},v2Norm_:v=>String(v||'').trim().toUpperCase(),v2Linhas_:(_,n)=>tabelas[n].slice(1)};
 vm.createContext(ctx);for(const f of ['EEMA_V2_Matriculas.gs','EEMA_V2_Plano_Resultados.gs'])vm.runInContext(fs.readFileSync('apps-script/'+f,'utf8'),ctx);
 return {ctx,ss,tabelas,props}
}
test('plano une pontos e situações por matrícula, mantém zero e não aprova automaticamente',()=>{const {ctx,ss,tabelas}=ambiente(),antes=JSON.stringify(tabelas),p=ctx.v2PlanoResultadosLegados_(ss,2026,['7R1']);assert.equal(p.resumo.candidatosComponente,2);assert.equal(p.candidatosPrivados[0].notaOriginal,0);assert.equal(p.candidatosPrivados[0].situacaoOriginal,'APROVADO');assert.equal(p.candidatosPrivados[0].confirmado,false);assert.equal(p.geraisPrivados[0].confirmado,false);assert.equal(p.resumo.prontoParaMigrar,false);assert.equal(JSON.stringify(tabelas),antes)});
test('ano legado não confirmado, matrícula sem ID e cabeçalho divergente não migram',()=>{const {ctx,ss,tabelas,props}=ambiente();delete props.V2_ANO_LEGADO_RESULTADOS;assert.throws(()=>ctx.v2PlanoResultadosLegados_(ss,2026,['7R1']),/ANO_LEGADO_NAO_VALIDADO/);props.V2_ANO_LEGADO_RESULTADOS='2026';tabelas.BASE_ESTUDANTES[1][3]='{"nome":"ALUNO FICTICIO"}';const p=ctx.v2PlanoResultadosLegados_(ss,2026,['7R1']);assert.equal(p.resumo.semId,3);assert.equal(p.resumo.candidatosComponente,0);tabelas.PONTOS_DED[0][0]='Outra coluna';assert.throws(()=>ctx.v2PlanoResultadosLegados_(ss,2026,['7R1']),/CABECALHO_RESULTADO_DIVERGENTE/)});
test('divergências e duplicidades identificadas sem alterar a fonte',()=>{const {ctx,ss,tabelas}=ambiente();tabelas.PONTOS_DED.push(['7R1','1º Trimestre','ALUNO FICTICIO','10']);tabelas.PONTOS_DED.push(['7R1','1º Trimestre','NOME NAO CADASTRADO','10']);const p=ctx.v2PlanoResultadosLegados_(ss,2026,['7R1']);assert.equal(p.resumo.duplicidades,1);assert.equal(p.resumo.semMatricula,1);assert.equal(p.candidatosPrivados[0].notaOriginal,0)});
