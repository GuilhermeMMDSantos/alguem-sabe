import { inject } from '@angular/core';
import { CanActivateFn, Router, Routes } from '@angular/router';
import { AdminPage } from './admin-page';
import { App } from './app';
import { AuthPage } from './auth-page';

/** O administrador só usa o painel: não vê o feed, não publica nem comenta. */
const membersOnly: CanActivateFn = () => {
  const isAdmin = typeof window !== 'undefined'
    && Boolean(window.sessionStorage.getItem('alguem-conhece-token'))
    && window.sessionStorage.getItem('alguem-conhece-role') === 'ADMIN';
  return isAdmin ? inject(Router).parseUrl('/admin') : true;
};

export const routes: Routes = [
  { path: '', component: App, canActivate: [membersOnly] },
  { path: 'publicar', component: App, canActivate: [membersOnly], data: { publicar: true } },
  { path: 'login', component: AuthPage, data: { mode: 'login' } },
  { path: 'cadastro', component: AuthPage, data: { mode: 'cadastro' } },
  { path: 'perfil', component: App, canActivate: [membersOnly], data: { perfil: true } },
  { path: 'admin', component: AdminPage },
  { path: '**', redirectTo: '' },
];
