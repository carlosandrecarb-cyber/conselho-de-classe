/**
 * COMPLEMENTO DO SERVIDOR PROTEGIDO V2 — HOMOLOGAÇÃO SOMENTE.
 * Não substitui as funções de autenticação, de revisão ou de auditoria existentes.
 * Não implantar ainda. Depende da conferência do JSON das matrículas e cópia de teste.
 * Requer EEMA_V2_Matriculas.gs no mesmo projeto.
 *
 * Dentro do switch do doPost existente, após autenticar e obter o lock, acrescentar:
 * case 'carregarContextoIntegradoV2': resultado=v2ContextoIntegrado_(ss,acesso,d); break;
 * case 'salvarDatashowLoteV2': resultado=v2SalvarDatashowLoteIntegrado_(ss,acesso,d); break;
 *
 * Acrescentar ANO_BASE_NAO_VALIDADO, HOMOLOGACAO_NAO_CONFIGURADA,
 * CONTROLE_DUPLICADO, REGISTRO_DUPLICADO, ANO_SEM_MATRICULAS e erros
 * MATRICULA_* à lista de erros permitidos (somente códigos, nunca dados pessoais).
 * Para habilitar, SOMENTE na cópia revisada: propriedades
 * V2_HOMOLOGACAO = SIM e V2_ANO_BASE = ano validado do BASE_ESTUDANTES.
 * Não gerar chave nova ou alterar V2_PLANILHA_ID na planilha oficial.
 */
