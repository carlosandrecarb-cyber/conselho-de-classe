'use strict';
// Mantém o arquivo de consulta anterior e gera uma alternativa para a cópia.
const fs=require('node:fs');
let s=fs.readFileSync('apps-script/EEMA_Configuracao_Unica.gs','utf8');
s=s.replace('CONFIGURAÇÃO ÚNICA, CONSULTA HISTÓRICA PROTEGIDA','CONFIGURAÇÃO ÚNICA, RESULTADOS INTEGRADOS EM HOMOLOGAÇÃO')
 .replace('Executar prepararIntegracaoEEMA apenas uma vez. Nenhuma célula é alterada.','Executar prepararSistemaIntegradoEEMA na CÓPIA. Instala colunas e identificadores de teste.')
 .replace("modo:'CONSULTA_HISTORICA',escrita:false","modo:'HOMOLOGACAO_RESULTADOS',escrita:v2ResultadosAtivos_()")
 .replace("if(p.funcao==='carregarContextoIntegradoV2')return v2Json_({sucesso:true,dados:v2ContextoIntegrado_(ss,a,p.dados||{})});","if(['carregarContextoIntegradoV2','salvarResultadosLoteV2'].includes(p.funcao)){const lock=LockService.getScriptLock();lock.waitLock(20000);try{return v2Json_({sucesso:true,dados:p.funcao==='carregarContextoIntegradoV2'?v2ResContexto_(ss,a,p.dados||{}):v2SalvarResultadosLote_(ss,a,p.dados||{})})}finally{lock.releaseLock()}}")
 .replace("'ABA_AUSENTE'];","'ABA_AUSENTE','ESTRUTURA_RESULTADOS_DIVERGENTE','REVISAO_RESULTADO_INCOMPLETA','REGISTRO_RESULTADO_INVALIDO','MATRICULA_DUPLICADA','AUDITORIA_PENDENTE'];");
s+='\n'+fs.readFileSync('resultados-core.js','utf8')+'\n'+fs.readFileSync('apps-script/EEMA_V2_Resultados.gs','utf8')+'\nfunction prepararSistemaIntegradoEEMA(){prepararIntegracaoEEMA();prepararResultadosNaCopiaEEMA()}\n';
fs.writeFileSync('apps-script/EEMA_Instalacao_Integrada.gs',s);
