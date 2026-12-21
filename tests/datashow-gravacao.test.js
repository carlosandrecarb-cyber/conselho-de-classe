const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const src=fs.readFileSync('apps-script/EEMA_Acesso_Institucional.gs','utf8');
const H=['Ano','Turma','Trimestre','Estudante','RegistroJSON','LinhaLegada','DataLegada','QuantidadeLancamentos','Estado','Revisao','MigradoEm'];
const original={disciplina:'🟢 Convive bem com todos',atencao:'🟡 Às vezes se distrai',conversa:'🟢 A conversa não atrapalha as aulas',interesse:'🟢 Demonstra interesse nas aulas',participacao:'🟢 Participa das aulas',aprendizagem:'🟢 Aprende conforme o esperado',organizacao:'🟢 É organizado',atividades_sala:'🟢 Realiza as atividades em sala',tarefa_casa:'🟢 Faz as tarefas de casa regularmente',presenca:'🟢 Comparece regularmente às aulas',caracteristica:'BOM/BOA',observacoes:'PARECER 2T',outras_situacoes:'OBS 2T',acoes_escola:'Antiga',acoes_familia:'Antiga'};
function ambiente(){
 let uid=0;
 const ctx=vm.createContext({PropertiesService:{getScriptProperties:()=>({getProperty:k=>({V2_ANO_BASE:'2026',V2_HOMOLOGACAO:'SIM',V2_RESULTADOS_HABILITADOS:'SIM'})[k]})},SpreadsheetApp:{flush(){}},Utilities:{getUuid:()=>String(++uid)}});
 vm.runInContext(src,ctx);
 const hdr=vm.runInContext('EEMA_RES_HEADERS',ctx);
 const row=(t,n,tri,obj)=>['2026',t,tri,n,JSON.stringify(obj),3,'2026-10-01',1,'IMPORTADO',1,'2026-12-06'];
 const dados={V2_MATRICULAS_INTEGRADAS:[['Ano','Turma','EstudanteID','Estudante','Fonte'],['2026','6R1','a','ALUNO A','HISTORICO'],['2026','6R1','b','ALUNO B','HISTORICO'],['2026','6R2','c','ALUNO C','HISTORICO']],V2_DATASHOW:[H,row('6R1','ALUNO A','2º Trimestre',original),row('6R1','ALUNO B','2º Trimestre',original),row('6R1','ALUNO B','3º Trimestre',{...original,observacoes:'JÁ FEITO'}),row('6R2','ALUNO C','2º Trimestre',original)],V2_RESULTADOS:[Array.from(hdr)],V2_CONTROLE_CONSELHO:[['Ano']],V2_AUDITORIA:[['DataHora','Autor','Operacao','Entidade','Chave','Revisao','Motivo','AnteriorJSON','NovoJSON']]};
 function sheet(n){const rows=dados[n];if(!rows)return null;return {getLastColumn:()=>Math.max(0,...rows.map(r=>r.length)),getLastRow:()=>rows.length,getMaxRows:()=>1000,insertRowsAfter(){},getDataRange:()=>({getDisplayValues:()=>rows.map(r=>r.map(String))}),getRange:(r,c,nr,nc)=>({getDisplayValues:()=>rows.slice(r-1,r-1+nr).map(a=>a.slice(c-1,c-1+nc).map(String)),setValues:vs=>vs.forEach((a,i)=>{rows[r-1+i]=Array.from(a)})})}}
 const ss={getSheetByName:sheet};const a={perfil:'ESPECIALISTA',email:'teste@example.invalid',turmas:['6R1','6R2']};
 const copiar=turma=>ctx.v2ReplicarDatashow3T_(ss,a,{ano:'2026',turma});
 const salvar=(id,rev,tri,campos={},nome='ALUNO A')=>ctx.v2SalvarDatashow3TLote_(ss,a,{ano:'2026',operacoes:[{id,ano:2026,funcao:'salvarAvaliacao',revisao:rev,dados:{turma:'6R1',estudante:nome,trimestre:tri,...original,...campos}}]});
 const get=(nome,tri)=>dados.V2_DATASHOW.find(r=>r[3]===nome&&r[2]===tri);
 const contexto=()=>ctx.v2ResContexto_(ss,a,{ano:'2026'});
 return {ctx,dados,copiar,salvar,get,contexto}
}
test('replica no 3T sem sobrescrever histórico ou avaliações existentes e conclui auditoria',()=>{
 const t=ambiente(),antes=t.get('ALUNO A','2º Trimestre').slice();let r=t.copiar('6R1');assert.equal(r.copiados,1);assert.equal(r.existentes,1);
 assert.deepEqual(t.get('ALUNO A','2º Trimestre'),antes);
 assert.equal(JSON.parse(t.get('ALUNO B','3º Trimestre')[4]).observacoes,'JÁ FEITO');
 let q=JSON.parse(t.get('ALUNO A','3º Trimestre')[4]);assert.equal(q.observacoes,'PARECER 2T');assert.equal(q.acoes_escola.split('; ').length,12);assert.match(q.acoes_familia,/Fortalecer hábitos/);
 assert.equal(t.copiar('TODAS').copiados,1);assert.equal(t.copiar('TODAS').copiados,0);
 assert.equal(t.dados.V2_AUDITORIA.filter(r=>r[2]==='REPLICAR_2T_CONCLUIDO').length,2);
});
test('salva edição 3T, consulta em outra sessão, reenvio idempotente, conflito e bloqueio do 2T',()=>{
 const t=ambiente();t.copiar('TODAS');const mud={atencao:'🔴 Distrai-se com frequência',observacoes:'PARECER NOVO'};
 const r=t.salvar('op-1',1,'3º Trimestre',mud);assert.equal(r.confirmados[0],'op-1');assert.equal(r.revisoes['op-1'].revisao,2);
 const data=t.contexto();assert.equal(data.avaliacoes['6R1']['ALUNO A']['3º Trimestre'].observacoes,'PARECER NOVO');assert.equal(data.revisoes['6R1|ALUNO A|3º Trimestre'],2);assert.equal(data.avaliacoes['6R1']['ALUNO A']['2º Trimestre'].observacoes,'PARECER 2T');
 assert.equal(t.salvar('op-1',1,'3º Trimestre',mud).confirmados[0],'op-1');
 assert.equal(t.salvar('op-conflict',1,'3º Trimestre',{observacoes:'OUTRO'}).falhas[0].codigo,'CONFLITO_REVISAO');
 assert.equal(t.salvar('op-2t',1,'2º Trimestre',mud).falhas[0].codigo,'PERIODO_INVALIDO');
 assert.match(JSON.parse(t.get('ALUNO A','3º Trimestre')[4]).acoes_familia,/Visitar a escola/);
 t.dados.V2_CONTROLE_CONSELHO.push(['2026','6R1','3º Trimestre','FINALIZADO']);assert.equal(t.salvar('op-lock',2,'3º Trimestre').falhas[0].codigo,'CONSELHO_FINALIZADO');
});
test('avaliação nova pode ser iniciada sem copiar o registro anterior',()=>{
 const t=ambiente(),r=t.salvar('op-first',0,'3º Trimestre',{observacoes:'Avaliação inédita'});assert.equal(r.confirmados[0],'op-first');assert.equal(t.get('ALUNO A','3º Trimestre')[9],1);assert.equal(t.copiar('6R1').copiados,0);
});
