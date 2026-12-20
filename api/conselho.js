'use strict';
const {OAuth2Client}=require('google-auth-library');
const {config,identidade,payload}=require('../lib/gateway.cjs');
const google=new OAuth2Client();
module.exports=async(req,res)=>{
  res.setHeader('Cache-Control','no-store, private');
  res.setHeader('X-Content-Type-Options','nosniff');
  const cfg=config(process.env);
  if(req.method==='GET')return res.status(200).json({habilitado:cfg.habilitado,clientId:cfg.habilitado?cfg.clientId:''});
  if(req.method!=='POST')return res.status(405).json({erro:'Método não permitido'});
  if(!cfg.habilitado)return res.status(503).json({erro:'Integração de homologação ainda não configurada'});
  try{
    const token=String(req.headers.authorization||'').match(/^Bearer ([^\s]{10,8192})$/)?.[1];
    if(!token)return res.status(401).json({erro:'Entre com sua conta Google'});
    let claims;
    try{const ticket=await google.verifyIdToken({idToken:token,audience:cfg.clientId});claims=ticket.getPayload()}
    catch{return res.status(401).json({erro:'Sessão Google inválida ou expirada. Entre novamente; os rascunhos ficam preservados.'})}
    const u=identidade(claims);if(!u)return res.status(403).json({erro:'Conta Google não autorizada para este cadastro'});
    const body=typeof req.body==='string'?JSON.parse(req.body):req.body;
    if(!body || JSON.stringify(body).length>240000)return res.status(400).json({erro:'Solicitação inválida ou muito grande'});
    let p;try{p=payload(body,u,process.env.V2_GATEWAY_SECRET)}catch(e){return res.status(400).json({erro:e.message})}
    const r=await fetch(process.env.EEMA_APPS_SCRIPT_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(p),signal:AbortSignal.timeout(50000),redirect:'follow'});
    const j=await r.json();if(!r.ok||!j||typeof j!=='object')return res.status(502).json({erro:'Banco não confirmou a operação'});
    if(j.sucesso!==true)return res.status(409).json({erro:String(j.codigo||'ERRO_SERVIDOR'),codigo:String(j.codigo||'ERRO_SERVIDOR')});
    if(body.funcao==='sessaoV2')return res.status(200).json({sucesso:true,...j.dados,email:u.email,nome:u.nome});
    return res.status(200).json({sucesso:true,dados:j.dados});
  }catch{return res.status(502).json({erro:'Não foi possível confirmar o banco. Preserve os rascunhos e tente novamente.'})}
};
