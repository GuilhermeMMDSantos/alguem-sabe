# Alguém Conhece

Primeiro marco da plataforma: uma experiência de comunidade responsiva para pedir recomendações de produtos e serviços em Angola, inspirada no feed de comunidades do Reddit e na linguagem visual simples da Angopen.

## Funcionalidades deste marco

- Feed de perguntas em ordem cronológica, com pesquisa e filtro para publicações com menos de 5 respostas.
- Publicação de perguntas, votos, guardados e respostas aninhadas.
- Limite de 5 respostas por publicação; respostas novas ficam pendentes até à aprovação.
- Modo de demonstração de moderação e progresso de recompensa: 500 Kz por cada 10 respostas aprovadas; o pagamento é externo e o administrador regista a imagem do comprovativo.
- Comprovativos aceites como imagem JPG, PNG ou WEBP, até 1,5 MB.
- Espaços de publicidade nas duas laterais em ecrãs largos; navegação adaptada a telemóveis.
- Estado guardado no `localStorage` do navegador.
- Páginas de login e cadastro ligadas à API de autenticação; o token de sessão fica no `sessionStorage`.

## Executar

Na pasta `alguem-conhece-frontend`:

```bash
npm install
npm start
```

O proxy de desenvolvimento encaminha `/api` para `http://localhost:8080`; inicia também o backend para usar o login e o cadastro. Abre `http://localhost:4200/`. Para validar:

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

A API liga-se ao Supabase e fica disponível em `http://localhost:8080`; o proxy do frontend encaminha os pedidos para lá. O JWT usa também as variáveis `JWT_SECRET` e `JWT_EXPIRATION_MS` carregadas do `.env`.

## Limites desta etapa

Este marco continua a usar conteúdo de demonstração no feed e guarda as publicações apenas no navegador. O login e o cadastro usam a API de autenticação disponível; a autorização do feed, moderação, pagamentos e persistência de publicações no servidor ficam para etapas seguintes.
