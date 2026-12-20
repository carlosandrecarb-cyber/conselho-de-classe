/* Integração EEMA – ambiente de homologação. Nenhuma URL oficial embutida. */
(function(root){
  'use strict';
  const S = root.localStorage, SS = root.sessionStorage;
  const VERSION = 'eema-v3';
  const TRIM = ['1º Trimestre','2º Trimestre','3º Trimestre'];
  const COMPONENTES = ['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'];
  const SIGLAS = {ART:'Arte','CIÊ':'Ciências',EDF:'Educação Física',ER:'Ensino Religioso',GEO:'Geografia',HIST:'História',LI:'Língua Inglesa',LP:'Língua Portuguesa',MAT:'Matemática'};
  const SEM_PENDENCIA = new Set(['Arte','Educação Física','Ensino Religioso']);
  const ESCOLA = ['Reforçar os combinados da turma.','Orientar o estudante individualmente.','Reforçar positivamente os avanços.','Propor atividades de reforço.','Realizar agrupamentos temporários','Propor atividades diferenciadas.','Organizar o mapeamento na sala','Criar oportunidades de participação.','Orientar sobre rotina de estudos.','Orientar o estudante sobre planejamento e organização.','Acompanhar a frequência escolar.','Agendar reunião com a família para acompanhamento.'];
  const FAMILIA = ['Acompanhar a organização dos materiais.','Estabelecer rotina para realização das tarefas de casa','Não deixar o filho faltar sem justificativa','Acompanhar os cadernos do filho','Visitar a escola de vez em quando','Fortalecer hábitos de estudos em casa','Incentivar a leitura em casa','Verificar sempre o uniforme escolar'];
  const CRITERIOS = [
    ['convivencia','Convivência','Convive bem com todos','Às vezes precisa de orientação para conviver bem','Tem dificuldade de convivência'],
    ['atencao','Atenção','Mantém a atenção','Às vezes se distrai','Distrai-se com frequência'],
    ['conversa','Conversa','A conversa não atrapalha as aulas','A conversa às vezes atrapalha as aulas','A conversa atrapalha as aulas com frequência'],
    ['interesse','Interesse','Demonstra interesse nas aulas','Às vezes demonstra interesse nas aulas','Demonstra pouco interesse nas aulas'],
    ['participacao','Participação','Participa das aulas','Participa das aulas quando incentivado','Participa pouco das aulas'],
    ['aprendizagem','Aprendizagem','Aprende conforme o esperado','Aprende com a ajuda','Apresenta dificuldades na aprendizagem'],
    ['organizacao','Organização','É organizado','Às vezes precisa de lembretes para se organizar','Tem dificuldade para se organizar'],
    ['ativ_sala','Atividades em sala','Realiza as atividades em sala','Realiza parte das atividades em sala','Deixa as atividades sem fazer em sala'],
    ['tarefas_casa','Tarefas de casa','Faz as tarefas de casa regularmente','Às vezes faz as tarefas de casa','Raramente faz as tarefas de casa'],
    ['frequencia','Frequência','Comparece regularmente às aulas','Tem algumas faltas','Tem muitas faltas']
  ];
  const norm = x=>String(x??'').trim().toUpperCase().replace(/\s+/g,' ');
  const limpa=x=>String(x??'').replace(/🟢|🟡|🔴/g,'').trim();
  const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const getJSON=(store,k,def)=>{try{const x=store.getItem(k);return x===null?def:JSON.parse(x)}catch{return def}};
  const ano=()=>Number(SS.getItem(VERSION+':ano')||S.getItem(VERSION+':ano')||new Date().getFullYear());
  const setAno=v=>{v=Number(v);if(!Number.isInteger(v)||v<2020||v>2100)throw Error('Ano letivo inválido');SS.setItem(VERSION+':ano',String(v));S.setItem(VERSION+':ano',String(v))};
  const sessao=()=>getJSON(SS,VERSION+':sessao',null);
  const endpoint=()=>SS.getItem(VERSION+':endpoint')||'';
  const modo=()=>sessao()?.token&&endpoint()?'oficial':'demo';
  const scope=()=>modo()==='oficial'?encodeURIComponent(endpoint()+'|'+sessao().email):'demo';
  const prefix=(year=ano())=>VERSION+':'+scope()+':'+year+':';
  const key=k=>prefix()+k;
  const getRaw=k=>S.getItem(key(k));
  const setRaw=(k,v)=>S.setItem(key(k),v);
  const ler=(k,def)=>{try{return JSON.parse(getRaw(k))??def}catch{return def}};
  const gravar=(k,v)=>setRaw(k,JSON.stringify(v));
  const keys=()=>Object.keys(S).filter(k=>k.startsWith(prefix())).map(k=>k.slice(prefix().length));
  const turmas=()=>{const t=ler('mestra_turmas',[]);return Array.isArray(t)?t:[]};
  function nivel(id,valor){const c=CRITERIOS.find(x=>x[0]===id);if(!c||!valor)return -1;
    const v=limpa(valor);const i=c.slice(2).findIndex(x=>norm(x)===norm(v));
    if(i>=0)return i;return String(valor).startsWith('🟢')?0:String(valor).startsWith('🟡')?1:String(valor).startsWith('🔴')?2:-1}
  function familia(criterios){
    const n={};CRITERIOS.forEach(([k])=>n[k]=nivel(k,criterios?.[k]));
    const x=new Set();if(n.organizacao>0)x.add(0);if(n.tarefas_casa>0||n.ativ_sala>0)x.add(1);if(n.frequencia>0)x.add(2);
    if(n.ativ_sala>0||n.aprendizagem>0)x.add(3);if(Object.values(n).some(v=>v===2))x.add(4);
    if(['convivencia','atencao','interesse','participacao','aprendizagem','ativ_sala','tarefas_casa'].some(k=>n[k]>0))x.add(5);
    return FAMILIA.filter((_,i)=>x.has(i))
  }
  function orientacoes(r){
    const auto=familia(r.criterios);const inclusoes=r.familiaManualIncluidas||[];const exclusoes=r.familiaManualExcluidas||[];
    return FAMILIA.filter(x=>(auto.includes(x)||inclusoes.includes(x))&&!exclusoes.includes(x))
  }
  function normalizarReg(r){
    return {...r,encEscola:[...ESCOLA],encFamilia:orientacoes(r)}
  }
  function dadosReg(r){
    return {ano:ano(),turma:r.turma,trimestre:r.trimestre,estudante:norm(r.estudante),criterios:r.criterios,disciplina:r.criterios?.convivencia||'',atencao:r.criterios?.atencao||'',conversa:r.criterios?.conversa||'',interesse:r.criterios?.interesse||'',participacao:r.criterios?.participacao||'',aprendizagem:r.criterios?.aprendizagem||'',organizacao:r.criterios?.organizacao||'',atividades_sala:r.criterios?.ativ_sala||'',tarefa_casa:r.criterios?.tarefas_casa||'',presenca:r.criterios?.frequencia||'',caracteristica:r.conclusao||'',observacoes:r.observacoes||'',outras_situacoes:r.outrasSituacoes||'',acoes_escola:ESCOLA.join('; '),acoes_familia:orientacoes(r).join('; '),familiaManualIncluidas:r.familiaManualIncluidas||[],familiaManualExcluidas:r.familiaManualExcluidas||[]}
  }
  const parseLista=x=>Array.isArray(x)?x:String(x||'').split(';').map(y=>y.trim()).filter(Boolean);
  function fromServer(t,n,trim,r){
    const criterios=r.criterios||{convivencia:r.disciplina,atencao:r.atencao,conversa:r.conversa,interesse:r.interesse,participacao:r.participacao,aprendizagem:r.aprendizagem,organizacao:r.organizacao,ativ_sala:r.atividades_sala,tarefas_casa:r.tarefa_casa,frequencia:r.presenca};
    return normalizarReg({turma:t,estudante:norm(n),trimestre:trim,criterios,conclusao:r.caracteristica||r.conclusao||'',observacoes:r.observacoes||'',outrasSituacoes:r.outras_situacoes||r.outrasSituacoes||'',encEscola:parseLista(r.acoes_escola),familiaManualIncluidas:r.familiaManualIncluidas||[],familiaManualExcluidas:r.familiaManualExcluidas||[]})
  }
  function nota(v){if(v===null||v===undefined||String(v).trim()==='')return null;const n=Number(String(v).replace(',','.'));return Number.isFinite(n)&&n>=0&&n<=100?n:null}
  const AP='APROVADO(A)', PP='APROVADO(A) COM PROGRESSÃO PARCIAL', REP='REPROVADO(A)', PEND='NÃO CONFERIDO';
  function statusGeral(comp,manual){
    const values=COMPONENTES.filter(c=>!SEM_PENDENCIA.has(c)).map(c=>comp[c]?.situacao);
    const desconhecido=values.some(v=>!['APROVADO(A)','PROGRESSÃO PARCIAL','REPROVADO(A)','APROVADO(A) PELO CONSELHO'].includes(v));
    const pend=values.filter(v=>v==='PROGRESSÃO PARCIAL'||v==='REPROVADO(A)').length;
    if(desconhecido)return PEND;
    if(manual===REP)return REP;
    return pend===0?AP:pend<=3?PP:REP
  }
  function normalizarFinal(d={},pontos={}){
    const comp={};const prog=new Set(String(d.prog||'').split(',').map(x=>SIGLAS[x.trim()]||x.trim()).filter(Boolean));
    const manual=d.decisaoFinal===REP&&d.justificativaFinal?REP:'';
    for(const c of COMPONENTES){
      const original=d.componentes?.[c]||{};const n=nota(original.nota??pontos[c]);
      let s=original.situacao;
      if(SEM_PENDENCIA.has(c))s=AP;
      else if(!s){
        if(prog.has(c))s=d.status===REP?'REPROVADO(A)':'PROGRESSÃO PARCIAL';
        else if(d.status===AP&&!prog.size||[PP,REP].includes(d.status)&&prog.size)s=AP;
        else if(n!==null)s=n>=60?AP:'PROGRESSÃO PARCIAL';
        else s=PEND
      }
      comp[c]={...original,nota:n,situacao:s}
    }
    let geral=statusGeral(comp,manual);
    // Unknown legacy status, e.g. old electronic exam, needs a new decision.
    if(/\bPROVA\b|ON.LINE|JANEIRO|ELETR[ÔO]NICA/i.test(d.status||''))geral=PEND;
    for(const c of COMPONENTES)if(['PROGRESSÃO PARCIAL','REPROVADO(A)'].includes(comp[c].situacao))comp[c].situacao=geral===REP?'REPROVADO(A)':'PROGRESSÃO PARCIAL';
    const pend=COMPONENTES.filter(c=>['PROGRESSÃO PARCIAL','REPROVADO(A)'].includes(comp[c].situacao));
    const rev=Object.fromEntries(Object.entries(SIGLAS).map(([k,v])=>[v,k]));
    return {...d,status:geral,componentes:comp,prog:pend.map(c=>rev[c]||c).join(', ')}
  }
  function deliberar(d,c,acao,valor){
    let x=normalizarFinal(d);
    if(acao==='todos_aprovar'){for(const k of COMPONENTES)if(!SEM_PENDENCIA.has(k)){x.componentes[k]={...x.componentes[k],situacao:AP+' PELO CONSELHO',alterado:true}}x.status=AP;delete x.decisaoFinal;delete x.justificativaFinal;return normalizarFinal(x)}
    if(!COMPONENTES.includes(c)||SEM_PENDENCIA.has(c))return x;
    const o=x.componentes[c];
    if(acao==='nota'){
      const n=nota(valor);if(n===null)throw Error('Informe uma nota válida de 0 a 100');
      x.componentes[c]={...o,notaAnterior:o.notaAnterior??o.nota,nota:n,situacao:n>=60?AP+' PELO CONSELHO':'PROGRESSÃO PARCIAL',alterado:true}
    }else if(acao==='situacao'){
      if(![AP+' PELO CONSELHO','PROGRESSÃO PARCIAL',PEND].includes(valor))throw Error('Decisão inválida');
      x.componentes[c]={...o,situacao:valor,alterado:true}
    }
    x.status=PEND;return normalizarFinal(x)
  }
  const queueKey=()=>VERSION+':fila:'+scope();
  const pending=()=>getJSON(S,queueKey(),{});
  const countPending=()=>Object.keys(pending()).length;
  let timer, inflight;
  function notify(){root.dispatchEvent?.(new CustomEvent('eema-sync',{detail:{pendentes:countPending(),modo:modo()}}))}
  function enqueue(funcao,dados,identity,year=ano()){
    if(modo()!=='oficial'){notify();return {local:true,pendente:false}}
    const all=pending(),k=year+'|'+funcao+'|'+identity;
    all[k]={id:root.crypto?.randomUUID?.()||Date.now()+'-'+Math.random(),funcao,dados,ano:year,key:k};
    S.setItem(queueKey(),JSON.stringify(all));notify();clearTimeout(timer);timer=setTimeout(flush,700);return {local:true,pendente:true}
  }
  async function request(funcao,dados,year=ano(),auth=true){
    if(!endpoint())return {erro:'Modo de demonstração: não conectado à Planilha'};
    try {
      const res=await fetch(endpoint(),{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({funcao,dados,ano:year,token:auth?sessao()?.token:undefined})});
      if(!res.ok)throw Error('HTTP '+res.status);const data=await res.json();
      if(!data||typeof data!=='object')throw Error('Resposta inválida');
      return data
    }catch(e){return {erro:String(e.message||e)}}
  }
  async function doFlush(){
    if(modo()!=='oficial')return {erro:'Sem sessão oficial'};
    const all=pending(),ops=Object.values(all).slice(0,50);if(!ops.length)return {sucesso:true};
    const r=await request('eemaV3Lote',{operacoes:ops});
    if(r?.sucesso!==true||!Array.isArray(r.confirmados)){notify();return {erro:r?.erro||'Servidor não confirmou a gravação'}}
    const atual=pending();for(const o of ops)if(r.confirmados.includes(o.id)&&atual[o.key]?.id===o.id)delete atual[o.key];
    S.setItem(queueKey(),JSON.stringify(atual));notify();
    if(Object.keys(atual).length&&ops.every(o=>r.confirmados.includes(o.id)))setTimeout(flush,0);
    return r
  }
  function flush(){
    if(inflight)return inflight;
    const task=()=>doFlush();
    inflight=(root.navigator?.locks?.request?root.navigator.locks.request(queueKey(),task):task()).finally(()=>{inflight=null});
    return inflight
  }
  async function login(url,email,password){
    if(!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url))return {erro:'Informe a URL /exec do Apps Script de teste'};
    SS.setItem(VERSION+':endpoint',url);const r=await request('eemaV3Login',{email,password},ano(),false);
    if(r?.sucesso!==true||!r.token||r.versao!==VERSION){SS.removeItem(VERSION+':endpoint');return {erro:r?.erro||'API integrada não instalada'}};
    SS.setItem(VERSION+':sessao',JSON.stringify({token:r.token,email:r.email,nome:r.nome,perfil:r.perfil,turmas:r.turmas||[],componentes:r.componentes||[]}));notify();return r
  }
  function logout(){SS.removeItem(VERSION+':sessao');SS.removeItem(VERSION+':endpoint');notify()}
  function usarDemo(){logout();seedDemo()}
  function seedDemo(){
    if(modo()!=='demo'||ler('demo_inicializado',false))return;
    const t='7R1',n=['ANA DEMONSTRAÇÃO','BRUNO DEMONSTRAÇÃO','CARLA DEMONSTRAÇÃO'];
    gravar('mestra_turmas',[t]);gravar('mestra_estudantes_'+t,n.map((nome,i)=>({numero:i+1,nome,ano:7})));
    gravar('mestra_lotacao_tabela',[{nome:'DOCENTE DEMONSTRAÇÃO',email:'demo@example.invalid',turmas:[t],componentes:['Matemática'],cargo:'Professor(a)',turno:'Matutino'}]);
    const db={},res={};n.forEach((nome,i)=>{
      TRIM.forEach((tri,j)=>{const criterios=Object.fromEntries(CRITERIOS.map(c=>[c[0],c[2+(i===1&&j===1&&['aprendizagem','tarefas_casa'].includes(c[0])?1:0)]]));
        const r=normalizarReg({turma:t,estudante:nome,trimestre:tri,criterios,conclusao:i===1&&j===1?'BOM/BOA':'ÓTIMO(A)',observacoes:'Registro fictício para validação do layout.'});
        db[t+'_'+nome+'_'+tri]=r
      });
      const pts=Object.fromEntries(COMPONENTES.map(c=>[c, i===1&&['Geografia','Matemática'].includes(c)?55:i===2&&!SEM_PENDENCIA.has(c)?40:78]));
      res[nome]=normalizarFinal({},pts);for(const etapa of [...TRIM,'Recuperação Final','Estudos Independentes']){const k='mestra_resultados_'+t+'_'+etapa;const m=ler(k,{});m[nome]=Object.fromEntries(COMPONENTES.map(c=>[c,pts[c]>=60?'APROVADO':etapa==='Estudos Independentes'?'EI':'REC']));gravar(k,m)}
    });gravar('mestra_banco_registros',db);gravar('mestra_resultados_final_'+t,res);gravar('demo_inicializado',true)
  }
  function applyData(data){
    if(countPending())return false; // never replace draft with older server data
    if(!data||data.erro)return false;
    if(Array.isArray(data.turmas))gravar('mestra_turmas',data.turmas);
    if(Array.isArray(data.lotacao))gravar('mestra_lotacao_tabela',data.lotacao);
    for(const [field,pre] of [['estudantes','mestra_estudantes_'],['resultadosTrimestrais','mestra_resultados_'],['resultadosFinais','mestra_resultados_final_'],['pontos','mestra_pontos_'],['matrizesProfessor','mestra_prof_']])
      for(const [k,v] of Object.entries(data[field]||{}))gravar(pre+k,v);
    for(const [t,v] of Object.entries(data.atasFinais||{}))gravar('mestra_ata_final_'+t,v);
    if(data.avaliacoes){const db=ler('mestra_banco_registros',{});for(const [t,als] of Object.entries(data.avaliacoes))for(const [n,ts] of Object.entries(als))for(const [tri,r] of Object.entries(ts))db[t+'_'+norm(n)+'_'+tri]=fromServer(t,n,tri,r);gravar('mestra_banco_registros',db)}
    return true
  }
  async function sync(){if(modo()==='demo'){seedDemo();return {demo:true}}const sent=await flush();if(sent?.erro||countPending())return {erro:'Há alterações ainda não confirmadas. Elas permanecem guardadas neste navegador.'};const data=await request('carregarTudo',null);if(!data.erro)applyData(data);return data}
  if(root.addEventListener){root.addEventListener('online',()=>flush());root.addEventListener('focus',()=>{if(modo()==='oficial'&&countPending())flush()})}
  root.EEMA={VERSION,TRIM,COMPONENTES,SIGLAS,SEM_PENDENCIA,ESCOLA,FAMILIA,CRITERIOS,AP,PP,REP,PEND,norm,limpa,esc,ano,setAno,sessao,endpoint,modo,key,getRaw,setRaw,ler,gravar,keys,turmas,nivel,familia,orientacoes,normalizarReg,dadosReg,fromServer,nota,normalizarFinal,deliberar,enqueue,flush,countPending,request,login,logout,usarDemo,seedDemo,applyData,sync};
})(globalThis);
