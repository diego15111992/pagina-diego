# Auditoria de validação · Studio 003

**24/12/2026 · Aprovação local. A publicação continua pendente de homologação externa.**

O comando `npm test` recompilou a aplicação e executou 10 testes e subtestes, sem falhas, cancelamentos ou itens ignorados. A suíte usa Chrome com Playwright, bancos PGlite descartáveis e respostas simuladas para serviços externos. O erro 503 registrado durante o ensaio é intencional e verifica a ausência da configuração do Cloudinary. O aviso de build sobre a diretiva use client vem de lucide-react. O build e a navegação no Chrome foram concluídos.

## Matriz de aceitação executada

| Caso | Condição e critério de aprovação | Evidência |
| --- | --- | --- |
| QA01 | Abrir vitrine em 390 e 1440 px, navegar como cliente e administrador e conferir largura em 320, 768 e 1024 px | tests/studio.js |
| QA02 | Desconectar com o pedido preenchido. Preservar campos e permitir envio após reconexão | tests/studio.js |
| QA03 | Interromper a resposta após o servidor confirmar o pedido. Repetir na mesma janela. Encontrar exatamente um pedido e um evento | tests/studio.js |
| QA04 | Interromper a atualização da tela após salvar despesa. Repetir e conferir apenas uma conta | tests/studio.js |
| QA05 | Aprovar orçamento de R$ 100,01. Entrada e entrega somam o total sem perder um centavo | tests/studio.js |
| QA06 | Enviar duas baixas com a mesma versão. Uma aceita, outra em conflito. Recusar excesso e aceitar estorno válido | tests/studio.js |
| QA07 | Tentar ver dados de outro cliente e contas pessoais. Bloquear escrita administrativa, ocultar rascunho e auditoria | tests/studio.js |
| QA08 | Trocar usuário, buscar ajuda, criar cliente, editar serviço, publicar e sair | tests/studio.js |
| QA09 | Repetir instalação SQL antes e depois de gravar. Manter dados e índices | tests/resiliencia.js |
| QA10 | Interromper entre gravação e evento. Reverter dados, chave e auditoria juntos | tests/resiliencia.js |
| QA11 | Rejeitar data impossível, valor negativo, zero, fração de centavo, limite excedido, corpo excessivo e credenciais incorretas | tests/resiliencia.js |
| QA12 | Enviar quatro contas com uma chave. Retornar o mesmo identificador. Alterar o conteúdo com a mesma chave e receber 409 | tests/resiliencia.js |
| QA13 | Repetir baixa após perda de resposta. Manter histórico único. Impedir estorno sem pagamento | tests/resiliencia.js |
| QA14 | Enviar e-mails simultâneos com caixa diferente. Permitir um cadastro. Invalidar sessão no logout | tests/resiliencia.js |
| QA15 | Simular vídeo de 7 MiB. Interromper após 6 MiB e repetir somente a última parte. Simular 400, 429, 503 e URL divergente | tests/resiliencia.js |
| QA16 | Assinar e publicar imagem no Neon e vídeo no Cloudinary com resposta simulada. Verificar prévia privada, publicação e ocultação. O segredo não sai do servidor | tests/midia.js e tests/resiliencia.js |
| QA17 | Impedir produção sem conexão ou sem TLS. Retornar 503 sem detalhes de configuração. Repetir inicialização | tests/publicacao.js |
| QA18 | Simular queda durante COMMIT e conferir tentativa de rollback, liberação da conexão e próxima operação | tests/publicacao.js |

Os casos acima compartilham testes automatizados. A contagem de casos não representa percentual de cobertura de linhas. A auditoria de dependências por npm audit não reportou vulnerabilidades conhecidas na consulta desta edição.

## Correções e limites

- Operações de negócio do painel usam uma chave por formulário. O banco registra a resposta na mesma transação da alteração e do evento. A reabertura de um formulário cria outra chave. Após fechar ou recarregar, confira a lista antes de reenviar. Uma nova solicitação deliberada com outra chave é independente.
- Cadastro usa e-mail único. Se a confirmação de cadastro se perder, tente entrar com o e-mail cadastrado. Não há fila de gravações em segundo plano. Se a sessão expirar, autentique novamente e confira o resultado.
- A aba Auditoria exibe os 100 eventos de negócio mais recentes. Registra operador, ação, identificador e data. Abertura de sessão, cadastro de usuários, falhas e leituras ficam fora dessa trilha. Não é um livro imutável.
- O progresso do arquivo existe durante a janela aberta. Após fechar, recomece. O limite de 50 MB é aplicado pelo navegador. Verifique as restrições de upload da conta Cloudinary antes de liberar o uso.
- Os limites de tentativas são por instância. A API de consulta ainda carrega a lista inteira do perfil. Teste volume e latência representativos da operação antes de ampliar o uso.
- Os testes são automáticos. Não houve ensaio com participantes humanos ou tráfego real de terceiros.

## Critérios pendentes antes da publicação

1. Em um banco Neon exclusivo de homologação, executar database/neon.sql duas vezes, iniciar o ambiente e confirmar que o catálogo aparece uma vez. Validar reconexão após suspensão do banco e gravação simultânea a partir de duas instâncias.
2. Em Vercel Preview, confirmar HTTPS, login, logout, cookie seguro, isolamento entre perfis e ausência de segredos nos ativos. Repetir o ciclo completo de pedido, projeto, baixa e estorno.
3. Usar fotos autorizadas em um bucket privado do Neon e vídeo acima de 6 MiB no Cloudinary. Desligar e restaurar a rede durante a segunda parte. Conferir a retomada, o arquivo final, a exibição no celular e a ocultação do item.
4. Com autorização do destinatário de teste, confirmar o canal externo de contato. O sistema abre o aplicativo e o operador decide enviar.
5. Conferir restauração de backup em banco separado, política de retenção dos dados, escala e limites de acesso. Registrar a evidência, data e responsável antes de liberar produção.
