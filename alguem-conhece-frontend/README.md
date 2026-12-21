# Alguém Conhece

Primeiro marco da plataforma: uma experiência de comunidade responsiva para pedir recomendações de produtos e serviços em Angola, inspirada no feed de comunidades do Reddit e na linguagem visual simples da Angopen.

## Funcionalidades deste marco

- Feed de publicações persistidas no Supabase, em ordem cronológica, com pesquisa e filtro para publicações com menos de 5 respostas.
- Publicações visíveis a todos; publicar, comentar e ver comentários requer sessão iniciada.
- Publicação de perguntas com localização opcional e até 3 imagens JPG, PNG ou WEBP (1 MB no total); as imagens são enviadas ao Supabase Storage por URLs assinadas.
- Comentários persistidos no Supabase, com limite de 5 por publicação; respostas novas ficam pendentes até à aprovação de um administrador.
- Modo de demonstração de moderação e progresso de recompensa: 500 Kz por cada 10 respostas aprovadas; o pagamento é externo e o administrador regista a imagem do comprovativo.
- Comprovativos aceites como imagem JPG, PNG ou WEBP, até 1,5 MB.
- Espaços de publicidade nas duas laterais em ecrãs largos; navegação adaptada a telemóveis.
- Preferências de publicações guardadas e comprovativos de pagamento ficam no `localStorage`; publicações e comentários são obtidos e guardados na API.
- Páginas de login e cadastro ligadas à API de autenticação; o token de sessão fica no `sessionStorage`.

## Executar

Na pasta `alguem-conhece-frontend`:

```bash
npm install
npm start
```

O proxy de desenvolvimento encaminha `/api` para `http://localhost:8080`; inicia também o backend para usar a autenticação, publicações, comentários e URLs de upload assinadas. É necessário iniciar sessão para publicar, comentar, ver comentários e anexar imagens. Abre `http://localhost:4200/`. Para validar:

```bash
npm run build
npm test -- --watch=false
```

Para iniciar a API localmente sem Docker e usando a base de dados Supabase definida no `.env`, abre outro terminal na raiz do repositório:

```bash
set -a
source ./.env
set +a
export SPRING_DATASOURCE_URL="$SUPABASE_DB_URL"
export SPRING_DATASOURCE_USERNAME="$SUPABASE_DB_USER"
export SPRING_DATASOURCE_PASSWORD="$SUPABASE_DB_PASSWORD"
export SPRING_JPA_HIBERNATE_DDL_AUTO=update
cd alguem-conhece-backend
./mvnw spring-boot:run
```

A API liga-se à base de dados PostgreSQL do Supabase e fica disponível em `http://localhost:8080`; o proxy do frontend encaminha os pedidos para lá. Com `SPRING_JPA_HIBERNATE_DDL_AUTO=update`, o Hibernate cria/atualiza as tabelas `publicacoes`, `publicacao_imagens` e `comentarios_publicacao` no arranque. O utilizador da base de dados precisa de permissões para criar e alterar tabelas. O JWT usa também as variáveis `JWT_SECRET` e `JWT_EXPIRATION_MS` carregadas do `.env`.

Para uploads, configura no `.env` `STORAGE_SUPABASE_URL` com o URL do projeto, `STORAGE_SUPABASE_KEY_SECRET` e `STORAGE_SUPABASE_KEY_PUBLISH`. O bucket `post-images` é usado por omissão; podes escolher outro através de `STORAGE_SUPABASE_BUCKET`. O bucket deve ser público para que as imagens das publicações possam ser vistas pela comunidade, aceitar JPG, PNG e WEBP e limitar cada ficheiro a 1 MB. A aplicação limita a 1 MB o total das imagens de cada publicação. A chave `STORAGE_SUPABASE_KEY_SECRET` é usada exclusivamente pelo backend; nunca a coloques no frontend.

O endpoint público `GET /api/posts` lista publicações sem revelar comentários. Os endpoints de criação e comentários exigem uma sessão JWT. Os comentários ficam pendentes até aprovação por uma conta com papel `ADMIN`; utilizadores autenticados veem as respostas aprovadas e as suas próprias respostas pendentes. A contagem total, incluindo pendentes, é usada para impor o limite de cinco.

As tabelas são criadas automaticamente pelo Hibernate neste modo de execução local. Para ambientes partilhados/produção, usa migrações versionadas e configura `SPRING_JPA_HIBERNATE_DDL_AUTO=validate` depois de criar o schema.

Novas contas recebem o papel `USER`. Para atribuir moderação, altera no SQL Editor do Supabase o papel de uma conta de confiança, por exemplo: `UPDATE users SET role = 'ADMIN' WHERE numero_telefone = '912345678';`. Depois, termina e inicia sessão novamente para o frontend receber o papel atualizado.
