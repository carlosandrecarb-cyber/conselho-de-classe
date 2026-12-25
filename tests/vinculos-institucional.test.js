const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),V=require('../vinculos-ded.js');
const src=fs.readFileSync('apps-script/EEMA_Acesso_Institucional.gs','utf8');
const aba=(nome,nomes)=>({nome,linhas:[[],[],[],[],['','Matemática'],[],...nomes.map(n=>[n,78])]});
const cadastro=[{id:'a',nome:'ALUNO A',turma:'6R2'},{id:'b',nome:'ALUNO B',turma:'6R4'}];const turmas=['6R2','6R4'];
const fontes=[{id:'A',abas:[aba('6 REG 2',['ALUNO A'])]},{id:'B',abas:[aba('6R4',['ALUNO A','ALUNO B'])]}];
test('conferência global lista só estudante em outra turma, não deduz destino',()=>{
 const r=V.suspeitos(fontes,cadastro,turmas);assert.equal(r.itens.length,1);assert.equal(r.itens[0].nome,'ALUNO A');assert.deepEqual(r.itens[0].sugestoes,turmas);assert.equal(r.ambiguos.length,0);
 const mov=[{...cadastro[0],turma:'6R4',vinculoEvidencia:r.itens[0].evidencia},cadastro[1]];assert.equal(V.suspeitos(fontes,mov,turmas).itens.length,0);
 assert.equal(V.suspeitos(fontes,[...cadastro,{id:'c',nome:'ALUNO A',turma:'6R4'}],turmas).ambiguos.length,1)
});
function ambiente(){
 const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>({V2_ANO_BASE:'2026',V2_HOMOLOGACAO:'SIM',V2_RESULTADOS_HABILITADOS:'SIM'})[k]})},SpreadsheetApp:{flush(){}}});vm.runInContext(src,ctx);
 const headers=vm.runInContext('EEMA_RES_HEADERS',ctx);
 const dados={V2_MATRICULAS_INTEGRADAS:[['Ano','Turma','EstudanteID','Estudante','Fonte'],['2026','6R2','a','ALUNO A','HISTORICO'],['2026','6R4','b','ALUNO B','HISTORICO']],V2_RESULTADOS:[Array.from(headers)],V2_CONTROLE_CONSELHO:[['Ano']],V2_AUDITORIA:[['Data']]};
 function sheet(n){const rows=dados[n];if(!rows)return null;return {getLastColumn:()=>Math.max(0,...rows.map(r=>r.length)),getLastRow:()=>rows.length,getMaxRows:()=>1000,insertRowsAfter(){},setFrozenRows(){},getDataRange:()=>({getDisplayValues:()=>rows.map(r=>r.map(String))}),getRange:(r,c,nr,nc)=>({getDisplayValues:()=>rows.slice(r-1,r-1+nr).map(a=>a.slice(c-1,c-1+nc).map(String)),setValues:vs=>vs.forEach((a,i)=>{rows[r-1+i]=Array.from(a)})})}}
 const ss={getSheetByName:sheet,insertSheet:n=>{dados[n]=[];return sheet(n)}};
 ctx.v2ContextoIntegrado_=()=>({modulos:['DATASHOW'],avaliacoes:{'6R2':{'ALUNO A':{'2º Trimestre':{disciplina:'FICTICIO'}}}},revisoes:{}});
 const a={perfil:'ESPECIALISTA',email:'teste@example.invalid',turmas},decisao={id:'a',anterior:'6R2',destino:'6R4',evidencia:'["A/6R2","B/6R4"]'};
 const decidir=x=>ctx.v2ConferirVinculos_(ss,a,{ano:'2026',decisoes:[x]});
 return {ctx,dados,ss,a,decisao,decidir,contexto:()=>ctx.v2ResContexto_(ss,a,{ano:'2026'})}
}
test('grava vínculo separado, mantém matrícula histórica e disponibiliza datashow na turma confirmada',()=>{
 const t=ambiente();let r=t.decidir(t.decisao);assert.equal(r.confirmados[0],'a');assert.equal(t.dados.V2_VINCULOS_TURMA.length,2);assert.equal(t.dados.V2_MATRICULAS_INTEGRADAS[1][1],'6R2');
 let c=t.contexto();assert.equal(c.estudantes['6R2'].length,0);assert.equal(c.estudantes['6R4'].find(a=>a.id==='a').origemTurma,'6R2');assert.equal(c.avaliacoes['6R4']['ALUNO A']['2º Trimestre'].disciplina,'FICTICIO');
 assert.equal(t.decidir(t.decisao).confirmados[0],'a');assert.equal(t.dados.V2_VINCULOS_TURMA.length,2);
});
test('não transfere estudante com decisão existente ou turma finalizada',()=>{
 const t=ambiente();const x=t.ctx.v2SalvarResultadosLote_(t.ss,t.a,{ano:'2026',operacoes:[{id:'a1',ano:'2026',revisao:0,funcao:'salvarResultado',dados:{turma:'6R2',trimestre:'FINAL',estudante:'ALUNO A',mudancas:[{tipo:'nota',componente:'Matemática',valor:75}]}}]});
 assert.equal(x.confirmados[0],'a1');assert.equal(t.decidir(t.decisao).falhas[0].codigo,'VINCULO_COM_RESULTADO');assert.equal(t.dados.V2_VINCULOS_TURMA,undefined);
 const t2=ambiente();t2.dados.V2_CONTROLE_CONSELHO.push(['2026','6R4','FINAL','FINALIZADO']);assert.equal(t2.decidir(t2.decisao).falhas[0].codigo,'VINCULO_COM_RESULTADO')
});
test('resultado lançado após confirmar o vínculo usa a nova turma e o mesmo ID',()=>{
 const t=ambiente();t.decidir(t.decisao);
 const x=t.ctx.v2SalvarResultadosLote_(t.ss,t.a,{ano:'2026',operacoes:[{id:'a2',ano:'2026',revisao:0,funcao:'salvarResultado',dados:{turma:'6R4',trimestre:'FINAL',estudante:'ALUNO A',mudancas:[{tipo:'nota',componente:'Matemática',valor:75}]}}]});
 assert.equal(x.confirmados[0],'a2');assert.equal(t.dados.V2_RESULTADOS[1][1],'6R4');assert.equal(t.dados.V2_RESULTADOS[1][2],'a');
 const c=t.contexto();assert.equal(c.resultadosFinais['6R4']['ALUNO A'].componentes.Matemática.nota,75)
});