function v2HomologacaoAno_(d){
  const p=PropertiesService.getScriptProperties();
  if(p.getProperty('V2_HOMOLOGACAO')!=='SIM')throw new Error('HOMOLOGACAO_NAO_CONFIGURADA');
  const ano=String(d.ano||''),base=p.getProperty('V2_ANO_BASE');
  // O cadastro possui ano letivo. Esta trava adicional impede testar ano não validado.
  if(!/^20\d{2}$/.test(ano)||ano!==base)throw new Error('ANO_BASE_NAO_VALIDADO');
  return ano;
}
function v2ContextoIntegrado_(ss,a,d){
  const ano=v2HomologacaoAno_(d);
  // Nesta primeira integração não expõe os rascunhos nem dados privados a docentes.
  if(a.perfil!=='ESPECIALISTA')throw new Error('ACESSO_NEGADO');
  const out={ano:Number(ano),turmas:a.turmas,estudantes:{},avaliacoes:{},revisoes:{},controles:{},
    modulos:['DATASHOW'],resultadoFinalDisponivel:false,fonteMatriculas:v2LayoutMatriculas_(),somenteLeitura:v2LayoutMatriculas_()==='HISTORICO_DATASHOW',periodosQualitativos:{}};
  out.estudantes=v2MatriculasIntegradas_(ss,ano,a.turmas);
  out.turmas=Object.keys(out.estudantes).sort();
  const professores=new Set(out.turmas);
  for(const r of v2Linhas_(ss,'V2_CONTROLE_CONSELHO')){
    const t=v2Norm_(r[1]),tri=r[2];if(String(r[0])!==ano||!professores.has(t))continue;
    const k=t+'|'+tri;if(Object.prototype.hasOwnProperty.call(out.controles,k))throw Error('CONTROLE_DUPLICADO');
    out.controles[k]=String(r[3]||'NAO_FINALIZADO');
  }
  for(const r of v2Linhas_(ss,'V2_DATASHOW')){
    const t=v2Norm_(r[1]),tri=r[2],nome=v2Norm_(r[3]);if(String(r[0])!==ano||!professores.has(t))continue;
    const k=t+'|'+nome+'|'+tri;if(Object.prototype.hasOwnProperty.call(out.revisoes,k))throw Error('REGISTRO_DUPLICADO');
    const rev=Number(r[9]);if(!Number.isInteger(rev)||rev<1)throw Error('REGISTRO_INVALIDO');
    const reg=JSON.parse(r[4]);if(!reg||typeof reg!=='object'||Array.isArray(reg))throw Error('REGISTRO_INVALIDO');
    out.revisoes[k]=rev;out.periodosQualitativos[tri]=(out.periodosQualitativos[tri]||0)+1;
    const alunos=out.avaliacoes[t]||(out.avaliacoes[t]={});
    const trimestres=alunos[nome]||(alunos[nome]={});trimestres[tri]=reg;
  }
  return out;
}
const EEMA_V2_CAMPOS_QUALI=['disciplina','atencao','conversa','interesse','participacao','aprendizagem','organizacao','atividades_sala','tarefa_casa','presenca','caracteristica','observacoes','outras_situacoes','acoes_escola','acoes_familia'];
function v2RegistroIntegrado_(d){
  const r={};for(const campo of EEMA_V2_CAMPOS_QUALI){
    if(Object.prototype.hasOwnProperty.call(d,campo)){if(typeof d[campo]!=='string'||d[campo].length>4000)throw Error('REGISTRO_INVALIDO');r[campo]=d[campo]}
  }
  if(!Object.keys(r).length)throw Error('REGISTRO_INVALIDO');
  return r;
}
function v2SalvarDatashowLoteIntegrado_(ss,a,d){
  const ano=v2HomologacaoAno_(d);if(a.perfil!=='ESPECIALISTA')throw Error('ACESSO_NEGADO');
  if(v2LayoutMatriculas_()==='HISTORICO_DATASHOW')throw Error('HISTORICO_SOMENTE_LEITURA');
  const ops=d.operacoes;if(!Array.isArray(ops)||!ops.length||ops.length>10)throw Error('REGISTRO_INVALIDO');
  const confirmados=[],revisoes={},falhas=[];
  const ids=new Set();
  for(const op of ops){
    const id=String(op.id||'');
    try{
      if(!/^[\w.-]{1,150}$/.test(id)||ids.has(id)||op.funcao!=='salvarAvaliacao'||String(op.ano)!==ano)throw Error('OPERACAO_NAO_HABILITADA');ids.add(id);
      const x=op.dados||{},k=v2Periodo_(a,{ano,turma:x.turma,trimestre:x.trimestre}),nome=v2Norm_(x.estudante),chave=k.turma+'|'+nome+'|'+k.tri;
      if(!Number.isInteger(op.revisao)||op.revisao<0)throw Error('CONFLITO_REVISAO');
      const dados={ano,turma:k.turma,trimestre:k.tri,estudante:nome,revisao:op.revisao,registro:v2RegistroIntegrado_(x)};
      try{
        const r=v2SalvarDatashowIntegrado_(ss,a,dados);confirmados.push(id);revisoes[id]={chave,revisao:r.revisao};
      }catch(e){
        // Uma resposta perdida pode ser reenviada. Só aceitar conteúdo idêntico,
        // exatamente uma revisão posterior e auditoria concluída para o mesmo usuário.
        if(String(e.message)!=='CONFLITO_REVISAO')throw e;
        const atuais=v2Linhas_(ss,'V2_DATASHOW').filter(r=>v2Chave_(r,k)&&v2Norm_(r[3])===nome);
        if(atuais.length!==1||Number(atuais[0][9])!==op.revisao+1)throw e;
        const atual=JSON.parse(atuais[0][4]);if(!Object.keys(dados.registro).every(f=>atual[f]===dados.registro[f]))throw e;
        const chaveAudit=JSON.stringify([ano,k.turma,k.tri,nome]);
        const audit=v2Linhas_(ss,'V2_AUDITORIA').some(r=>String(r[1]).toLowerCase()===a.email&&r[2]==='SALVAR_DATASHOW_CONCLUIDO'&&r[3]==='DATASHOW'&&r[4]===chaveAudit&&Number(r[5])===op.revisao+1);
        if(!audit)throw Error('AUDITORIA_PENDENTE');
        confirmados.push(id);revisoes[id]={chave,revisao:op.revisao+1};
      }
    }catch(e){falhas.push({id,codigo:String(e.message||'ERRO_SERVIDOR')})}
  }
  return {confirmados,revisoes,falhas};
}
