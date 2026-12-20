/**
 * Somente leitura. Compara os dois cadastros com o histórico de 2026,
 * por correspondência EXATA de turma e nome normalizado (sem publicar nomes).
 * A hipótese das colunas A=número, B=nome, C=turma só é aceita após conferência.
 */
function diagnosticoReconciliacaoEEMA(){
  const ss=SpreadsheetApp.getActiveSpreadsheet();
  const linhas=n=>{const sh=ss.getSheetByName(n);return sh&&sh.getLastRow()>1?sh.getDataRange().getDisplayValues().slice(1):[]};
  const norm=v=>String(v??'').trim().toUpperCase().replace(/\s+/g,' ');
  const canon=v=>norm(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Z0-9]/g,'');
  const key=(t,n)=>JSON.stringify([norm(t),norm(n)]);
  const turmaValida=v=>/^\d{1,2}[A-Z]{1,3}\d{1,2}$/.test(norm(v));
  function mapa(rows,ci,ni,filtra=()=>true){
    const set=new Set(),porTurma={};let dup=0,invalidos=0,total=0,numerosChamada=0;
    for(const r of rows){if(!filtra(r))continue;total++;if(/^\d+$/.test(String(r[0]||"").trim()))numerosChamada++;const t=norm(r[ci]),n=norm(r[ni]);
      if(!turmaValida(t)||!n){invalidos++;continue}
      const k=key(t,n);if(set.has(k)){dup++;continue}set.add(k);porTurma[t]=(porTurma[t]||0)+1
    }
    return {set,porTurma,total,duplicados:dup,invalidos,unicos:set.size,numerosChamada}
  }
  function comparar(a,b){let iguais=0;for(const k of a.set)if(b.set.has(k))iguais++;return {correspondencias:iguais,soPrimeiro:a.set.size-iguais,soSegundo:b.set.size-iguais}}
  function resumir(a){return {total:a.total,unicos:a.unicos,duplicados:a.duplicados,invalidos:a.invalidos,numerosNaColunaA:a.numerosChamada}}
  const b=mapa(linhas('BASE_ESTUDANTES'),2,1),e=mapa(linhas('ESTUDANTES'),2,1),
    d=mapa(linhas('V2_DATASHOW'),1,3,r=>String(r[0]).trim()==='2026'&&canon(r[2])==='2TRIMESTRE');
  console.log('BASE_COLUNAS_ABC '+JSON.stringify(resumir(b)));
  console.log('ESTUDANTES_COLUNAS_ABC '+JSON.stringify(resumir(e)));
  console.log('DATASHOW_2026_2T '+JSON.stringify(resumir(d)));
  console.log('BASE_X_DATASHOW '+JSON.stringify(comparar(b,d)));
  console.log('ESTUDANTES_X_DATASHOW '+JSON.stringify(comparar(e,d)));
  console.log('BASE_X_ESTUDANTES '+JSON.stringify(comparar(b,e)));
  const porTurma={};for(const t of [...new Set([...Object.keys(b.porTurma),...Object.keys(e.porTurma),...Object.keys(d.porTurma)])].sort())porTurma[t]=[b.porTurma[t]||0,e.porTurma[t]||0,d.porTurma[t]||0];
  console.log('POR_TURMA_BASE_ESTUDANTES_DATASHOW '+JSON.stringify(porTurma));
  const fases={};for(const r of linhas('PONTOS_DED')){
    const k=canon(r[1]),rotulo=['1','2','3','1T','2T','3T','1TRIMESTRE','2TRIMESTRE','3TRIMESTRE','FINAL','RESULTADOFINAL','TOTALFINAL','NOTAFINAL','ANUAL','TOTAL','EI','ESTUDOSINDEPENDENTES','RECUPERACAOFINAL'].includes(k)?k:'OUTRA_ETAPA_NAO_EXIBIDA';
    fases[rotulo]=(fases[rotulo]||0)+1
  }
  console.log('FASES_PONTOS_DED '+JSON.stringify(fases));
  for(const [aba,t,n] of [['RESULTADOS_TRIMESTRAIS',1,3],['PONTOS_DED',0,2],['RESULTADOS_FINAIS',1,2]]){
    const m=mapa(linhas(aba),t,n);
    console.log(aba+'_X_CADASTROS '+JSON.stringify({estudantesDistintos:m.unicos,linhas:m.total,naBase:comparar(m,b).correspondencias,noCadastroAtual:comparar(m,e).correspondencias,noDatashow:comparar(m,d).correspondencias,invalidos:m.invalidos}))
  }
}
