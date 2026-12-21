const fs=require('fs'),path=require('path');
const base=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(base,p),'utf8');
const replace=(s,a,b)=>{if(!s.includes(a))throw Error('Trecho não encontrado: '+a.slice(0,80));return s.replace(a,b)};
let server=read('apps-script/EEMA_Instalacao_Integrada.gs');
server=server.slice(server.indexOf('function v2Json_'));
let core=read('eema-integracao.js');
core=replace(core,'const S = root.localStorage, SS = root.sessionStorage;',`function storage(name){try{const s=root[name],k='eema-storage-test';s.setItem(k,'1');s.removeItem(k);return s}catch(e){const s=Object.create(null);Object.defineProperties(s,{getItem:{value:k=>Object.prototype.hasOwnProperty.call(s,k)?s[k]:null},setItem:{value:(k,v)=>{s[k]=String(v)}},removeItem:{value:k=>delete s[k]}});if(name==='localStorage')root.EEMA_STORAGE_LIMITADO=true;return s}}
  const S=storage('localStorage'),SS=storage('eemaMemoriaPagina');`);
core=replace(core,'const ano=()=>Number(SS.getItem','const ano=()=>Number(root.EEMA_DIRECT?.ano||SS.getItem');
core=replace(core,'const sessao=()=>getJSON(SS,VERSION+\':sessao\',null);',`const sessao=()=>({token:'institucional',email:root.EEMA_DIRECT.email,perfil:'supervisor'});`);
core=replace(core,"const endpoint=()=>SS.getItem(VERSION+':endpoint')==='/api/conselho'?'/api/conselho':'';","const endpoint=()=>root.EEMA_DIRECT.baseUrl;");
core=replace(core,"const scope=()=>modo()==='oficial'?encodeURIComponent(endpoint()+'|'+sessao().email):'demo';","const scope=()=>encodeURIComponent('institucional|'+root.EEMA_DIRECT.escopo+'|'+sessao().email);");
core=replace(core,"const res=await fetch('/api/conselho',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({funcao:m,dados,ano:year})});\n      const j=await res.json();if(!res.ok||j.sucesso!==true)","const j=await new Promise((resolve,reject)=>google.script.run.withSuccessHandler(resolve).withFailureHandler(reject).eemaDiretoRPC(m,dados,year));if(j.sucesso!==true)");
core=replace(core,"erro:j.erro||'Banco não confirmou a operação'","erro:j.erro||('Banco não confirmou a operação: '+(j.codigo||'erro desconhecido'))");
core=replace(core,"return m==='sessaoV2'?j:{sucesso:true,...j.dados}","return {sucesso:true,...j.dados}");
core=replace(core,"if(sent?.erro||countPending())return {erro:'Há alterações ainda não confirmadas. Elas permanecem guardadas neste navegador.'};","if(sent?.erro||countPending())return {erro:'Há alterações ainda não confirmadas. Não feche a página; aguarde ou tente sincronizar novamente.'};");
const js={core,resultados:read('resultados-core.js'),importacao:read('importacao-ded.js')};
const nav=`<nav class="eema-direct-nav"><strong>EEMA | Conselho de Classe</strong><a href="__URL_EEMA__?pagina=matriz">1. Importar e decidir / espelho</a><a href="__URL_EEMA__?pagina=bilhetes">2. Bilhetes</a><a href="__URL_EEMA__?pagina=ata">3. Ata final</a><a href="__URL_EEMA__?pagina=consolidado">4. Consolidado individual</a><span id="eemaDirectStatus">Consultando a planilha de homologação…</span></nav><style>.eema-direct-nav{display:flex;align-items:center;flex-wrap:wrap;gap:12px;padding:12px 18px;background:#104e40;color:white;font:13px Arial,sans-serif}.eema-direct-nav a{color:white;text-decoration:none;border:1px solid #9cc3b4;border-radius:7px;padding:8px 10px;display:inline-block}.eema-direct-nav span{width:100%;font-size:12px}@media print{.eema-direct-nav{display:none!important}}</style>`;
const ready=`<script>(function(){const nav=document.querySelector('.eema-direct-nav');const msg=document.getElementById('eemaDirectStatus');let ok=false;function status(){msg.textContent=(ok?'Banco de homologação consultado. ':'Banco de homologação — consulta inicial. ')+(EEMA.countPending()?EEMA.countPending()+' registro(s) aguardando confirmação. Não feche esta tela.':'')+(window.EEMA_STORAGE_LIMITADO?' Atenção: navegador sem armazenamento durável. Mantenha a tela aberta até confirmar a gravação.':'')};window.addEventListener('eema-sync',status);nav.addEventListener('click',e=>{if(e.target.closest('a')&&EEMA.countPending()){e.preventDefault();alert('Aguarde a confirmação das alterações no banco antes de mudar de tela.')}});window.eemaDirectReady=function(success){ok=success;window.EEMA_DIRECT_CONFIRMED=success;status()};status()})();</script>`;
const pages={};
for(const [k,file] of Object.entries({matriz:'matriz_resultados.html',bilhetes:'bilhetes_recuperacao.html',ata:'ata_final.html',consolidado:'consolidado_final.html'})){
 let h=read(file);
 h=h.replace(/<script>if\(EEMA\.modo\(\)==='oficial'&&!EEMA\.resultadosEditaveis\(\)\)\{location\.replace\('index\.html'\);\}<\/script>/g,'');
 h=replace(h,'<script src="eema-integracao.js"></script>','<script>window.EEMA_DIRECT=__BOOT_EEMA__;</script><script>__JS_CORE_EEMA__</script>');
 h=h.replace('https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js','https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js');
 h=h.replace('<script src="resultados-core.js"></script>','<script>__JS_RESULTADOS_EEMA__</script>').replace('<script src="importacao-ded.js"></script>','<script>__JS_IMPORTACAO_EEMA__</script>');
 h=h.replace(/<head>/i,'<head><base target="_top">').replace(/<body>/i,'<body>'+nav);
 h=h.replace(/href="index\.html"/g,'href="__URL_EEMA__?pagina=matriz"').replace(/new URLSearchParams\(location.search\)/g,'new URLSearchParams(window.EEMA_DIRECT.params)');
 // Ready script must be present before each page script starts; bilhetes loads core inside body.
 if(k==='bilhetes')h=replace(h,'<script>__JS_CORE_EEMA__</script>','<script>__JS_CORE_EEMA__</script>'+ready);
 else h=replace(h,'<body>'+nav,'<body>'+nav+ready);
 if(k==='matriz'){
  h=replace(h,"});init();\n</script>","});$('ano').disabled=true;$('print').disabled=true;init();msg('Consultando o banco…');E.sync().then(r=>{if(r.erro){msg(r.erro,true);window.eemaDirectReady(false);return}init();$('print').disabled=false;window.eemaDirectReady(true)}).catch(()=>msg('Falha na consulta; não faça lançamentos.',true));\n</script>");
  h=replace(h,"const r=await E.sync();r.erro?msg(r.erro,true):(render(),msg('Atualização confirmada.'))","const r=await E.sync();r.erro?msg(r.erro,true):(init(),$('print').disabled=false,window.eemaDirectReady(true),msg('Atualização confirmada.'))");
 }else if(k==='bilhetes'){
  h=replace(h,'const turmasGlobais = EEMA.turmas();\n    const selTurma = document.getElementById("selTurma");\n    turmasGlobais.forEach(t => selTurma.innerHTML += `<option value="${EEMA.esc(t)}">${EEMA.esc(t)}</option>`);','const selTurma = document.getElementById("selTurma");\n    function preencherTurmas(){const old=selTurma.value;selTurma.innerHTML=EEMA.turmas().map(t=>\'<option value="\'+EEMA.esc(t)+\'">\'+EEMA.esc(t)+\'</option>\').join(\'\');if(EEMA.turmas().includes(old))selTurma.value=old;}');
  h=replace(h,'}gerarBilhetes();btn.disabled=false;','}preencherTurmas();gerarBilhetes();window.eemaDirectReady(true);btn.disabled=false;');
  h=replace(h,'onclick="window.close()"','onclick="window.top.location.href=\'__URL_EEMA__?pagina=matriz\'"');
  h=replace(h,'onclick="if(EEMA.countPending())','onclick="if(!document.getElementById(\'relatorioContainer\').querySelector(\'.bilhete\')){alert(\'Gere os bilhetes primeiro.\')}else if(EEMA.countPending())');
  h=replace(h,'async function buscarEGerar(){','document.getElementById("btnGerar").disabled=true;EEMA.sync().then(r=>{if(r.erro){document.getElementById("statusBar").textContent=r.erro;}else{preencherTurmas();window.eemaDirectReady(true)}document.getElementById("btnGerar").disabled=false;});\n    async function buscarEGerar(){');
 }else if(k==='consolidado'){
  h=replace(h,"init();if(EEMA.modo()==='oficial')EEMA.sync().then","$('year').disabled=true;$('print').disabled=true;init();if(EEMA.modo()==='oficial')EEMA.sync().then") // consolidated
     // ata uses E alias; handled below
 }
 if(k==='consolidado'){
  h=replace(h,"else init()});","else{window.eemaDirectReady(true);init()}});");
  h=replace(h,"$('print').disabled=!list.length","$('print').disabled=!window.EEMA_DIRECT_CONFIRMED||!list.length");
  h=replace(h,"if(r.erro)alert(r.erro);const term=","if(r.erro){window.eemaDirectReady(false);$('print').disabled=true;alert(r.erro);return}window.eemaDirectReady(true);const term=");
 }
 if(k==='ata'){
  h=replace(h,"init();if(E.modo()==='oficial')E.sync().then","$('print').disabled=true;init();if(E.modo()==='oficial')E.sync().then");
  h=replace(h,"else init()});","else{init();$('print').disabled=false;window.eemaDirectReady(true)}});");
  h=replace(h,"init();if(r.erro)$('status').textContent=r.erro","init();if(r.erro){$('print').disabled=true;$('status').textContent=r.erro}else{$('print').disabled=false;window.eemaDirectReady(true)}");
 }
 pages[k]=h;
}
const entry=String.raw`/**
 * EEMA — acesso institucional direto, SOMENTE em EEMA - HOMOLOGACAO.
 * Substituir apenas Código.gs da cópia preparada. Não executar novamente a migração.
 * Implantar como aplicativo web: executar como usuário que acessa; somente eu ou domínio.
 * O acesso é conferido em V2_ACESSOS em TODAS as operações.
 * Não há acesso a partir do gateway público nem chaves no HTML.
 */
function eemaDiretoIdentidade_(){
 const email=String(Session.getActiveUser().getEmail()||'').trim().toLowerCase();
 const efetivo=String(Session.getEffectiveUser().getEmail()||'').trim().toLowerCase();
 if(!email||email!==efetivo)throw Error('ACESSO_NEGADO');
 const p=PropertiesService.getScriptProperties(),ano=p.getProperty('V2_ANO_BASE');
 if(p.getProperty('V2_HOMOLOGACAO')!=='SIM'||p.getProperty('V2_LAYOUT_MATRICULAS')!=='HISTORICO_DATASHOW'||!v2ResultadosAtivos_())throw Error('HOMOLOGACAO_NAO_CONFIGURADA');
 v2HomologacaoAno_({ano});
 const ss=v2Banco_(),a=v2Acesso_(ss,email);
 return {ss,a,ano};
}
function doGet(e){
 let u;try{u=eemaDiretoIdentidade_()}catch(err){throw Error('Acesso indisponível. Use a conta institucional cadastrada e confirme a implantação restrita na cópia de homologação.')}
 const p=e&&e.parameter||{},pagina=Object.prototype.hasOwnProperty.call(EEMA_DIRETO_PAGINAS,p.pagina)?p.pagina:'matriz';
 const url=String(ScriptApp.getService().getUrl()||'');if(!/^https:\/\/script\.google\.com\/[^"'<>\s]+$/.test(url))throw Error('Implante como aplicativo da Web.');
 const params=Object.keys(p).filter(k=>['fase','turma','trimestre'].includes(k)).map(k=>encodeURIComponent(k)+'='+encodeURIComponent(String(p[k]).slice(0,100))).join('&');
 const boot=JSON.stringify({ano:Number(u.ano),email:u.a.email,baseUrl:url,escopo:ScriptApp.getScriptId(),params}).replace(/</g,'\\u003c').replace(/>/g,'\\u003e').replace(/&/g,'\\u0026');
 const values={__BOOT_EEMA__:boot,__URL_EEMA__:url.replace(/&/g,'&amp;'),__JS_CORE_EEMA__:EEMA_DIRETO_JS.core,__JS_RESULTADOS_EEMA__:EEMA_DIRETO_JS.resultados,__JS_IMPORTACAO_EEMA__:EEMA_DIRETO_JS.importacao};
 const html=EEMA_DIRETO_PAGINAS[pagina].replace(/__BOOT_EEMA__|__URL_EEMA__|__JS_CORE_EEMA__|__JS_RESULTADOS_EEMA__|__JS_IMPORTACAO_EEMA__/g,k=>values[k]);
 return HtmlService.createHtmlOutput(html).setTitle('EEMA | Conselho de Classe');
}
function doPost(e){return v2Json_({sucesso:false,codigo:'OPERACAO_NAO_HABILITADA'})}
function eemaDiretoRPC(funcao,dados,ano){
 try{
  const u=eemaDiretoIdentidade_();
  if(String(ano)!==u.ano)throw Error('ANO_BASE_NAO_VALIDADO');
  if(funcao==='sessaoV2')return {sucesso:true,dados:{perfil:u.a.perfil,turmas:u.a.turmas}};
  if(!['carregarContextoIntegradoV2','salvarResultadosLoteV2'].includes(funcao))throw Error('OPERACAO_NAO_HABILITADA');
  if(dados!==null&&dados!==undefined&&(typeof dados!=='object'||Array.isArray(dados)))throw Error('REGISTRO_INVALIDO');
  const d={...(dados||{}),ano:u.ano},lock=LockService.getScriptLock();lock.waitLock(20000);
  try{return {sucesso:true,dados:funcao==='carregarContextoIntegradoV2'?v2ResContexto_(u.ss,u.a,d):v2SalvarResultadosLote_(u.ss,u.a,d)}}finally{lock.releaseLock()}
 }catch(e){
  const allowed=['ACESSO_NEGADO','ANO_BASE_NAO_VALIDADO','ANO_SEM_MATRICULAS','CONTROLE_DUPLICADO','REGISTRO_DUPLICADO','REGISTRO_INVALIDO','HOMOLOGACAO_NAO_CONFIGURADA','BANCO_NAO_CONFIGURADO','BANCO_INCORRETO','ABA_AUSENTE','ESTRUTURA_RESULTADOS_DIVERGENTE','REVISAO_RESULTADO_INCOMPLETA','REGISTRO_RESULTADO_INVALIDO','MATRICULA_DUPLICADA','AUDITORIA_PENDENTE','OPERACAO_NAO_HABILITADA'];
  const msg=String(e.message||'');return {sucesso:false,codigo:allowed.includes(msg)?msg:'ERRO_SERVIDOR'};
 }
}
`;
const out=entry+'\n'+server+'\nconst EEMA_DIRETO_JS='+JSON.stringify(js)+';\nconst EEMA_DIRETO_PAGINAS='+JSON.stringify(pages)+';\n';
fs.writeFileSync(path.join(base,'apps-script/EEMA_Acesso_Institucional.gs'),out);
console.log('Código institucional gerado:',out.length,'caracteres.');
