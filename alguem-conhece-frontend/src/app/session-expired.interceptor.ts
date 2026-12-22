import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

/** Se a API recusar o token (401), termina a sessão local e leva ao início de sessão. */
export const sessionExpiredInterceptor: HttpInterceptorFn = (request, next) => {
  const router = inject(Router);
  return next(request).pipe(
    catchError((error: unknown) => {
      if (
        error instanceof HttpErrorResponse
        && error.status === 401
        && request.headers.has('Authorization')
        && request.url.startsWith('/api/')
      ) {
        window.sessionStorage.removeItem('alguem-conhece-token');
        window.sessionStorage.removeItem('alguem-conhece-role');
        void router.navigate(['/login'], { queryParams: { expired: 'true' } });
      }
      return throwError(() => error);
    }),
  );
};
