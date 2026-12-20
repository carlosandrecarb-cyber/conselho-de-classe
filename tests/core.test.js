const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const store=()=>{const m={};return Object.assign(m,{getItem(k){return this[k]??null},setItem(k,v){this[k]=String(v)},removeItem(k){delete this[k]}})};
global.window=global;global.localStorage=store();global.sessionStorage=store();global.addEventListener=()=>{};global.dispatchEvent=()=>{};global.CustomEvent=class{};
vm.runInThisContext(fs.readFileSync('eema-integracao.js','utf8'));
const E=EEMA;E.setAno(2026);E.seedDemo();
assert.deepEqual(E.turmas(),['7R1']);let db=E.ler('mestra_resultados_final_7R1',{}),a=db['ANA DEMONSTRAÇÃO'],b=db['BRUNO DEMONSTRAÇÃO'],c=db['CARLA DEMONSTRAÇÃO'];
assert.equal(a.status,E.AP);assert.equal(b.status,E.PP);assert.equal(c.status,E.REP);
assert.equal(E.normalizarFinal({}).status,E.PEND);assert.equal(E.normalizarFinal({status:E.PP}).status,E.PEND);
assert.equal(E.normalizarFinal({status:'PROVA JANEIRO'}).status,E.PEND);
assert.equal(E.deliberar(b,'Matemática','nota',71).componentes.Matemática.situacao,E.AP+' PELO CONSELHO');
assert.equal(E.deliberar(c,null,'todos_aprovar').status,E.AP);
assert.equal(E.normalizarFinal({...a,decisaoFinal:E.REP,justificativaFinal:'Registro de teste'}).status,E.REP);
const reg=Object.values(E.ler('mestra_banco_registros',{})).find(r=>r.estudante==='BRUNO DEMONSTRAÇÃO'&&r.trimestre==='2º Trimestre');
assert.equal(reg.encEscola.length,12);assert.ok(reg.encFamilia.length>0);
E.gravar('teste','ano 2026');E.setAno(2027);assert.equal(E.ler('teste',null),null);E.setAno(2026);assert.equal(E.ler('teste',null),'ano 2026');
console.log('PASS: três resultados; não conferido; decisão; ações; orientação automática; separação por ano.');
// Resultado geral legado sozinho não prova aprovação dos nove componentes.
assert.equal(E.normalizarFinal({status:E.AP}).status,E.PEND);
assert.equal(E.normalizarFinal({status:E.PP,prog:'MAT'}).status,E.PEND);
assert.equal(E.normalizarFinal({status:E.PP,prog:''}).componentes.Matemática.situacao,E.PEND);
// Consultas de histórico autenticadas não deixam dados pessoais persistentes.
sessionStorage.setItem('eema-v3:endpoint','/api/conselho');
sessionStorage.setItem('eema-v3:sessao',JSON.stringify({token:'ficticio',email:'teste@example.invalid'}));
E.applyData({ano:2026,turmas:['6R1'],somenteLeitura:true,estudantes:{'6R1':[{nome:'FIC-HISTORICO'}]}});
const chave=E.key('mestra_estudantes_6R1');assert.equal(localStorage.getItem(chave),null);assert.ok(sessionStorage.getItem(chave));E.logout();assert.equal(sessionStorage.getItem(chave),null);
