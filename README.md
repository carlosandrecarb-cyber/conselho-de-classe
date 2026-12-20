# Conselho de Classe EEMA — integração em homologação

**Não mesclar nem publicar em produção. Nenhuma alteração no banco oficial foi realizada.**

## Situação
A estrutura V2 protegida do Apps Script fornecida pelo responsável permanece a referência. Ela já possui autorização por e-mail e turma, revisão de cada avaliação, bloqueio do conselho finalizado e auditoria. O protótipo anterior de autenticação por senha e banco paralelo foi descartado.

- Layout completo e impressos continuam disponíveis com os dados fictícios de demonstração.
- Preparado primeiro conector para o Datashow V2 existente. Os demais módulos não se conectam ao banco real até verificar as estruturas de resultados, matrículas, docentes, controles e atas. 
- A base atual associa o estudante à turma, sem ano na chave. O adaptador só aceita o ano letivo explicitamente validado na cópia de teste. Não transferir a matrícula de 2026 automaticamente para 2027.
- O lote de Datashow utiliza a revisão e o método de salvamento existentes; falha de revisão não é sobrescrita. Uma resposta perdida é confirmada somente se a revisão, conteúdo e auditoria de conclusão coincidirem. Não promete sincronização instantânea.

## Primeira ação — somente leitura
Acrescentar o conteúdo de apps-script/Diagnostico_Leitura_V2.gs ao fim do Código.gs atual (sem remover código). Salvar e executar diagnosticoEstruturaConselhoV2 no editor. Copiar apenas a saída do registro de execução. Mostra cabeçalhos, contagens e estado da configuração, **sem dados individuais e sem segredos**. Não implantar nada nesta etapa.

## Cópia de homologação — depois da conferência
1. Backup da planilha e do script; conferir a base, as abas V2 e as divergências.
2. Em cópia separada, revisar apps-script/EEMA_V2_Compatibilidade.gs. Adicionar às rotas protegidas V2 conforme comentários. Manter a autenticação V2, não substituir a tabela V2_DATASHOW, nem instalar o rascunho V3. Configurar V2_ANO_BASE, V2_HOMOLOGACAO, V2_PLANILHA_ID (da cópia) e chave de gateway própria da cópia. Confirmar se os cabeçalhos e revisões correspondem ao código original.
3. Criar cliente OAuth Web do Google para o endereço estável de preview na Vercel; restringir origem e validar o e-mail via V2_ACESSOS. Configuração de preview: GOOGLE_CLIENT_ID (identificador público), EEMA_APPS_SCRIPT_URL (URL de teste), V2_GATEWAY_SECRET (segredo compartilhado, nunca disponibilizado no navegador), EEMA_HOMOLOGACAO=1. O gateway rejeita produção e qualquer função não permitida. Não configurar essas variáveis com a planilha oficial.
4. Testar com **dados fictícios**, dois navegadores, sessões expiradas, falta de conexão, conflito de revisão, fechamento de conselho, reenvio e dados completos. Conferir escaping e armazenamento de dados locais antes de utilizar registros pessoais. O token Google de curta duração fica na sessão do navegador neste protótipo; não utilizar em computador compartilhado. O novo gateway é rascunho e ainda precisa do teste OAuth real.
5. Mapear V2_RESULTADOS e outras abas com os cabeçalhos do diagnóstico, migrar apenas quando a estrutura for confirmada, verificar contagens e amostras, validar documentos e regras de situação (incluindo limites da matriz) pela escola. Não criar uma segunda fonte de resultados.
6. Definir permissões docentes e acesso a deliberações publicadas com a equipe. A participação docente real ainda não está habilitada nesta integração.
7. Só após aprovação, concluir a migração e configurar implantação de produção com proteção equivalente, sem liberar os códigos antigos.

## Testes
npm test — regras, gateway e compatibilidade V2 em dados fictícios e dependências simuladas.
node --check api/conselho.js — sintaxe do gateway (a biblioteca Google será instalada na build Vercel; não executada localmente).
tests/smoke.py — teste visual/PDF pendente, depende de Chromium/Playwright e de servidor local.
