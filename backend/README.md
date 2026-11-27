# Ativação da assistente

O modo local funciona sem conta e guarda registros e documentos no IndexedDB do navegador. A IA generativa e a leitura de PDFs/fotos ainda exigem ativação. O painel original e sua chave local `plataforma_unemat_v5` permanecem intactos.

## Infraestrutura

1. Selecionar um projeto Supabase dedicado ao Transforma-Ações e confirmar plano/custo antes de criá-lo. Não aplicar o esquema em outro aplicativo.
2. Executar `schema.sql` e depois `astra-budget.sql` em migrações e revisar os advisors. As tabelas e o bucket são privados por usuário; os originais nunca vão para o GitHub.
3. Em Auth, configurar a URL do aplicativo e permitir a URL exata `https://ernandes-sobreira.github.io/transforma-acoes/assistente.html` nos redirecionamentos de confirmação e recuperação de senha. Configurar provedor de e-mail para produção.
4. Preencher somente URL e chave publicável em `assets/config.mjs`. Não inserir chave da OpenAI, service_role ou outro segredo no frontend.
5. Publicar a Edge Function `transforma-assistente` com `backend/index.ts`, `backend/astra-budget.mjs` e `assets/finance.mjs`, preservando os caminhos relativos. Manter verificação de JWT ativada e a verificação adicional de usuário no handler.
6. Configurar no servidor `OPENAI_API_KEY` de projeto OpenAI exclusivo deste app, `TA_ASTRA_OWNER_ID` (UUID autenticado do titular), `ALLOWED_ORIGINS` e, após a validação, `TA_ASTRA_ENABLED=true`. O modelo é GPT-6.2 Astra; a função exige a credencial service role disponível exclusivamente no servidor. Credenciais devem entrar pelo mecanismo seguro de segredos do provedor. Não enviar chaves por chat nem adicioná-las ao repositório.
7. Testar cadastro, confirmação, recuperação, upload, download, chat, extração e isolamento entre duas contas reais de teste antes de liberar a nuvem para usuários.

## Comportamento financeiro

- Valores monetários em centavos inteiros; orçamento desconhecido é `null`.
- Caixa livre = recebimentos registrados − despesas pagas − reservas ainda abertas.
- Saldo orçamentário = orçamento da rubrica − despesas pagas − reservas da rubrica.
- Uma reserva paga é cancelada com referência ao pagamento, mantendo rastreabilidade e evitando contagem dupla.
- Histórico não conferido bloqueia qualquer afirmação de disponibilidade. Conferência é declarada pelo responsável e não equivale à integração bancária.
- Simular não lança nem autoriza despesas; a elegibilidade depende do instrumento vigente e da análise responsável.
- A IA não tem ferramentas de mutação. Sua saída gera rascunhos que o usuário revisa no formulário.
- Arquivos guardados não viram pagamentos automaticamente. Os originais mantêm hash SHA-256, nome e metadados.

## Escala e limites

Cada conta possui um espaço independente. PostgreSQL/RLS e Storage permitem várias contas sem replicar o aplicativo. Nesta versão, o histórico da conta é um documento JSON com concorrência otimista, limitado a 10 MiB, e um snapshot de auditoria é preservado a cada atualização. Para equipes trabalhando simultaneamente e históricos grandes, normalizar projetos, lançamentos e mensagens em tabelas e implantar retenção de snapshots antes de ampliar a operação. Compartilhamento de projetos entre contas e permissões de equipe ainda não foram implementados.

Para o piloto privado, além das quotas por minuto/dia, a geração exige uma reserva atômica no orçamento compartilhado do app. Aviso a partir de US$ 4; bloqueio operacional a US$ 4,75 por mês UTC para deixar margem no teto de US$ 5. A função faz pré-contagem de entrada, reserva pelo preço sem descontos mais uma margem de tokens e limita a saída total a 3.000 tokens, incluindo raciocínio. Documentos grandes são recusados antes de gerar. Sem ferramentas pagas, sem retentativa automática. Sem uso confirmado, a reserva fica contabilizada; confira a fatura antes de reconciliá-la manualmente.

Antes de habilitar, confirme a tarifa do modelo, o endpoint de contagem e o limite de projeto com bloqueio de US$ 5 no provedor (não apenas alerta). Não habilite recarga automática. Um projeto/chave dedicados ajudam a impedir gasto de outro app fora deste controle. Não use documentos reais até validar o isolamento. O app não libera despesas: a base de normas e os instrumentos específicos do projeto ainda devem ser cadastrados e validados, e nenhuma recomendação substitui essa comprovação.

## Backup e validação

O botão de backup inclui metadados e originais em JSON. Restauração apenas em espaço vazio, conferindo hashes; dados existentes não são sobrescritos. O backup contém informações privadas e deve ser guardado pelo responsável. O painel original não possuía transações financeiras para migrar; seus orçamentos são importados explicitamente, sem presumir que o recurso foi recebido.

Execute `npm test`. Sirva a raiz por HTTP para testar módulos no navegador. SDK Supabase 2.117.2 fixado no lockfile e incluído localmente em `assets/vendor` com licença.

Documentação consultada: https://supabase.com/docs/guides/functions/auth-headers ; https://supabase.com/docs/guides/storage/buckets/fundamentals ; https://developers.openai.com/api/docs/guides/structured-outputs ; https://developers.openai.com/api/docs/guides/file-inputs .
