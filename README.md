# Alguém Conhece

Plataforma comunidade para perguntar **quem conhece determinado produto ou serviço** em Angola.


## Funcionalidades

- **Feed** de perguntas por ordem cronológica, com pesquisa e filtro de perguntas com menos de 5 respostas.
- **Publicar perguntas** com uma descrição, localização opcional e até 3 imagens (JPG, PNG ou WEBP, 1 MB no total). Várias imagens aparecem em carrossel.
- **Respostas** limitadas a **5 por publicação**; qualquer utilizador com sessão pode responder, **uma só vez em cada publicação**.
- **Contas** com número de telefone angolano (9 algarismos, começa por 9) e palavra-passe; sessão por JWT.
- **Pedir número**: a partir de uma publicação ou resposta, um utilizador pode pedir o número de telefone de outro. O número só é revelado a quem pediu depois de o outro aceitar. Os pedidos ficam no perfil, com ligação à publicação que os originou.
- **Aprovação**: publicações e respostas são aprovadas pelo admin.
- **Acompanhar**: quem acompanha uma pergunta é avisado de novas respostas. Quem responde passa a acompanhar automaticamente e o autor recebe sempre os avisos das suas perguntas.
- **Notificações** (sino na barra superior): contador de não lidas, marcar uma ou todas como lidas e abrir a pergunta a partir do aviso.
- **Moderação (admin)**: remover publicações e respostas e ver denúncias.
- **Recompensa**: quem contribui com respostas em **10 publicações** recebe **500 Kz**. O pagamento é feito fora da plataforma e o administrador regista o comprovativo. Sempre que um utilizador atinge um múltiplo de 10 publicações respondidas (10, 20, 30...), **todos os administradores recebem uma notificação** com o número de telefone dele. Responder várias vezes na mesma publicação conta uma só vez.
- **Publicidade**: um espaço na barra lateral direita. O admin adiciona ou remove a imagem em `/admin`.
- **Perfil** (`/perfil`): os meus posts, posts em que comentei, os meus comentários os comprovativos recebidos e os pedidos de contacto.
- Não é possível responder à própria publicação.
- **Responsivo**: desenhado para desktop, tablet e telemóvel (até 320 px). Em ecrãs até 680 px, Entrar, Perfil e Sair ficam no menu hambúrguer (a página de perfil mantém os botões no topo).

## Tecnologias

| Parte | Stack |
|---|---|
| Frontend | Angular 22 (standalone components, signals, SSR), TypeScript, CSS; testes com Vitest |
| Backend | Java 21, Spring Boot 4, Spring Security (JWT), Spring Data JPA, Lombok |
| Base de dados | PostgreSQL (Supabase) |
| Imagens | Supabase Storage, com URLs de upload assinadas |

## Estrutura

```
alguem-conhece/
├── alguem-conhece-backend/    API REST (Spring Boot)
│   └── src/main/java/.../
│       ├── auth/              contas, login e papéis (USER, ADMIN)
│       ├── jwt/               geração e validação de tokens
│       ├── publicacao/        publicações, respostas, denúncias e seguimentos
│       ├── notificacao/       notificações aos utilizadores e aos admins
│       ├── contacto/          pedidos de número de telefone
│       ├── storage/           URLs assinadas para upload de imagens
│       └── config/            segurança e tratamento de erros
├── alguem-conhece-frontend/   aplicação Angular
├── docker-compose.yml         sobe o backend em container
├── .env.example               exemplo das variáveis de ambiente
└── NOTA.md                    requisitos originais do produto
```

## Pré-requisitos

- Node.js 22.22 ou superior (ou 24.15+) e npm
- JDK 21 (o `mvnw` já vem no repositório)
- Um banco de dados PostgreSQL (por exemplo, um projeto Supabase)
- Opcional: Docker, para correr o backend em container

## Configuração

Copia `.env.example` para `.env` na raiz e preenche os valores. **Nunca** faças commit do `.env`; já está no `.gitignore`.

