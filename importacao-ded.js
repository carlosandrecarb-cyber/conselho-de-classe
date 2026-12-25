/* Cruzamento DED por componente e período, sem associar homônimos. */
var EEMAImportacaoDED=(function(){
 'use strict';
 const C=['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'];
 const norm=x=>String(x??'').trim().toUpperCase().replace(/\s+/g,' ');
 const nota=x=>{if(x===null||x===undefined||String(x).trim()==='')return null;if(typeof x!=='number'&&!/^\d+(?:[.,]\d+)?$/.test(String(x).trim()))return null;const n=Number(String(x).replace(',','.'));return Number.isFinite(n)&&n>=0&&n<=100?n:null};
 const periodos=etapa=>etapa==='FINAL'?[{rotulo:'Total final',offset:4}]:['1º Trimestre','2º Trimestre','3º Trimestre'].slice(0,['1º Trimestre','2º Trimestre','3º Trimestre'].indexOf(etapa)+1).map((rotulo,offset)=>({rotulo,offset}));
 function analisar({fontes,turma,etapa,estudantes,cadastro}){
  const ps=periodos(etapa);if(!ps.length)throw Error('Etapa DED não reconhecida.');
  const alvo=norm(turma),nomes=new Set(estudantes.map(a=>norm(a.nome))),contagem=new Map(),rows=new Map(),abasIgnoradas=[],abasLidas=[];
  for(const a of cadastro){const n=norm(a.nome);if(n)contagem.set(n,(contagem.get(n)||0)+1)}
  for(const fonte of fontes)for(const aba of fonte.abas){
   const header=aba.linhas[4],idx=Object.create(null),duplicate=new Set();
   if(Array.isArray(header))header.forEach((x,i)=>{const c=C.find(k=>norm(k)===norm(x));if(c){if(idx[c]!==undefined)duplicate.add(c);else idx[c]=i}});
   if(!Object.keys(idx).length){abasIgnoradas.push(fonte.id+' / '+aba.nome);continue}
   if(duplicate.size){abasIgnoradas.push(fonte.id+' / '+aba.nome+' (cabeçalho duplicado)');continue}
   const origem={arquivo:fonte.id,aba:String(aba.nome).slice(0,100)},list=[];
   abasLidas.push(origem.arquivo+' / '+origem.aba);
   aba.linhas.slice(6).forEach((row,i)=>{const n=norm(row?.[0]);if(!nomes.has(n))return;
    const registro={...origem,linha:i+7,idx,row};list.push({n,registro});});
   for(const {n,registro} of list){const t=rows.get(n)||[];t.push(registro);rows.set(n,t)}
  }
  if(!abasLidas.length)throw Error('Nenhuma aba com cabeçalho DED reconhecido na linha 5.');
  const resultado=[],resumo={estudantes:estudantes.length,localizados:0,cruzados:0,ambiguos:0,semRegistro:0,notasAusentes:0,divergencias:0};
  for(const aluno of estudantes){
   const n=norm(aluno.nome),rs=rows.get(n)||[],vis=new Set(),dup=rs.some(r=>{const k=JSON.stringify([r.arquivo,r.aba]);if(vis.has(k))return true;vis.add(k);return false});
   // IDs de homologação não são matrículas oficiais; nunca presumir uma
   // correspondência entre dois cadastros com o mesmo nome.
   const ambiguo=(contagem.get(n)||0)!==1||dup;
   if(rs.length)resumo.localizados++;else resumo.semRegistro++;
   if(ambiguo)resumo.ambiguos++;
   const componentes=[];
   for(const c of C){
    const periodos=ps.map(p=>{
     const origens=[];if(!ambiguo)for(const r of rs){if(r.idx[c]===undefined)continue;const col=r.idx[c]+p.offset,v=r.row[col],n=nota(v);if(n!==null)origens.push({arquivo:r.arquivo,aba:r.aba,linha:r.linha,coluna:col+1,nota:n});}
     const valores=[...new Set(origens.map(o=>o.nota))];
     // A fonte com valor zero é informação válida. Mais de oito ocorrências
     // por período requer revisão humana, sem truncar e deduzir a nota.
     return {rotulo:p.rotulo,origens:origens.slice(0,8),excesso:origens.length>8,ausente:!valores.length,divergente:valores.length>1}
    });
    const faltas=periodos.filter(p=>p.ausente).map(p=>p.rotulo),conflitos=periodos.filter(p=>p.divergente||p.excesso).map(p=>p.rotulo);
    if(!ambiguo){if(faltas.length)resumo.notasAusentes++;if(conflitos.length)resumo.divergencias++}
    componentes.push({componente:c,periodos:periodos.map(({rotulo,origens,excesso})=>({rotulo,origens,excesso})),faltas,conflitos,cruzado:!ambiguo&&periodos.some(p=>p.origens.some(o=>norm(o.aba)!==alvo))});
   }
   const cruzado=!ambiguo&&componentes.some(c=>c.cruzado);if(cruzado)resumo.cruzados++;
   resultado.push({nome:n,ambiguo,cruzado,componentes,abas:[...new Set(rs.map(r=>r.arquivo+' / '+r.aba))]});
  }
  return {resultado,resumo,abasLidas,abasIgnoradas};
 }
 return {analisar};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=EEMAImportacaoDED;
