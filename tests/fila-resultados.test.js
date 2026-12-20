'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
function env(){
 const storage=()=>{const s={};return Object.assign(s,{getItem(k){return this[k]??null},setItem(k,v){this[k]=String(v)},removeItem(k){delete this[k]}})};
 const localStorage=storage(),sessionStorage=storage(),calls=[],stub={erro:false},ctx={localStorage,sessionStorage,CustomEvent:class{},addEventListener(){},dispatchEvent(){},crypto:{randomUUID:()=>String(++stub.i)},setTimeout(){},clearTimeout(){},fetch:async(_url,opts)=>{
  const p=JSON.parse(opts.body);calls.push(p);if(stub.erro)throw Error('offline');
  const ops=p.dados.operacoes;return {ok:true,json:async()=>({sucesso:true,dados:{confirmados:ops.map(o=>o.id),revisoes:Object.fromEntries(ops.map(o=>[o.id,{chave:o.chave,revisao:o.revisao+1}]))}})};
 }};
 stub.i=0;vm.createContext(ctx);vm.runInContext(fs.readFileSync('eema-integracao.js','utf8'),ctx);
 const E=ctx.EEMA;E.setAno(2026);sessionStorage.setItem('eema-v3:endpoint','/api/conselho');sessionStorage.setItem('eema-v3:sessao',JSON.stringify({email:'ficticio@example.invalid',token:'ficticio',perfil:'supervisor'}));
 E.applyData({ano:2026,turmas:['6R1'],resultadosEditaveis:true,somenteLeitura:true,revisoesResultados:{'6R1|FICTICIO|FINAL':2}});
 return {E,calls,stub,localStorage};
}
test('fila mantém ações sucessivas e revisões, reenvia após queda de conexão',async()=>{
 const {E,calls,stub,localStorage}=env(),d={turma:'6R1',estudante:'FICTICIO',trimestre:'FINAL',mudancas:[{tipo:'nota',componente:'Matemática',valor:70}]};
 assert.equal(E.enqueue('salvarResultado',d,'id').pendente,true);assert.equal(E.enqueue('salvarResultado',{...d,mudancas:[{tipo:'nota',componente:'Ciências',valor:80}]},'id').pendente,true);
 assert.equal(E.countPending(),2);stub.erro=true;assert.ok((await E.flush()).erro);assert.equal(E.countPending(),2);
 stub.erro=false;await E.flush();assert.equal(E.countPending(),1);await E.flush();assert.equal(E.countPending(),0);
 assert.equal(calls[0].funcao,'salvarResultadosLoteV2');assert.equal(calls[0].dados.operacoes[0].id,calls[1].dados.operacoes[0].id);assert.equal(calls[1].dados.operacoes[0].revisao,2);assert.equal(calls[2].dados.operacoes[0].revisao,3);
});
