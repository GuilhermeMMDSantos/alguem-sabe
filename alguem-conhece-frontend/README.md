# Alguém Conhece

Primeiro marco da plataforma: uma experiência de comunidade responsiva para pedir recomendações de produtos e serviços em Angola, inspirada no feed de comunidades do Reddit e na linguagem visual simples da Angopen.

## Funcionalidades deste marco

- Feed de perguntas com pesquisa, categorias, ordenação e filtro sem respostas.
- Publicação de perguntas, votos, guardados e respostas aninhadas.
- Limite de 10 respostas por publicação; respostas novas ficam pendentes até à aprovação.
- Modo de demonstração de moderação e progresso de recompensa: 1000 Kz por cada 10 respostas aprovadas; o pagamento é externo e o administrador regista a imagem do comprovativo.
- Comprovativos aceites como imagem JPG, PNG ou WEBP, até 1,5 MB.
- Espaços de publicidade nas duas laterais em ecrãs largos; navegação adaptada a telemóveis.
- Estado guardado no `localStorage` do navegador.

## Executar

Na pasta `alguem-conhece-frontend`:

```bash
npm install
npm start
```

Abre `http://localhost:4200/`. Para validar:

```bash
npm run build
npm test -- --watch=false
```

## Limites desta etapa

Este marco é um protótipo frontend: usa conteúdo de demonstração e guarda as alterações apenas no navegador. Não existe integração de pagamento: a transferência é feita externamente e o comprovativo em imagem é apenas registado na interface. A autenticação, API e base de dados do backend ainda não estão ligadas ao feed; a moderação e o registo do comprovativo não são persistidos no servidor. A integração dessas funções deve ser um marco seguinte, com autorização de administrador e registo persistente no servidor.
