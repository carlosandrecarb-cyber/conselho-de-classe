'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),R=require('../resultados-core.js');
const importacao=(c,a,b=null,duas=false)=>({tipo:'importar',componente:c,a,b,duas});
const notas=R.C.map(c=>importacao(c,80));
test('resultados: zero, falta, limite de três, decisões e ER/EF/Arte',()=>{
 let d=R.aplicar({},'FINAL',notas);assert.equal(d.status,R.AP);
 for(const c of ['Matemática','Geografia','Ciências'])d=R.aplicar(d,'FINAL',[{tipo:'nota',componente:c,valor:0}]);
 assert.equal(d.status,R.PP);assert.equal(d.componentes.Matemática.nota,0);assert.equal(d.componentes.Matemática.notaOriginal,80);
 d=R.aplicar(d,'FINAL',[{tipo:'situacao',componente:'História',valor:R.PC}]);assert.equal(d.status,R.RP);
 d=R.aplicar(d,'FINAL',[{tipo:'geral',valor:'APROVAR_TODOS'}]);assert.equal(d.status,R.AP);assert.equal(d.componentes.Arte.situacao,R.AP);
 assert.equal(R.aplicar({},'FINAL',[importacao('Matemática',59)]).status,R.PEND);
});
test('divergências não aprovam e reimportação não apaga decisão',()=>{
 let d=R.aplicar({},'FINAL',notas);d=R.aplicar(d,'FINAL',[importacao('Matemática',40,80,true)]);
 assert.equal(d.status,R.PEND);assert.equal(d.componentes.Matemática.situacao,R.PEND);
 d=R.aplicar(d,'FINAL',[{tipo:'nota',componente:'Matemática',valor:71}]);assert.equal(d.status,R.AP);
 d=R.aplicar(d,'FINAL',[importacao('Matemática',55)]);assert.equal(d.componentes.Matemática.nota,71);assert.equal(d.status,R.PEND);
 assert.throws(()=>R.aplicar(d,'FINAL',[{tipo:'nota',componente:'Matemática',valor:101}]),/NOTA_INVALIDA/);
});
function ambiente(){
 const headers=['Ano','Turma','EstudanteID','Componente','Etapa','Situacao','Confirmado','Revisao','AtualizadoEm','AtualizadoPor','NotaOriginal','NotaConselho','SituacaoOriginal','DecisaoConselho','Justificativa','Origem','ReferenciaFonte','OperacaoID','RegistroJSON'];
 const rows={V2_RESULTADOS:[headers],V2_MATRICULAS_INTEGRADAS:[['Ano','Turma','EstudanteID','Estudante','Fonte'],['2026','6R1','ID-A','FICTICIO A','HISTORICO']],V2_AUDITORIA:[['DataHora','Autor','Operacao','Entidade','Chave','Revisao','Motivo','AnteriorJSON','NovoJSON']],V2_CONTROLE_CONSELHO:[['Ano','Turma','Trimestre','Estado']]};
 const prop={V2_RESULTADOS_HABILITADOS:'SIM'};
 function sheet(n){const r=rows[n];if(!r)return null;return {getLastColumn:()=>r[0].length,getLastRow:()=>r.length,getMaxRows:()=>10000,getRange:(start,col,ht,w)=>({getDisplayValues:()=>r.slice(start-1,start-1+ht).map(x=>x.slice(col-1,col-1+w).map(String)),setValues:v=>{assert.equal(start,r.length+1);r.push(...v)}}),getDataRange:()=>({getDisplayValues:()=>r.map(x=>x.map(String))})}}
 const ss={getSheetByName:sheet},ctx={PropertiesService:{getScriptProperties:()=>({getProperty:k=>prop[k]})},SpreadsheetApp:{flush(){}},v2HomologacaoAno_:d=>{if(String(d.ano)!=='2026')throw Error('ANO_BASE_NAO_VALIDADO');return '2026'},v2Norm_:x=>String(x||'').trim().toUpperCase(),v2Linhas_:(s,n)=>rows[n].slice(1),v2ContextoIntegrado_:()=>({modulos:['DATASHOW'],somenteLeitura:true})};
 vm.createContext(ctx);for(const f of ['resultados-core.js','apps-script/EEMA_V2_Resultados.gs'])vm.runInContext(fs.readFileSync(f,'utf8'),ctx);
 const a={email:'teste@example.invalid',perfil:'ESPECIALISTA',turmas:['6R1']},op=(id,rev,mudancas)=>({id,revisao:rev,ano:2026,funcao:'salvarResultado',dados:{turma:'6R1',trimestre:'FINAL',estudante:'FICTICIO A',mudancas}});
 return {rows,ctx,ss,a,op,prop,salvar:o=>ctx.v2SalvarResultadosLote_(ss,a,{ano:2026,operacoes:[o]}),carregar:()=>ctx.v2ResContexto_(ss,a,{ano:2026})}
}
test('salva por componente no V2_RESULTADOS, recupera após troca de turma e mantém histórico',()=>{
 const t=ambiente(),o=t.op('import-1',0,notas);let a=t.salvar(o);assert.equal(a.confirmados[0],o.id);assert.equal(t.rows.V2_RESULTADOS.length,10);
 assert.equal(t.carregar().resultadosFinais['6R1']['FICTICIO A'].status,R.AP);
 a=t.salvar(t.op('decisao-2',1,[{tipo:'nota',componente:'Matemática',valor:10}]));assert.equal(a.confirmados[0],'decisao-2');assert.equal(t.rows.V2_RESULTADOS.length,19);
 const d=t.carregar().resultadosFinais['6R1']['FICTICIO A'];assert.equal(d.status,R.PP);assert.equal(d.componentes.Matemática.notaOriginal,80);assert.equal(d.componentes.Matemática.notaConselho,10);
 assert.equal(t.rows.V2_AUDITORIA.length,5);assert.equal(t.rows.V2_MATRICULAS_INTEGRADAS.length,2);
});
test('reenvio não duplica, conflito impede sobrescrever e finalização bloqueia edição',()=>{
 const t=ambiente(),o=t.op('import-1',0,notas);t.salvar(o);t.salvar(o);assert.equal(t.rows.V2_RESULTADOS.length,10);
 assert.equal(t.salvar(t.op('antiga',0,notas)).falhas[0].codigo,'CONFLITO_REVISAO');
 t.rows.V2_CONTROLE_CONSELHO.push(['2026','6R1','FINAL','FINALIZADO']);assert.equal(t.salvar(t.op('nova',1,notas)).falhas[0].codigo,'CONSELHO_FINALIZADO');
});
test('falha após gravar e antes da confirmação de auditoria é reconciliada no reenvio',()=>{
 const t=ambiente(),o=t.op('import-1',0,notas);t.salvar(o);t.rows.V2_AUDITORIA.pop();
 assert.throws(()=>t.carregar(),/AUDITORIA_PENDENTE/);assert.equal(t.salvar(o).confirmados[0],o.id);assert.equal(t.rows.V2_RESULTADOS.length,10);assert.equal(t.carregar().resultadosFinais['6R1']['FICTICIO A'].status,R.AP);
});
test('não grava em modo histórico, docente ou estudante sem matrícula',()=>{
 const t=ambiente(),o=t.op('import-1',0,notas);t.prop.V2_RESULTADOS_HABILITADOS='NAO';assert.throws(()=>t.salvar(o),/ACESSO_NEGADO/);t.prop.V2_RESULTADOS_HABILITADOS='SIM';
 assert.throws(()=>t.ctx.v2SalvarResultadosLote_(t.ss,{...t.a,perfil:'PROFESSOR'},{ano:2026,operacoes:[o]}),/ACESSO_NEGADO/);
 o.dados.estudante='FICTICIO DESCONHECIDO';assert.equal(t.salvar(o).falhas[0].codigo,'ESTUDANTE_INVALIDO');assert.equal(t.rows.V2_RESULTADOS.length,1);
});
test('servidor exige conferência de origem em outra turma e persiste a referência',()=>{
 const t=ambiente(),mudanca={tipo:'importar_cruzado',componente:'Matemática',periodos:[{rotulo:'Total final',origens:[{arquivo:'A',aba:'6R2',linha:7,coluna:6,nota:70}],excesso:false}],cruzado:true,vinculoConferido:false};
 assert.equal(t.salvar(t.op('nao-conferido',0,[mudanca])).falhas[0].codigo,'VINCULO_NAO_CONFERIDO');
 assert.equal(t.salvar(t.op('tentativa-ocultar',0,[{...mudanca,cruzado:false,vinculoConferido:true}])).falhas[0].codigo,'VINCULO_NAO_CONFERIDO');
 const a=t.salvar(t.op('conferido',0,[{...mudanca,vinculoConferido:true}]));assert.equal(a.confirmados[0],'conferido');
 const x=t.carregar().resultadosFinais['6R1']['FICTICIO A'].componentes.Matemática;assert.equal(x.nota,70);assert.equal(x.referenciasFonte[0].aba,'6R2');assert.equal(x.cruzado,true);
 const row=t.rows.V2_RESULTADOS.find(r=>r[3]==='Matemática');assert.equal(JSON.parse(row[16])[0].aba,'6R2');
});
test('alerta de nota ausente é salvo e recuperado sem criar nota zero',()=>{
 const t=ambiente(),m={tipo:'importar_cruzado',componente:'Matemática',periodos:[{rotulo:'Total final',origens:[],excesso:false}],cruzado:false};
 assert.equal(t.salvar(t.op('sem-nota',0,[m])).confirmados[0],'sem-nota');
 const x=t.carregar().resultadosFinais['6R1']['FICTICIO A'].componentes.Matemática;assert.equal(x.nota,null);assert.equal(x.situacao,R.PEND);assert.match(x.alertaFonte,/Total final/);
});
