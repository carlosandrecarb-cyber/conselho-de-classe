'use strict';
// A homologação é explícita e não abre conexão no ambiente de produção.
const OPERACOES = new Set(['sessaoV2','carregarContextoIntegradoV2','salvarDatashowLoteV2','salvarResultadosLoteV2']);
const endpointValido=v=>typeof v==='string' && /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(v);
const config=env=>({
  habilitado:env.EEMA_HOMOLOGACAO==='1' && env.VERCEL_ENV==='preview' &&
    endpointValido(env.EEMA_APPS_SCRIPT_URL) &&
    /^[\w.-]+\.apps\.googleusercontent\.com$/.test(env.GOOGLE_CLIENT_ID||'') &&
    typeof env.V2_GATEWAY_SECRET==='string'&&env.V2_GATEWAY_SECRET.length>=32,
  clientId:env.GOOGLE_CLIENT_ID||''
});
function identidade(verificado){
  if(!verificado?.sub || verificado.email_verified!==true || typeof verificado.email!=='string')return null;
  const email=verificado.email.trim().toLowerCase();
  // Google é autoridade do e-mail Gmail ou de conta Google Workspace (hd).
  // Identidades externas sem domínio afirmado requerem cadastro por sub, ainda não implementado.
  if(!email.endsWith('@gmail.com')&&!verificado.hd)return null;
  if(!/^[^\s@]+@[^\s@]+$/.test(email))return null;
  return {email,sub:verificado.sub,nome:String(verificado.name||email)};
}
function payload({funcao,dados,ano},usuario,segredo){
  if(!OPERACOES.has(funcao))throw Error('OPERACAO_NAO_HABILITADA');
  // Não confiar em e-mail, perfil ou segredo recebidos do navegador.
  if(dados!==null&&dados!==undefined&&(typeof dados!=='object'||Array.isArray(dados)))throw Error('REGISTRO_INVALIDO');
  const a=String(ano||dados?.ano||'');
  if(funcao!=='sessaoV2'&&!/^20\d{2}$/.test(a))throw Error('PERIODO_INVALIDO');
  return {funcao,gateway:segredo,email:usuario.email,dados:funcao==='sessaoV2'?{}:{...(dados||{}),ano:a}};
}
module.exports={OPERACOES,config,identidade,payload};
