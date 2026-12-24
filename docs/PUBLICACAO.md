# Publicação do Studio

O repositório independente usa a raiz da pasta studio. Não configure o projeto de agendamento como raiz da Vercel. O arquivo vercel.json indica o build do React, a pasta frontend/dist e o encaminhamento para api/studio.js.

## Neon

1. Crie uma base exclusiva para o Studio. No SQL Editor selecione o banco e a branch corretos.
2. Execute [database/neon.sql](../database/neon.sql) integralmente. O script usa CREATE IF NOT EXISTS e não apaga registros. As cinco tabelas são studio_usuarios, studio_sessoes, studio_itens, studio_operacoes e studio_auditoria. A aplicação cria a marca e o catálogo inicial em conjunto na primeira inicialização.
3. Em produção o servidor espera que o SQL já tenha sido executado. Use uma conexão PostgreSQL com TLS. Uma string de conexão com pool é adequada para funções. Mantenha bancos diferentes para Preview, Development e Production.

## Imagens no Neon Object Storage

Use um projeto Vercel próprio para o Studio, mesmo que a conta já hospede outro site. Defina as variáveis no projeto do Studio. Evite compartilhar credenciais entre projetos ou ambientes.

1. No projeto Neon do Studio escolha a branch correta. Em Object Storage crie um bucket **privado** dedicado. Não use um bucket público para rascunhos.
2. Em Connect → Storage → Parameters only, obtenha os parâmetros S3 da branch. A credencial deve permitir storage:read e storage:write. A conexão SQL é separada. Use a região e o endpoint exatos indicados pelo Neon.
3. Configure as cinco variáveis abaixo no servidor. Para uso local preencha .env. Confira CORS no bucket para permitir PUT com Content-Type a partir da origem do site. Inclua a origem de desenvolvimento e a de Preview só nos ambientes correspondentes.
4. Faça o deploy, entre como administrador e teste a prévia, a publicação e a ocultação em uma segunda janela sem sessão. Se o envio falhar, Retomar solicita uma nova assinatura e reenvia a imagem inteira para a mesma chave.
5. O navegador envia o arquivo direto para o Neon. Uma URL de gravação dura dez minutos. A API verifica a publicação antes de emitir cada URL de leitura de cinco minutos. Uma URL de leitura já emitida continua funcionando até expirar. Ocultar não apaga o arquivo.
6. O PostgreSQL guarda uma referência estável em dados, sem exigir migração SQL. Imagens antigas do Cloudinary e a capa local continuam válidas. Para migrar uma imagem antiga, envie novamente no painel e salve. Vídeos permanecem no Cloudinary.

Consulte [regiões disponíveis](https://neon.com/docs/storage/overview), [credenciais](https://neon.com/docs/storage/authentication) e [acesso ao bucket](https://neon.com/docs/storage/buckets).

## Variáveis da Vercel

Também são aceitos URL_DO_BANCO_DE_DADOS e os quatro nomes AWS_ indicados abaixo. Os nomes STUDIO_DATABASE_URL e NEON_STORAGE_ têm prioridade quando preenchidos. Informe NEON_STORAGE_BUCKET separadamente. APP_ENV e CHAVE_SECRETA não são usados pelo Studio.

Em Settings → Environment Variables cadastre os valores no ambiente respectivo. As variáveis são de servidor. Não use prefixo VITE_ nem grave valores no Git. Proteja as credenciais como sensíveis. O arquivo .env.example contém apenas os nomes.

| Variável | Valor esperado |
| --- | --- |
| STUDIO_DATABASE_URL | String PostgreSQL do Neon com sslmode=require ou verify-full |
| ADMIN_EMAIL | E-mail escolhido para o administrador inicial |
| ADMIN_SENHA | Senha exclusiva de 10 a 128 caracteres apenas na inicialização |
| NEON_STORAGE_ENDPOINT | AWS_ENDPOINT_URL_S3 sem o nome do bucket |
| NEON_STORAGE_REGION | AWS_REGION |
| NEON_STORAGE_BUCKET | Nome do bucket privado |
| NEON_STORAGE_ACCESS_KEY_ID | AWS_ACCESS_KEY_ID |
| NEON_STORAGE_SECRET_ACCESS_KEY | AWS_SECRET_ACCESS_KEY |
| CLOUDINARY_CLOUD_NAME | Nome da nuvem do Studio |
| CLOUDINARY_API_KEY | Chave da API de upload |
| CLOUDINARY_API_SECRET | Segredo para assinatura, exclusivo do servidor |

A Vercel gerencia PORT e NODE_ENV. Não copie NODE_ENV=development da configuração local. A função exige produção. O segredo do Cloudinary permanece no servidor. A API key pública e a assinatura temporária acompanham o envio pelo navegador.

Faça o primeiro deploy em Preview com credenciais próprias desse ambiente. Abra o site, entre no painel e confirme o perfil. Guarde a senha fora do projeto. Remova ADMIN_SENHA e faça novo deploy. A conta persiste no banco. Alterar a variável não redefine a senha de uma conta existente.

## Verificação e reversão

Siga os [critérios de homologação](AUDITORIA.md). Para reverter uma versão, restaure o deploy anterior e mantenha os dados. Não execute comandos de exclusão de tabelas. Se necessário, restaure o backup em uma branch separada, valide a consistência e só depois ajuste a conexão.

O envio direto de vídeos por partes evita passar o vídeo pela função HTTP. Consulte os [limites da Vercel](https://vercel.com/docs/functions/limitations) e a [documentação de upload por partes do Cloudinary](https://cloudinary.com/documentation/upload_images#chunked_asset_upload).
