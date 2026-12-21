/* Conferência de turma atual: evidência, nunca dedução automática. */
var EEMAVinculosDED=(function(){
 const norm=x=>String(x??'').trim().toUpperCase().replace(/\s+/g,' ');
 const chave=x=>norm(x).replace(/REGULAR|REG/g,'R').replace(/ANO/g,'').replace(/[º°ª.\s_-]/g,'');
 function suspeitos(fontes,cadastro,turmas){
  const C=['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'].map(norm);
  const classes=new Map();for(const t of turmas){const k=chave(t);classes.set(k,classes.has(k)?null:t)}
  const alunos=new Map(),found=new Map();
  for(const a of cadastro){const n=norm(a.nome);if(!n)continue;const list=alunos.get(n)||[];list.push(a);alunos.set(n,list)}
  for(const f of fontes)for(const a of f.abas){
   const header=a.linhas[4];if(!Array.isArray(header)||!header.some(x=>C.includes(norm(x))))continue;
   const turma=classes.get(chave(a.nome))||null,contagem=new Map();
   for(const r of a.linhas.slice(6)){const n=norm(r?.[0]);if(alunos.has(n))contagem.set(n,(contagem.get(n)||0)+1)}
   for(const [n,count] of contagem){const list=found.get(n)||[];list.push({arquivo:f.id,aba:String(a.nome).slice(0,100),turma,count});found.set(n,list)}
  }
  const itens=[],ambiguos=[];
  for(const [n,reg] of found){
   const list=alunos.get(n);if(list.length!==1||reg.some(r=>r.count>1)){ambiguos.push(n);continue}
   const a=list[0],evidencia=JSON.stringify([...new Set(reg.map(r=>r.arquivo+'/'+norm(r.aba)))].sort());
   if(reg.some(r=>r.turma!==a.turma)&&a.vinculoEvidencia!==evidencia)itens.push({id:a.id,nome:n,atual:a.turma,origem:a.origemTurma||a.turma,evidencia,abas:reg.map(r=>r.arquivo+' / '+r.aba),sugestoes:[...new Set(reg.map(r=>r.turma).filter(Boolean))]});
  }
  itens.sort((a,b)=>a.atual.localeCompare(b.atual)||a.nome.localeCompare(b.nome));return {itens,ambiguos};
 }
 return {suspeitos};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=EEMAVinculosDED;
