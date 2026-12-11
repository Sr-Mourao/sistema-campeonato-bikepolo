# Deploy do campeonato pelo GitHub Actions

Este workflow fica na branch `feature/2-pior-campeonato-curitiba`, não na `main`.
PRs para essa branch rodam testes e build, sem tocar na VM. Um push nessa branch
(incluindo o merge de um PR) gera o pacote e habilita o job de publicação.
Para aceitar apenas merges, proteja a branch e exija PR antes de atualizar.

## Antes do primeiro deploy

1. No repositório, crie **Settings → Environments → pior-deploy**, restrito
   à branch `feature/2-pior-campeonato-curitiba`. Configure **Required reviewers**
   antes do merge se a publicação precisar de aprovação manual. Sem esse controle,
   um push válido pode publicar automaticamente se as credenciais estiverem prontas.
2. No ambiente, adicione as variáveis `DEPLOY_HOST` (host ou IPv4 da VM) e
   `DEPLOY_USER` (usuário SSH). O workflow usa a porta SSH padrão.
3. Adicione os segredos `DEPLOY_SSH_KEY` (chave privada dedicada de deploy, para
   uso não interativo) e `DEPLOY_KNOWN_HOSTS` (linha ou linhas SSH verificadas da VM
   para o mesmo host). Autorize só a chave pública na VM. Não faça commit do PEM,
   não aceite uma chave de host desconhecida e não dê sudo ao usuário de deploy.
4. O runner precisa alcançar a VM por SSH. Confira o acesso de rede antes do
   campeonato, sem abrir SSH indiscriminadamente. Na VM, o usuário de deploy
   precisa ler o SQLite e poder gravar em `/var/www/pior-dev/current` e
   `/var/www/pior-dev/backups`. São necessários Bash, Python 3 com SQLite, PHP CLI,
   curl, rsync, tar e flock.
5. No primeiro merge, revise o build e aprove o deploy em **Actions** fora do
   horário de jogo. Confira o endereço público depois.

O fluxo transfere somente o conteúdo do build; preserva `api/env.php`,
`api/data/`, uploads e os `.htaccess` já instalados na VM. Antes de copiar, faz
backup do código e um snapshot SQLite consistente fora da raiz pública.
A publicação não apaga arquivos antigos. Se a verificação no próprio servidor
falhar, recupera os arquivos anteriores sem restaurar o banco ativo; arquivos
novos que não substituíram outros podem ficar na VM. Backups ficam em
`/var/www/pior-dev/backups/deploy-*`; revise a retenção conforme o espaço em disco.

Se a origem estiver saudável mas o teste público falhar, o job sinaliza falha
para investigação (por exemplo, cache), sem reverter uma origem saudável.
