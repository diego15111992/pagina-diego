# Publicação do Studio

O repositório independente usa a raiz da pasta studio. Não configure o projeto de agendamento como raiz da Vercel. O arquivo vercel.json indica o build do React, a pasta frontend/dist e o encaminhamento para api/studio.js.

## Neon

1. Crie uma base exclusiva para o Studio. No SQL Editor selecione o banco e a branch corretos.
2. Execute [database/neon.sql](../database/neon.sql) integralmente. O script usa CREATE IF NOT EXISTS e não apaga registros. As cinco tabelas são studio_usuarios, studio_sessoes, studio_itens, studio_operacoes e studio_auditoria. A aplicação cria a marca e o catálogo inicial em conjunto na primeira inicialização.
3. Em produção o servidor espera que o SQL já tenha sido executado. Use uma conexão PostgreSQL com TLS. Uma string de conexão com pool é adequada para funções. Mantenha bancos diferentes para Preview, Development e Production.

## Variáveis da Vercel

Em Settings → Environment Variables cadastre os valores no ambiente respectivo. As variáveis são de servidor. Não use prefixo VITE_ nem grave valores no Git. Proteja as credenciais como sensíveis. O arquivo .env.example contém apenas os nomes.

| Variável | Valor esperado |
| --- | --- |
| STUDIO_DATABASE_URL | String PostgreSQL do Neon com sslmode=require ou verify-full |
| ADMIN_EMAIL | E-mail escolhido para o administrador inicial |
| ADMIN_SENHA | Senha exclusiva de 10 a 128 caracteres apenas na inicialização |
| CLOUDINARY_CLOUD_NAME | Nome da nuvem do Studio |
| CLOUDINARY_API_KEY | Chave da API de upload |
| CLOUDINARY_API_SECRET | Segredo para assinatura, exclusivo do servidor |

A Vercel gerencia PORT e NODE_ENV. Não copie NODE_ENV=development da configuração local. A função exige produção. O segredo do Cloudinary permanece no servidor. A API key pública e a assinatura temporária acompanham o envio pelo navegador.

Faça o primeiro deploy em Preview com credenciais próprias desse ambiente. Abra o site, entre no painel e confirme o perfil. Guarde a senha fora do projeto. Remova ADMIN_SENHA e faça novo deploy. A conta persiste no banco. Alterar a variável não redefine a senha de uma conta existente.

## Verificação e reversão

Siga os [critérios de homologação](AUDITORIA.md). Para reverter uma versão, restaure o deploy anterior e mantenha os dados. Não execute comandos de exclusão de tabelas. Se necessário, restaure o backup em uma branch separada, valide a consistência e só depois ajuste a conexão.

O envio direto por partes evita passar o vídeo pela função HTTP. Consulte os [limites da Vercel](https://vercel.com/docs/functions/limitations) e a [documentação de upload por partes do Cloudinary](https://cloudinary.com/documentation/upload_images#chunked_asset_upload).
