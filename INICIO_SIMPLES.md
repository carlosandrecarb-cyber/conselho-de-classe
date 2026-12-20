# Conselho de Classe — roteiro de implantação simplificado

## Para Carlos André
Não é necessário repetir os diagnósticos anteriores, testar cada função ou editar trechos isolados do servidor. Os registros recebidos já foram suficientes para preparar a consulta histórica, sem alterar a base oficial.

**Por enquanto não altere a planilha original, Código.gs ou a implantação atual.**

Quando a conexão de homologação estiver pronta, haverá apenas um procedimento de instalação no Apps Script:
1. Em uma cópia separada da planilha com o nome exato **EEMA - HOMOLOGACAO**, use um projeto de script separado do oficial.
2. Cole o conteúdo integral de `apps-script/EEMA_Configuracao_Unica.gs` em um único arquivo do projeto separado. Não combine esse arquivo com outros servidores que tenham funções doGet ou doPost.
3. Salve e execute uma vez `prepararIntegracaoEEMA`. Ele valida os cabeçalhos, registros, revisões e acessos automaticamente; não modifica as células.

A função prepara exclusivamente uma consulta histórica de 2026. Não é uma instalação definitiva; não concede permissão para editar resultados ou emitir documentos oficiais, nem autoriza publicar o endpoint. A autenticação Google e o gateway de preview ainda precisam ser configurados e validados. O segredo ficará nas propriedades do script e no ambiente privado do gateway, nunca no GitHub, navegador ou mensagens.

## Para o desenvolvimento
- `npm run gerar:servidor` recompõe o arquivo único de consulta.
- `npm test` executa as verificações automatizadas com dados fictícios, sem planilha real.
- O arquivo isolado não oferece nenhuma rota de escrita, mesmo que suas propriedades sejam alteradas; o histórico de 2026 não é considerado cadastro ativo.
- Conservar os originais e os 453 registros qualitativos; não deduzir a disciplina de uma progressão sem identificação.
- Dados históricos consultados ficam na sessão do navegador e são removidos na saída; não usar conta em computador compartilhado, nem habilitar gravação real sem revisão da privacidade dos rascunhos.
- Manter a base oficial fechada para esta versão. A escrita real, conciliação de cadastro, notas, decisões, emissão oficial/atas e perfis docentes continuam pendentes de integração e validação. As telas e impressos demonstrativos não comprovam que o banco oficial salva.
- A escola poderá confirmar futuramente se os 27 resultados legados são reais e qual o seu ano; até lá, não importar automaticamente.

A meta é que as verificações sejam automáticas e que o responsável faça somente as ações indispensáveis de autorização e validação do fluxo final.
