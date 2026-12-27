# Histórico do Studio

## 27/12/2026 · Painel financeiro

- A administração analisa contas e parcelas por vencimento, incluindo os dois limites do intervalo. A evolução mensal reúne valores previstos e liquidados por mês de vencimento. O saldo em aberto desconta baixas e considera estornos. O atraso exclui vencimentos de hoje.
- Filtros combináveis, pesquisa, limpeza, resumo por categoria e histórico expansível. PDF e Excel incluem análises e contas. CSV leva os lançamentos filtrados. Exportação local no navegador, sem alteração do banco ou do acesso de clientes.
- A lista mostra 25 registros por página. Os indicadores e arquivos continuam usando toda a seleção. O ensaio com 2.000 lançamentos fictícios e 500 clientes motivou a paginação, o índice de clientes, o ajuste de valores grandes e o contraste da aba ativa.
- Testes em Chrome com larguras de 320, 360, 390, 768, 1024 e 1440 pixels, navegação por teclado, intervalos inválidos, filtros vazios, baixa parcial, estorno, isolamento de clientes e downloads nos três formatos. O CSV de volume contém 2.000 registros. O teste de armazenamento ausente passou a enviar formato e tamanho válidos para alcançar a validação de configuração.

## 27/12/2026 · Imagens do portfólio

- O envio administrativo lista apenas configurações ausentes ou vazias. O teste de mídia cobre alternativas AWS com campos Neon em branco e sigilo dos valores.

- A mensagem de endpoint inválido identifica a variável utilizada. A publicação simulada passou com AWS_ENDPOINT_URL_S3, AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY e NEON_STORAGE_BUCKET.
- A assinatura de envio e leitura no Neon remove espaços e quebras de linha nas extremidades e aspas externas das configurações. Erros de formato identificam endpoint ou bucket sem mostrar valores.
- Passaram o teste de publicação simulada em `node tests/midia.js` e as verificações locais com endpoint e bucket inválidos separadamente. Produção pendente de validação.

## 24/12/2026 · Diagnóstico do erro 503

- QA17. Identificar falhas de inicialização com códigos S01 a S11 e S99. Registrar apenas a causa padronizada no servidor. Três testes de publicação passaram, incluindo sigilo e recomeço após falha.

## 24/12/2026 · Compatibilidade da implantação

- Aceitar URL_DO_BANCO_DE_DADOS e parâmetros S3 do Neon com prefixo AWS_. Preservar a prioridade das variáveis do Studio e a exigência de TLS. Testes de publicação e mídia.

## 24/12/2026 · Edição 003

- QA15 e QA16. Imagens novas usam Neon Object Storage privado com envio direto e leitura temporária para conteúdo publicado ou prévia administrativa. Vídeos mantêm o Cloudinary e os links antigos foram preservados. Sem alterações no esquema SQL.
- Assinaturas do SDK, acesso de rascunho, publicação e ocultação foram verificados localmente com armazenamento simulado. Faltam validação de região, credenciais, CORS e envio real.

## 24/12/2026 · Edição 002

- QA01 a QA08. Retomada do formulário após queda, proteção de reenvio na mesma janela, trilha administrativa de alterações e recuperação após perda da confirmação.
- QA09 a QA14. SQL repetível, transação única para dados e auditoria, isolamento por operador, controle de concorrência, validação de estorno e de prazo do projeto.
- QA15 a QA18. Upload assinado direto ao Cloudinary em partes de 6 MiB, tratamento de respostas inválidas, adaptação à Vercel e validação de conexão com TLS. Removido o antigo envio binário pela função.
- A regressão de escopo da função de inserção detectada na suíte foi corrigida. Dez testes e subtestes locais aprovados. Consulte [auditoria](docs/AUDITORIA.md) e [publicação](docs/PUBLICACAO.md) para evidências e pendências externas.

## 24/12/2026 · Edição 001

- Aplicação independente com React, Node, Express, PostgreSQL e mídia no Cloudinary. Escolha de banco local explícita por ambiente e conexão exclusiva STUDIO_DATABASE_URL. Catálogo baseado na imagem recebida. Preços, portfólio e formas de recebimento aguardam configuração.
- Cliente e administração com escopos separados. Orçamentos e cotações, resposta pelo contato cadastrado, andamento, identidade, publicação de mídia e manuais por perfil.
- Projeto e parcelas criados pela mesma instrução SQL. Valores em centavos, entrada configurável inicialmente em 50%, saldo na entrega. Baixas parciais e estornos controlam a versão do registro. Contas pessoais não integram a resposta ao cliente.
- Ensaios automatizados com Chrome, cliente em 390 px e gestão em 1440 px, conferência de largura também em 320, 768 e 1024 px. Cadastro administrativo e público, contato, aprovação, centavo ímpar, baixa concorrente, estorno, filtros de acesso, rascunho e publicação de serviço, ajuda, encerramento de sessão e envio simulado de imagem e vídeo. Corrigidos o início assíncrono do servidor de teste e o bloqueio indevido de upload pelo validador de JSON.
- Pendências externas para homologação incluem Neon, Cloudinary real, envio manual pelo aplicativo de contato e avaliação com participantes humanos.