| Variável | Descrição |
|---|---|
| `SPRING_DATASOURCE_URL` | URL JDBC do PostgreSQL |
| `SPRING_DATASOURCE_USERNAME` / `SPRING_DATASOURCE_PASSWORD` | Credenciais da base de dados |
| `SPRING_JPA_HIBERNATE_DDL_AUTO` | `update` em desenvolvimento (cria as tabelas); `validate` em produção |
| `JWT_SECRET` | Segredo para assinar os tokens (longo e aleatório) |
| `JWT_EXPIRATION_MS` | Duração do token em milissegundos |
| `STORAGE_SUPABASE_URL` | URL do projeto Supabase |
| `STORAGE_SUPABASE_BUCKET` | Bucket das imagens (por omissão `post-images`) |
| `STORAGE_SUPABASE_KEY_SECRET` | Chave secreta do Supabase (só no backend) |
| `STORAGE_SUPABASE_KEY_PUBLISH` | Chave pública (publishable) do Supabase |

O Hibernate cria automaticamente as tabelas, quando `SPRING_JPA_HIBERNATE_DDL_AUTO=update`.

## Executar em desenvolvimento

**1. Backend** (a partir da raiz do repositório):

```bash
set -a; source ./.env; set +a
cd alguem-conhece-backend
./mvnw spring-boot:run
```

A API fica em `http://localhost:8080`.

Alternativa com Docker: `docker compose up --build` (usa as variáveis do `.env`).

**2. Frontend** (noutro terminal):

```bash
cd alguem-conhece-frontend
npm install
npm start
```

A aplicação abre em `http://localhost:4200`. O proxy de desenvolvimento (`proxy.conf.json`) encaminha `/api` para `http://localhost:8080`.

## Testes e build

```bash
# frontend
cd alguem-conhece-frontend
npm test -- --watch=false
npm run build

# backend
cd alguem-conhece-backend
./mvnw test
```

## Criar um administrador

Novas contas têm sempre o papel `USER`. Para dar permissões de moderação, altera o papel no SQL Editor do Supabase:

```sql
UPDATE users SET role = 'ADMIN' WHERE numero_telefone = '912345678';
```

A pessoa tem de terminar a sessão e entrar de novo para o novo papel ser reconhecido.

## API

Todos os pedidos autenticados levam o cabeçalho `Authorization: Bearer <token>`.

| Método e caminho | Acesso | Descrição |
|---|---|---|
| `POST /api/auth/cadastrar` | público | Criar conta |
| `POST /api/auth/login` | público | Iniciar sessão (devolve o token e o papel) |
| `GET /api/ads` | público | Imagens dos espaços publicitários |
| `PUT /api/ads/{direita}` | admin | Definir a imagem de um espaço |
| `DELETE /api/ads/{direita}` | admin | Remover a imagem |
| `POST /api/storage/ad-images/upload-url` | admin | URL assinada para enviar um anúncio |
| `GET /api/receipts/mine` | sessão | Os meus comprovativos |
| `GET /api/receipts/pending` | admin | Pagamentos por comprovar |
| `POST /api/receipts` | admin | Anexar comprovativo |
| `GET /api/posts` | público | Listar publicações |
| `POST /api/posts` | sessão | Criar publicação |
| `GET /api/posts/mine` | sessão | As minhas publicações |
| `GET /api/posts/mine/comments` | sessão | As minhas respostas |
| `GET /api/posts/following` | sessão | Ids das publicações que acompanho (incluindo as minhas) |
| `PUT /api/posts/{id}/follow` | sessão | Acompanhar uma publicação |
| `DELETE /api/posts/{id}/follow` | sessão | Deixar de acompanhar (não permitido nas próprias) |
| `GET /api/posts/{id}/comments` | público | Listar respostas |
| `POST /api/posts/{id}/comments` | sessão | Responder (máximo 5 por publicação) |
| `POST /api/posts/{id}/reports` | sessão | Denunciar uma publicação |
| `GET /api/posts/reports` | admin | Listar denúncias |
| `DELETE /api/posts/{id}` | admin | Remover publicação |
| `DELETE /api/posts/{id}/comments/{commentId}` | admin | Remover resposta |
| `POST /api/contact-requests` | sessão | Pedir o número (`publicacaoId` e, opcionalmente, `comentarioId`) |
| `GET /api/contact-requests` | sessão | Pedidos feitos e recebidos |
| `PUT /api/contact-requests/{id}/accept` | destinatário | Aceitar e partilhar o número |
| `PUT /api/contact-requests/{id}/reject` | destinatário | Recusar |
| `GET /api/notifications` | sessão | Últimas 50 notificações |
| `PUT /api/notifications/{id}/read` | sessão | Marcar uma como lida |
| `PUT /api/notifications/read-all` | sessão | Marcar todas como lidas |
| `POST /api/storage/post-images/upload-urls` | sessão | Pedir URLs assinadas para enviar imagens |

