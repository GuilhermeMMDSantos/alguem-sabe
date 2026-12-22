# Alguém Conhece: frontend

Aplicação Angular da plataforma. A documentação completa (funcionalidades, configuração, API e como correr o backend) está no [README da raiz](../README.md).

## Comandos

```bash
npm install            # instalar dependências
npm start              # servidor de desenvolvimento em http://localhost:4200
npm test -- --watch=false
npm run build
```

O proxy de desenvolvimento (`proxy.conf.json`) encaminha `/api` para `http://localhost:8080`, por isso o backend tem de estar a correr.

## Ficheiros principais

- `src/app/app.ts` e `app.html`: feed, publicar, respostas, acompanhar e notificações
- `src/app/auth-page.*`: login e cadastro
- `src/app/gears-logo.ts`: logótipo (três engrenagens)
- `src/app/app.css` e `src/styles.css`: estilos globais e responsividade
