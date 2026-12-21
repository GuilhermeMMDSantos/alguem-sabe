import { Routes } from '@angular/router';
import { App } from './app';
import { AuthPage } from './auth-page';

export const routes: Routes = [
  { path: '', component: App },
  { path: 'login', component: AuthPage, data: { mode: 'login' } },
  { path: 'cadastro', component: AuthPage, data: { mode: 'cadastro' } },
  { path: '**', redirectTo: '' },
];