## Notificações

| Tipo | Quem recebe | Quando |
|---|---|---|
| `NOVO_COMENTARIO` | autor da publicação e quem a acompanha (menos quem respondeu) | alguém responde |
| `MARCO_COMENTARIOS` | todos os administradores | um utilizador atinge 10, 20, 30... publicações respondidas |
| `PUBLICACAO_REPROVADA` | autor da publicação | o admin reprova a publicação |
| `PEDIDO_CONTACTO` | a quem se pede o número | alguém pede o número |
| `CONTACTO_ACEITE` | quem pediu o número | o pedido é aceite |

As notificações são atualizadas pelo frontend a cada 45 segundos.

## Notas

- Os comprovativos de pagamento ficam na base de dados (o admin anexa-os em `/admin`); as publicações, respostas, seguimentos e notificações ficam na base de dados.
- O limite de respostas por publicação está definido no backend (`MAX_COMMENTS_PER_POST`) e é mostrado no frontend.
- Em produção, usa migrações versionadas e `SPRING_JPA_HIBERNATE_DDL_AUTO=validate`.


## Segurança

### O que já existe

- Palavras-passe guardadas com BCrypt.
- Sessão sem estado com JWT assinado e com prazo de validade.
- Rotas de administração restritas ao papel `ADMIN`.
- O número de telefone só é partilhado entre membros após consentimento. Os administradores têm acesso aos números.
- Nomes de utilizador não podem conter o número de telefone.

### O que ainda NÃO está implementado

**Prioridade alta (antes de abrir ao público)**

- [ ] **Palavra-passe forte**: o servidor só exige que não esteja vazia. Exigir pelo menos 8 caracteres e recusar palavras-passe comuns ou iguais ao número.
- [ ] **Confirmação do número de telefone**: é possível registar o número de outra pessoa. Enviar um código por SMS com prazo e limite de tentativas.
- [ ] **Limite de tentativas** no login, registo e pedidos de número, contra força bruta e abuso.
- [ ] **Recuperação e alteração da palavra-passe**.
- [ ] **Não revelar contas existentes**: o registo responde que o número já está cadastrado.
- [ ] **Fraude nas recompensas**: nada impede uma pessoa de criar várias contas. Exigir número confirmado antes de pagar.


**Prioridade média**

- [ ] **Terminar sessão no servidor**: sair apenas apaga o token no browser; o token continua válido até expirar.
- [ ] **Protecção do token**: está em `sessionStorage`, acessível a scripts. Avaliar um cookie `HttpOnly` (implica activar protecção CSRF).
- [ ] **Segundo factor para administradores**.
- [ ] **Bloquear e denunciar utilizadores** que abusem dos pedidos de número.


**A confirmar no alojamento (não verificável pelo código)**

- [ ] HTTPS obrigatório e cabeçalhos de segurança (por exemplo, Content-Security-Policy).
- [ ] Limites de tipo e tamanho no próprio bucket do Supabase.
- [ ] Cópias de segurança da base de dados, com teste de reposição.
- [ ] Análise de vulnerabilidades nas dependências.

**Privacidade**

- [ ] Política de privacidade, termos de utilização e eliminação de conta.
- [ ] Verificar as obrigações da Lei n.º 22/11 (Protecção de Dados Pessoais de Angola) com um jurista.
