'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),I=require('../importacao-ded.js'),R=require('../resultados-core.js');
const aluno={nome:'FICTICIO A'};
const aba=(nome,notas,alunoNome=aluno.nome)=>({nome,linhas:[[],[],[],[],['Estudante','Matemática',null,null,null,null,'Geografia'],[],[alunoNome,...notas]]});
function analisa(abas,etapa='3º Trimestre',cadastro=[aluno],fontes=null){
 return I.analisar({fontes:fontes||[{id:'A',abas}],turma:'7R2',etapa,estudantes:[aluno],cadastro})
}
const mat=a=>a.resultado[0].componentes.find(c=>c.componente==='Matemática');
const m=(a,conf=true)=>{const x=mat(a);return {tipo:'importar_cruzado',componente:'Matemática',periodos:x.periodos,ambiguo:a.resultado[0].ambiguo,cruzado:x.cruzado,vinculoConferido:conf}};
test('mudança de turno: reúne trimestres em abas distintas sem duplicar notas iguais',()=>{
 const a=analisa([aba('7R1',[20,25,null]),aba('7R2',[20,null,30])]);assert.equal(a.resumo.cruzados,1);assert.deepEqual(mat(a).faltas,[]);
 const x=R.aplicar({},'3º Trimestre',[m(a)]).componentes.Matemática;assert.equal(x.nota,75);assert.equal(x.situacao,'APROVADO');assert.equal(x.cruzado,true);assert.equal(x.referenciasFonte.length,4);
 assert.throws(()=>R.aplicar({},'3º Trimestre',[m(a,false)]),/VINCULO_NAO_CONFERIDO/);
});
test('cruza duas planilhas e mantém zero como valor legítimo',()=>{
 const a=analisa([],'2º Trimestre',[aluno],[{id:'A',abas:[aba('7R1',[0,null])]},{id:'B',abas:[aba('7R2',[null,30])]}]);
 assert.equal(R.aplicar({},'2º Trimestre',[m(a)]).componentes.Matemática.nota,30);
 const zero=analisa([aba('7R2',[0])],'1º Trimestre');assert.equal(R.aplicar({},'1º Trimestre',[m(zero)]).componentes.Matemática.nota,0)
});
test('notas não encontradas permanecem pendentes; uma importação incompleta não apaga a nota anterior',()=>{
 const a=analisa([aba('7R2',[20,null,30])]);assert.deepEqual(mat(a).faltas,['2º Trimestre']);
 const x=R.aplicar({},'3º Trimestre',[m(a)]).componentes.Matemática;
 assert.equal(x.nota,null);assert.equal(x.situacao,R.PEND);assert.match(x.alertaFonte,/2º Trimestre/);
 const base=R.aplicar({},'3º Trimestre',[{tipo:'importar',componente:'Matemática',a:75,duas:false}]);
 const r=R.aplicar(base,'3º Trimestre',[m(a)]).componentes.Matemática;assert.equal(r.notaOriginal,75);assert.equal(r.situacao,R.PEND);
});
test('valores diferentes para o mesmo período não são somados nem escolhidos',()=>{
 const a=analisa([aba('7R1',[21]),aba('7R2',[28])],'1º Trimestre');assert.deepEqual(mat(a).conflitos,['1º Trimestre']);
 const r=R.aplicar({},'1º Trimestre',[m(a)]).componentes.Matemática;assert.equal(r.nota,null);assert.equal(r.situacao,R.PEND);assert.match(r.alertaFonte,/divergentes/)
});
test('não cruza homônimos ou duas linhas de mesmo nome na mesma aba',()=>{
 const a=analisa([aba('7R1',[25])],'1º Trimestre',[aluno,{nome:aluno.nome,matricula:'outro'}]);assert.equal(a.resultado[0].ambiguo,true);assert.equal(a.resumo.cruzados,0);
 assert.match(R.aplicar({},'1º Trimestre',[m(a)]).componentes.Matemática.alertaFonte,/Identidade não confirmada/);
 const b=aba('7R2',[25]);b.linhas.push([aluno.nome,30]);
 assert.equal(analisa([b],'1º Trimestre').resultado[0].ambiguo,true)
});
test('resultado final usa apenas total final explícito, sem inventar total quando falta EI',()=>{
 const a=analisa([aba('7R1',[20,25,30,null,null]),aba('7R2',[null,null,null,null,80])],'FINAL');
 assert.equal(R.aplicar({},'FINAL',[m(a)]).componentes.Matemática.nota,80);
 const b=analisa([aba('7R1',[20,25,30,null,null])],'FINAL');
 assert.equal(R.aplicar({},'FINAL',[m(b)]).componentes.Matemática.nota,null);
 assert.deepEqual(mat(b).faltas,['Total final'])
});
test('aba vazia não produz vínculo de transferência e ausência de todas as notas é sinalizada',()=>{
 const a=analisa([aba('7R1',[null,null,null])]);assert.equal(a.resumo.cruzados,0);assert.equal(a.resumo.notasAusentes,9);
 assert.equal(R.aplicar({},'3º Trimestre',[m(a)]).componentes.Matemática.situacao,R.PEND)
});
