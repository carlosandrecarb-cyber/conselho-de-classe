/* Regras compartilhadas entre matriz, servidor Apps Script e testes. */
var EEMAResultados=(function(){
 'use strict';
 const C=['Arte','Ciências','Educação Física','Ensino Religioso','Geografia','História','Língua Inglesa','Língua Portuguesa','Matemática'];
 const especiais=new Set(['Arte','Educação Física','Ensino Religioso']);
 const ET=['1º Trimestre','2º Trimestre','3º Trimestre','Recuperação Final','Estudos Independentes','FINAL'];
 const AP='APROVADO(A)',PP='APROVADO(A) COM PROGRESSÃO PARCIAL',RP='REPROVADO(A)',PEND='NÃO CONFERIDO',PC='PROGRESSÃO PARCIAL',AC=AP+' PELO CONSELHO';
 const clone=x=>JSON.parse(JSON.stringify(x||{}));
 const limite=e=>e==='1º Trimestre'?20:e==='2º Trimestre'?36:60;
 const nota=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100?v:(()=>{throw Error('NOTA_INVALIDA')})();
 const sitNota=(n,e)=>e==='FINAL'?(n>=60?AP:PC):n>=limite(e)?'APROVADO':e==='Estudos Independentes'?'EI':'REC';
 function visao(x,e){
  const r=clone(x);r.componentes=r.componentes||{};
  for(const c of C){
   const i=r.componentes[c]||(r.componentes[c]={});
   i.nota=i.notaConselho??i.notaOriginal??null;i.alterado=!!i.decisaoConselho;
   i.notaAnterior=i.notaOriginal??null;
   i.situacao=e==='FINAL'&&especiais.has(c)?AP:i.divergenciaPendente?PEND:i.decisaoConselho||i.situacaoOriginal||PEND;
  }
  if(e==='FINAL'){
   const lista=C.filter(c=>!especiais.has(c)).map(c=>r.componentes[c]);
   const pend=lista.filter(i=>[PC,RP].includes(i.situacao));r.status=lista.some(i=>i.situacao===PEND)?PEND:r.decisaoFinal===RP?RP:pend.length===0?AP:pend.length<=3?PP:RP;
   for(const i of pend)i.situacao=r.status===RP?RP:PC;
   r.prog=C.filter(c=>[PC,RP].includes(r.componentes[c].situacao)).join(', ');
  }
  return r;
 }
 function aplicar(base,e,mudancas){
  if(!ET.includes(e)||!Array.isArray(mudancas)||!mudancas.length||mudancas.length>120)throw Error('REGISTRO_INVALIDO');
  const r=clone(base);r.componentes=r.componentes||{};
  for(const m of mudancas){
   if(!m||typeof m!=='object')throw Error('REGISTRO_INVALIDO');
   if(m.tipo==='geral'){
    if(e!=='FINAL')throw Error('DECISAO_INVALIDA');
    if(m.valor==='APROVAR_TODOS'||m.valor==='NAO_APROVAR_TODOS'){
     for(const c of C.filter(c=>!especiais.has(c))){const i=r.componentes[c]||(r.componentes[c]={});i.decisaoConselho=m.valor==='APROVAR_TODOS'?AC:PC;i.divergenciaPendente=false}
     delete r.decisaoFinal;delete r.justificativaFinal;
    }else if(m.valor===RP){
     if(visao(r,e).status===PEND||typeof m.motivo!=='string'||!m.motivo.trim()||m.motivo.length>2000)throw Error('DECISAO_INVALIDA');
     r.decisaoFinal=RP;r.justificativaFinal=m.motivo.trim();
    }else throw Error('DECISAO_INVALIDA');continue;
   }
   const c=m.componente;if(!C.includes(c))throw Error('COMPONENTE_INVALIDO');
   if(e==='FINAL'&&especiais.has(c)&&m.tipo!=='importar')throw Error('DECISAO_INVALIDA');
   const i=r.componentes[c]||(r.componentes[c]={});
   if(m.tipo==='importar'){
    const a=m.a===null?null:nota(m.a),b=m.duas?(m.b===null?null:nota(m.b)):null;
    if(a===null&&b===null)continue;
    i.origem='IMPORTACAO_DED';
    if(m.duas&&a!==b){i.divergencia='Fonte A '+(a??'ausente')+' / Fonte B '+(b??'ausente');i.divergenciaPendente=true;if(!i.decisaoConselho){i.notaOriginal=null;i.situacaoOriginal=PEND}continue}
    const n=a??b;
    if(i.decisaoConselho&&i.notaOriginal!==n){i.divergencia='Nova fonte '+n+'; deliberação preservada';i.divergenciaPendente=true;continue}
    i.notaOriginal=n;i.situacaoOriginal=sitNota(n,e);i.divergenciaPendente=false;delete i.divergencia;
   }else if(m.tipo==='nota'){
    const n=nota(m.valor);i.notaConselho=n;i.decisaoConselho=e==='FINAL'&&n>=60?AC:sitNota(n,e);i.divergenciaPendente=false;
    // Nova decisão por componente exige reavaliar eventual retenção geral.
    delete r.decisaoFinal;delete r.justificativaFinal;
   }else if(m.tipo==='situacao'){
    const permitidas=e==='FINAL'?[AC,PC,PEND]:['APROVADO','REC','EI',PEND];
    if(!permitidas.includes(m.valor))throw Error('DECISAO_INVALIDA');
    i.decisaoConselho=m.valor;i.divergenciaPendente=false;delete r.decisaoFinal;delete r.justificativaFinal;
   }else throw Error('REGISTRO_INVALIDO');
  }
  return visao(r,e)
 }
 return {C,ET,AP,PP,RP,PEND,PC,AC,visao,aplicar};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=EEMAResultados;
