const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const ctx=vm.createContext({});vm.runInContext(fs.readFileSync('apps-script/EEMA_Acesso_Institucional.gs','utf8'),ctx);
const pages=vm.runInContext('EEMA_DIRETO_PAGINAS',ctx),js=vm.runInContext('EEMA_DIRETO_JS',ctx);
const path='http://eema.test/exec';
const C=['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'];
const nome='ANA TESTE',nome2='BRUNO TESTE';
const r={disciplina:'🟢 Convive bem com todos',atencao:'🟡 Às vezes se distrai',conversa:'🟢 A conversa não atrapalha as aulas',interesse:'🟢 Demonstra interesse nas aulas',participacao:'🟢 Participa das aulas',aprendizagem:'🟡 Aprende com a ajuda',organizacao:'🟢 É organizado',atividades_sala:'🟢 Realiza as atividades em sala',tarefa_casa:'🟢 Faz as tarefas de casa regularmente',presenca:'🟢 Comparece regularmente às aulas',caracteristica:'BOM/BOA',observacoes:'Parecer original do segundo trimestre',outras_situacoes:'Complemento histórico'};
function dados(aprovado=false){return {ano:2026,turmas:['6R1','6R2'],estudantes:{'6R1':[{nome:nome2,id:'id-b'},{nome,id:'id-a'}],'6R2':[{nome:'OUTRO TESTE',id:'id-c'}]},avaliacoes:{'6R1':{[nome]:{'2º Trimestre':r},[nome2]:{'2º Trimestre':{...r,observacoes:'Parecer do segundo estudante'}}}},revisoes:{},resultadosEditaveis:true,somenteLeitura:true,resultadosFinais:{'6R1':{[nome]:{componentes:Object.fromEntries(C.map(c=>[c,{nota:c==='Matemática'&&!aprovado?45:75,situacao:c==='Matemática'&&!aprovado?'PROGRESSÃO PARCIAL':'APROVADO(A)'}]))}}},pontos:{}}}
function pagina(p,query,bank){
 const el={};
 function element(key){if(el[key])return el[key];let attrs={},value='',html='',cls=new Set();const out={disabled:false,textContent:'',className:'',classList:{toggle(s){if(cls.has(s)){cls.delete(s);return false}cls.add(s);return true},add(s){cls.add(s)},contains(s){return cls.has(s)}},setAttribute(k,v){attrs[k]=v},removeAttribute(k){delete attrs[k];if(k==='href')this.href=''},getAttribute(k){return attrs[k]??null},get value(){return value},set value(v){value=String(v)},get innerHTML(){return html},set innerHTML(s){html=s;if(['term','class','student'].includes(key)){const matches=[...s.matchAll(/<option value="([^"]*)">/g)];value=matches[0]?.[1]||''}},replaceChildren(...xs){value=xs[0]?.value||'';this.options=xs}};el[key]=out;return out}
 const st={};Object.defineProperties(st,{getItem:{value:k=>st[k]??null},setItem:{value:(k,v)=>{st[k]=String(v)}},removeItem:{value:k=>delete st[k]}});
 const run={withSuccessHandler(ok){return {withFailureHandler(bad){return {eemaDiretoRPC(f,d,y){Promise.resolve().then(()=>{bank.calls.push(f);assert.equal(f,'carregarContextoIntegradoV2');return bank.fail?{sucesso:false,codigo:'ERRO_SERVIDOR'}:{sucesso:true,dados:bank.data}}).then(ok,bad)}}}}}};
 const env=vm.createContext({URLSearchParams,location:{search:query},EEMA_DIRECT:{ano:2026,email:'teste@example.invalid',baseUrl:path,escopo:'test',params:query},localStorage:st,google:{script:{run}},document:{getElementById:element,addEventListener(){},querySelectorAll(){return []},body:element('body')},Option:class{constructor(label,value){this.label=label;this.value=value}},requestAnimationFrame:f=>f(),setTimeout(){},clearTimeout(){},addEventListener(){},dispatchEvent(){},CustomEvent:class{},alert(){},confirm:()=>true});
 env.window=env;env.eemaDirectReady=x=>{env.EEMA_DIRECT_CONFIRMED=x};vm.runInContext(js.core,env);
 const script=[...pages[p].matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].at(-1)[1];
 vm.runInContext(script,env);return {env,el,element};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('Datashow consulta 2º trimestre, navega, apresenta situações reais e encaminha ao mesmo relatório',async()=>{
 const bank={data:dados(),calls:[],fail:false};
 const p=pagina('datashow','',bank);await tick();
 assert.equal(p.el.term.value,'2º Trimestre');assert.equal(p.el.student.value,'id-a');
 assert.match(p.el.content.innerHTML,/ANA TESTE/);assert.match(p.el.content.innerHTML,/PROGRESSÃO PARCIAL/);
 assert.match(p.el.content.innerHTML,/Parecer original do segundo trimestre/);
 assert.equal((p.el.content.innerHTML.match(/class="tile /g)||[]).length,19);
 p.el.next.onclick();assert.equal(p.el.student.value,'id-b');assert.match(p.el.content.innerHTML,/NÃO CONFERIDO/);
 p.el.prev.onclick();assert.equal(p.el.student.value,'id-a');
 p.el.term.value='3º Trimestre';p.el.term.onchange();assert.match(p.el.status.textContent,/0\/10/);
 p.el.term.value='2º Trimestre';p.el.term.onchange();
 p.el.present.onclick();assert.ok(p.el.body.classList.contains('present'));p.el.present.onclick();
 const q=new URL(p.el.printOne.href).searchParams;assert.equal(q.get('aluno'),'id-a');assert.equal(q.get('turma'),'6R1');assert.equal(q.get('trimestre'),'2º Trimestre');
 const imp=pagina('consolidado',q.toString(),bank);await tick();
 assert.equal(imp.el.student.value,nome);assert.match(imp.el.pages.innerHTML,/Parecer original do segundo trimestre/);assert.equal((imp.el.pages.innerHTML.match(/class="report"/g)||[]).length,1);assert.equal(imp.el.print.disabled,false);
 bank.data=dados(true);await p.el.refresh.onclick();assert.match(p.el.content.innerHTML,/class="badge ">APROVADO\(A\)/);
 // A second device fetches the same updated record independently.
 const outro=pagina('datashow','',bank);await tick();assert.match(outro.el.content.innerHTML,/class="badge ">APROVADO\(A\)/);
 bank.fail=true;await p.el.refresh.onclick();assert.match(p.el.status.textContent,/Não foi possível/);assert.equal(p.el.printOne.href,'');
 assert.ok(bank.calls.every(f=>f==='carregarContextoIntegradoV2'));
});
