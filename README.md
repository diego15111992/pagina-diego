# Diego Dias · Studio

Aplicação independente para serviços de desenvolvimento e dados. O Express serve a API e o build do React no mesmo endereço. Nada precisa ser instalado ou executado no projeto de agendamentos.

## Primeiro acesso

Use Node.js 24 e abra o terminal dentro desta pasta. Em Windows com restrição de scripts, use npm.cmd em vez de npm.

```sh
npm ci
npm run configurar
npm run dev
```

O configurador pede seu e-mail e grava uma senha aleatória em ADMIN_SENHA no arquivo local .env. Guarde essa senha. Antes de iniciar, escolha o banco e preencha os campos dos serviços externos. Se o arquivo já foi personalizado, edite-o diretamente. O servidor cria o administrador no primeiro início com as duas variáveis preenchidas. Depois de testar o login, remova ADMIN_SENHA do ambiente e reinicie. Alterar essa variável não redefine senhas de usuários existentes.

Acesse http://127.0.0.1:4180 e clique em Entrar. No celular, abra o menu para Ajuda e Sair. Use uma janela privada para conferir o cadastro de cliente. O servidor local aceita conexões apenas do próprio computador.

## Configuração dos serviços

- **Banco local**. Sem STUDIO_DATABASE_URL em desenvolvimento, o PostgreSQL incorporado via PGlite salva em .dados. Use uma instância por pasta. Antes de mover a pasta, desligue o servidor e preserve .dados e .env em local privado se quiser levar a base e a configuração locais.
- **Neon**. Crie um banco exclusivo para o Studio. Cole em STUDIO_DATABASE_URL a conexão PostgreSQL com TLS fornecida pelo Neon. Em produção, execute primeiro [o SQL das cinco tabelas](database/neon.sql) no editor do Neon. A troca de conexão não transfere dados do banco local. Garanta uma cópia de segurança antes de mudanças.
- **Imagens**. Novos arquivos JPEG, PNG e WebP usam um bucket privado do Neon Object Storage. Preencha as cinco variáveis NEON_STORAGE_ conforme o [guia](docs/PUBLICACAO.md). A retomada reenvia a imagem inteira. O original da capa continua local.
- **Vídeos no Cloudinary**. Defina CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY e CLOUDINARY_API_SECRET no servidor. O navegador envia diretamente para a pasta studio do Cloudinary com assinatura emitida pela API e aceita MP4 e WebM de até 50 MB. Cada publicação do portfólio leva uma mídia. O envio ocorre ao escolher o arquivo. Se cair a conexão, mantenha a janela e use Retomar. Ocultar, cancelar ou substituir não elimina o arquivo remoto. Publique apenas material autorizado. Vídeos no Cloudinary têm URL pública.
- **Publicação**. Execute npm run build e npm start com NODE_ENV=production, STUDIO_DATABASE_URL, HTTPS e a porta do serviço. O cookie em produção exige HTTPS. Na Vercel, use o [guia de publicação](docs/PUBLICACAO.md) e o adaptador api/studio.js. Não exponha .env, .dados ou a pasta do projeto como diretório público.
- **Isolamento**. A distribuição ZIP não inclui credenciais, banco, node_modules nem build. Extraia, entre em studio e execute o procedimento inicial. Use credenciais próprias. Não copie o ambiente da NAFRA.

## Uso

Consulte [Administração](docs/Manual-Administrador.pdf) e [Cliente](docs/Manual-Cliente.pdf). A Ajuda na aplicação usa busca local por palavras nos mesmos guias. Para regenerar os PDFs, execute `node docs/gerar.js` com Chrome instalado.

1. Em Identidade defina as formas realmente aceitas e o percentual padrão. Revise o texto e a cor. A foto inicial é um enquadramento da arte fornecida. Para trocar, envie um retrato.
2. Em Serviços edite os três exemplos da arte. Valor vazio significa preço sob consulta. Cadastre cases em Portfólio e marque a publicação. O cadastro interno de clientes deve ser feito com o titular presente para ele definir a senha.
3. Em Solicitações registre a resposta e abra o canal indicado. Confirme o envio no WhatsApp ou e-mail. Para celular brasileiro use DDD e número. Para outro país inclua o código internacional. O aplicativo não envia mensagens sozinho.
4. Após aprovação comercial, crie o projeto pelo pedido. A entrada vence no início e o saldo na data de entrega contratada. Ajuste o percentual antes de criar. Com 50% o centavo ímpar vai para a entrada. Alterar a previsão de entrega não altera os vencimentos.
5. Registre recebimentos e pagamentos conferidos em Financeiro. Baixas e estornos são registros internos, sem transferência bancária ou checkout. Use o filtro Pessoal ou Negócio para separar totais. A busca textual afeta a lista. Os totais incluem todo o período da categoria selecionada.
6. O cliente deve atualizar a página para visualizar alterações feitas em outra sessão. A sessão dura até 12 horas. Não há recuperação automática de senha nesta edição.

Consulte a aba Auditoria para conferir o responsável e o registro das últimas alterações de negócio. Depois de uma queda, reenvie o formulário na mesma janela. Após recarregar confira a lista antes de criar uma nova operação.

## Verificação

Veja a [matriz de validação e os critérios de aprovação](docs/AUDITORIA.md).

Com Google Chrome instalado execute `npm test`. A suíte recompila a interface, abre sessões separadas no Chrome, testa a API com bases em memória e simula o Neon Object Storage e o Cloudinary. Capturas locais ficam em test-results. Nenhuma conta de teste é gravada no banco configurado. Antes de publicar confira em homologação o login por HTTPS, um envio real de cada formato usado e o fluxo de orçamento até o estorno em um banco Neon separado.
