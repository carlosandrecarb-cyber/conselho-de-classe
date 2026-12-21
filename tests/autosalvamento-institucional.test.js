const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('apps-script/EEMA_Acesso_Institucional.gs','utf8'),ctx);
const core=vm.runInContext('EEMA_DIRETO_JS.core',ctx),matriz=vm.runInContext('EEMA_DIRETO_PAGINAS.matriz',ctx);
const R=require('../resultados-core.js');
function ambiente(){
 const s={};Object.defineProperties(s,{getItem:{value:k=>s[k]??null},setItem:{value:(k,v)=>{s[k]=String(v)}},removeItem:{value:k=>delete s[k]}});
 const bank={},revisoes={},ids=new Set(),st={offline:false,i:0,batches:0};
 const cadastro={'6R1':Array.from({length:23},(_,i)=>({nome:'FICTICIO '+i})), '6R2':[{nome:'OUTRA TURMA'}]};
 const page=()=>{
  function answer(fn,d,ano){if(st.offline)throw Error('offline');if(fn==='carregarContextoIntegradoV2')return {sucesso:true,dados:{ano,turmas:Object.keys(cadastro),estudantes:cadastro,resultadosEditaveis:true,somenteLeitura:true,revisoesResultados:{...revisoes},registrosResultados:{...bank},resultadosFinais:Object.fromEntries(Object.keys(cadastro).map(t=>[t,Object.fromEntries(Object.entries(bank).filter(([k])=>k.startsWith(t+'|')).map(([k,v])=>[k.split('|')[1],v]))]))}};
   st.batches++;const cs=[],rv={},falhas=[];for(const o of d.operacoes){const k=o.chave;if(!ids.has(o.id)){if((revisoes[k]||0)!==o.revisao){falhas.push({codigo:'CONFLITO_REVISAO',id:o.id});continue}bank[k]=R.aplicar(bank[k]||{},o.dados.trimestre,o.dados.mudancas);revisoes[k]=(revisoes[k]||0)+1;ids.add(o.id)}cs.push(o.id);rv[o.id]={chave:k,revisao:revisoes[k]}}
   return {sucesso:true,dados:{confirmados:cs,revisoes:rv,falhas}};
  }
  const run={withSuccessHandler(ok){return {withFailureHandler(bad){return {eemaDiretoRPC(fn,d,ano){Promise.resolve().then(()=>answer(fn,d,ano)).then(ok,bad)}}}}}};
  const p=vm.createContext({localStorage:s,EEMA_DIRECT:{ano:2026,email:'ficticio@example.invalid',baseUrl:'https://script.google.com/macros/s/ficticio/exec',escopo:'teste'},google:{script:{run}},crypto:{randomUUID:()=>String(++st.i)},setTimeout(){},clearTimeout(){},addEventListener(){},dispatchEvent(){},CustomEvent:class{}});
  vm.runInContext(core,p);return p.EEMA;
 };
 return {page,bank,st};
}
test('lotes inteiros são confirmados, troca de turma e nova sessão recuperam a nota do servidor',async()=>{
 const t=ambiente(),E=t.page();assert.equal((await E.sync()).sucesso,true);
 for(let i=0;i<23;i++)assert.ok(E.enqueue('salvarResultado',{turma:'6R1',estudante:'FICTICIO '+i,trimestre:'FINAL',mudancas:[{tipo:'nota',componente:'Matemática',valor:70+i}]},'a'+i).pendente);
 E.enqueue('salvarResultado',{turma:'6R2',estudante:'OUTRA TURMA',trimestre:'FINAL',mudancas:[{tipo:'nota',componente:'Geografia',valor:82}]},'b');
 assert.equal(E.countPending(),24);assert.equal((await E.flushAll()).sucesso,true);assert.equal(E.countPending(),0);assert.equal(t.st.batches,3);
 const E2=t.page();assert.equal((await E2.sync()).sucesso,true);assert.equal(E2.ler('mestra_resultados_final_6R1',{})['FICTICIO 0'].componentes.Matemática.nota,70);assert.equal(E2.ler('mestra_resultados_final_6R2',{})['OUTRA TURMA'].componentes.Geografia.nota,82);
});
test('queda de conexão preserva fila entre páginas e reenvia sem duplicar',async()=>{
 const t=ambiente(),E=t.page();await E.sync();E.enqueue('salvarResultado',{turma:'6R1',estudante:'FICTICIO 0',trimestre:'FINAL',mudancas:[{tipo:'nota',componente:'Matemática',valor:75}]},'x');
 t.st.offline=true;assert.ok((await E.flushAll()).erro);assert.equal(E.countPending(),1);
 const E2=t.page();assert.equal(E2.countPending(),1);t.st.offline=false;assert.equal((await E2.sync()).sucesso,true);assert.equal(E2.countPending(),0);assert.equal(E2.ler('mestra_resultados_final_6R1',{})['FICTICIO 0'].componentes.Matemática.nota,75);
});
test('matriz é alfabética, cabeçalhos e extremos fixos e impressão ignora o filtro',()=>{
 assert.match(matriz,/localeCompare\(b.nome,'pt-BR'/);assert.match(matriz,/thead th\.final-status\{position:sticky;top:0;right:0/);assert.match(matriz,/tbody td:first-child\{position:sticky;left:0/);assert.match(matriz,/tbody td\.final-status\{position:sticky;right:0/);assert.match(matriz,/class="final-status"/);assert.match(matriz,/afterprint/);
});
