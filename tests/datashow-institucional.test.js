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
 function element(key){if(el[key])return el[key];let attrs={},value='',html='',cls=new Set();const out={disabled:false,textContent:'',className:'',classList:{toggle(s){if(cls.has(s)){cls.delete(s);return false}cls.add(s);return true},add(s){cls.add(s)},contains(s){return cls.has(s)}},setAttribute(k,v){attrs[k]=v},removeAttribute(k){delete attrs[k];if(k==='href')this.href=''},getAttribute(k){return attrs[k]??null},addEventListener(k,cb){this['on'+k]=cb},get value(){return value},set value(v){value=String(v)},get innerHTML(){return html},set innerHTML(s){html=s;if(['term','class','student'].includes(key)){const matches=[...s.matchAll(/<option value="([^"]*)">/g)];value=matches[0]?.[1]||''}},replaceChildren(...xs){value=xs[0]?.value||'';this.options=xs}};el[key]=out;return out}
 const st={};Object.defineProperties(st,{getItem:{value:k=>st[k]??null},setItem:{value:(k,v)=>{st[k]=String(v)}},removeItem:{value:k=>delete st[k]}});
 const run={withSuccessHandler(ok){return {withFailureHandler(bad){return {eemaDiretoRPC(f,d,y){Promise.resolve().then(()=>{bank.calls.push(f);if(bank.handler&&f!=='carregarContextoIntegradoV2')return bank.handler(f,d,y);assert.equal(f,'carregarContextoIntegradoV2');return bank.fail?{sucesso:false,codigo:'ERRO_SERVIDOR'}:{sucesso:true,dados:bank.data}}).then(ok,bad)}}}}}};
 const env=vm.createContext({URLSearchParams,location:{search:query},EEMA_DIRECT:{ano:2026,email:'teste@example.invalid',baseUrl:path,escopo:'test',params:query},localStorage:st,google:{script:{run}},document:{getElementById:element,addEventListener(){},querySelectorAll(){return []},body:element('body')},Option:class{constructor(label,value){this.label=label;this.value=value}},requestAnimationFrame:f=>f(),setTimeout(){},clearTimeout(){},addEventListener(){},dispatchEvent(){},CustomEvent:class{},alert(){},confirm:()=>true});
 env.window=env;env.eemaDirectReady=x=>{env.EEMA_DIRECT_CONFIRMED=x};vm.runInContext(js.core,env);
 const script=[...pages[p].matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/gi)].at(-1)[1];
 vm.runInContext(script,env);return {env,el,element};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test('Datashow consulta 2º trimestre, navega, apresenta situações reais e encaminha ao mesmo relatório',async()=>{
 const bank={data:dados(),calls:[],fail:false};
 const p=pagina('datashow','trimestre=2%C2%BA+Trimestre',bank);await tick();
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
 const outro=pagina('datashow','trimestre=2%C2%BA+Trimestre',bank);await tick();assert.match(outro.el.content.innerHTML,/class="badge ">APROVADO\(A\)/);
 bank.fail=true;await p.el.refresh.onclick();assert.match(p.el.status.textContent,/Não foi possível/);assert.equal(p.el.printOne.href,'');
 assert.ok(bank.calls.every(f=>f==='carregarContextoIntegradoV2'));
});

test('Interface 3T mostra 30 escolhas, replica, altera critério e envia ao banco com revisão',async()=>{
 const bank={data:dados(),calls:[],fail:false,handler(f,d){
  if(f==='replicarDatashow3TV2'){bank.data.avaliacoes['6R1'][nome]['3º Trimestre']={...r};bank.data.revisoes['6R1|'+nome+'|3º Trimestre']=1;return {sucesso:true,dados:{copiados:1,existentes:0,semOrigem:0,bloqueadas:0}}}
  assert.equal(f,'salvarDatashowLoteV2');const op=d.operacoes[0];assert.equal(op.revisao,1);assert.equal(op.dados.trimestre,'3º Trimestre');assert.match(op.dados.atencao,/Distrai-se com frequência/);
  bank.data.avaliacoes['6R1'][nome]['3º Trimestre']={...r,atencao:op.dados.atencao,acoes_escola:op.dados.acoes_escola,acoes_familia:op.dados.acoes_familia};
  bank.data.revisoes['6R1|'+nome+'|3º Trimestre']=2;
  return {sucesso:true,dados:{confirmados:[op.id],revisoes:{[op.id]:{revisao:2}},falhas:[]}}
 }};
 const p=pagina('datashow','',bank);await tick();assert.equal(p.el.term.value,'3º Trimestre');
 assert.equal((p.el.content.innerHTML.match(/data-crit=/g)||[]).length,30);
 await p.el.copyClass.onclick();assert.match(p.el.content.innerHTML,/Parecer original do segundo trimestre/);assert.equal((p.el.content.innerHTML.match(/aria-pressed="true"/g)||[]).length,10);
 p.el.content.onclick({target:{closest:()=>({dataset:{crit:'atencao',nivel:'2'}})}});assert.equal(p.env.EEMA.countPending(),1);
 assert.equal((await p.env.EEMA.flushAll()).sucesso,true);assert.equal(p.env.EEMA.countPending(),0);
 const outro=pagina('datashow','',bank);await tick();assert.match(outro.el.content.innerHTML,/data-crit="atencao" data-nivel="2" class="choice selected high"/);
 assert.equal(bank.data.avaliacoes['6R1'][nome]['2º Trimestre'].atencao,r.atencao);
});

test('Consolidado consulta 3T, gera relatório individual e da turma e imprime sem modal de confirmação',async()=>{
 const bank={data:dados(),calls:[],fail:false};
 bank.data.avaliacoes['6R1'][nome]['3º Trimestre']={...r,observacoes:'PARECER FINAL ATUALIZADO',atencao:'🔴 Distrai-se com frequência'};
 const p=pagina('consolidado','turma=6R1',bank);
 assert.equal(p.el.print.disabled,true);
 await tick();assert.equal(p.el.term.value,'3º Trimestre');assert.equal(p.el.student.value,'*');
 assert.equal((p.el.pages.innerHTML.match(/class="report"/g)||[]).length,2);
 assert.match(p.el.pages.innerHTML,/PARECER FINAL ATUALIZADO/);assert.match(p.el.pages.innerHTML,/PROGRESSÃO PARCIAL/);
 p.el.student.value=nome;p.el.student.onchange();
 assert.equal((p.el.pages.innerHTML.match(/class="report"/g)||[]).length,1);
 let html='',printed=0,opened=0,btn={};
 const w={closed:false,document:{open(){},write(x){html=x},close(){},images:[],fonts:{ready:Promise.resolve()},getElementById(){return btn}},print(){printed++},focus(){}};
 p.env.open=()=>{opened++;return w};p.env.confirm=()=>{throw Error('Nunca pedir confirmação modal')};
 p.el.print.onclick();assert.equal(opened,1);assert.match(html,/PARECER FINAL ATUALIZADO/);assert.match(html,/Distrai-se com frequência/);assert.equal((html.match(/class="report"/g)||[]).length,1);
 btn.onclick();assert.equal(printed,1);
 p.env.open=()=>null;p.env.print=()=>printed++;p.el.print.onclick();assert.equal(printed,2);
 bank.fail=true;await p.el.refresh.onclick();assert.equal(p.el.print.disabled,true);assert.match(p.el.notice.textContent,/Não foi possível consultar a planilha/);
 bank.fail=false;await p.el.refresh.onclick();assert.equal(p.el.student.value,nome);assert.equal(p.el.print.disabled,false);
});
