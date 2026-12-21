/* Instalação somente na matriz institucional. */
(function(){
const box=$('vinculos'),save=$('saveVinculos'),list=$('vinculosLista'),info=$('vinculosInfo'),optional=$('reviewVinculos');
let pendentes=[],emCurso=false;
let estados={};function ocupado(v){emCurso=v;for(const id of ['compare','apply','reviewVinculos','plan1','plan2','turma','fase','refresh','sync','print']){if(v){estados[id]=$(id).disabled;$(id).disabled=true}else $(id).disabled=!!estados[id]}save.disabled=v}
window.addEventListener('beforeunload',ev=>{if(emCurso){ev.preventDefault();ev.returnValue='Aguarde a confirmação da operação.'}});
document.querySelector('.eema-direct-nav').addEventListener('click',ev=>{if(emCurso&&ev.target.closest('a')){ev.preventDefault();alert('Aguarde a confirmação da operação no banco.')}});
function cadastro(){return E.turmas().flatMap(t=>E.ler('mestra_estudantes_'+t,[]).map(a=>({...a,turma:t})))}
function reset(){pendentes=[];box.hidden=true;info.textContent='';list.innerHTML=''}
for(const id of ['plan1','plan2'])$(id).addEventListener('change',reset);
function renderVinculos(r){
 pendentes=r.itens;box.hidden=false;info.textContent=pendentes.length+' possível(is) mudança(s) de turma. '+(r.ambiguos.length?r.ambiguos.length+' nome(s) repetido(s) exigem conferência de identidade na importação. ':'')+(pendentes.length?'Conferência opcional: altere apenas os casos que você conhece. As demais turmas cadastradas serão mantidas.':'Nenhum vínculo divergente ainda sem confirmação.');
 list.innerHTML=pendentes.map((x,i)=>'<div class="vinc-row"><div><b>'+esc(x.nome)+'</b><div>Cadastrado: '+esc(x.atual)+' • Localizado em: '+esc(x.abas.join(', '))+'</div></div><label>Turma atual<select data-vinculo="'+i+'"><option value="">Escolha...</option>'+E.turmas().map(t=>'<option value="'+esc(t)+'">'+esc(t)+(t===x.atual?' (manter)':'')+'</option>').join('')+'</select></label></div>').join('');
 save.hidden=!pendentes.length;save.disabled=emCurso;
}
async function verificar(){
 if(emCurso)return;ocupado(true);
 try{
  if(!E.resultadosEditaveis()||E.countPending())throw Error('Aguarde a confirmação das alterações antes de conferir turmas.');
  const a=await readDED($('plan1').files[0],'A'),b=$('plan2').files[0]?await readDED($('plan2').files[0],'B'):null;
  const r=EEMAVinculosDED.suspeitos(b?[a,b]:[a],cadastro(),E.turmas());
  renderVinculos(r);msg('Conferência opcional disponível. Você pode continuar a importação sem alterar os vínculos cadastrados.');
 }catch(e){msg(e.message,true)}finally{ocupado(false)}
}
optional.onclick=()=>{if(!box.hidden){box.hidden=true;return}return verificar()};
save.onclick=async()=>{
 if(emCurso||E.countPending())return;
 const decisoes=[...list.querySelectorAll('select[data-vinculo]')].filter(x=>x.value).map(el=>{const item=pendentes[Number(el.dataset.vinculo)];return {id:item.id,anterior:item.atual,destino:el.value,evidencia:item.evidencia}});
 if(!decisoes.length){msg('Escolha pelo menos uma turma atual.',true);return}
 ocupado(true);let falhas=[],alterou=false;
 try{
  const r=await E.request('conferirVinculos',{decisoes});if(r.erro)throw Error(r.erro);falhas=r.falhas||[];alterou=true;
  imported=null;$('review').hidden=true;const etapa=fase();const novo=await E.sync();if(novo.erro){throw Error(novo.erro+' — clique em Atualizar banco antes de continuar.')}
  init();$('fase').value=etapa;render();
 }catch(err){msg(err.message,true);return}finally{ocupado(false);if(alterou)$('apply').disabled=true}
 $('apply').disabled=true;await verificar();
 if(falhas.length)msg(falhas.length+' vínculo(s) não confirmado(s): '+(falhas.some(f=>f.codigo==='VINCULO_COM_RESULTADO')?'há notas/conselho já registrados; não foram movidos. Solicite regularização antes de prosseguir.':'confira o cadastro e tente novamente.'),true);
};
})();
