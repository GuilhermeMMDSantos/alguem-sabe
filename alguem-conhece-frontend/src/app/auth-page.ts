import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, computed, inject, PLATFORM_ID, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { CommunityLogo } from './community-logo';

type AuthMode = 'login' | 'cadastro';

interface AuthError {
  erro?: string;
}

interface LoginResponse {
  token: string;
  tipo: string;
  role: string;
}

interface RegistrationResponse {
  id: number;
  numeroDoTelefone: string;
}

@Component({
  imports: [FormsModule, RouterLink, CommunityLogo],
  selector: 'app-auth-page',
  templateUrl: './auth-page.html',
  styleUrl: './auth-page.css',
})
export class AuthPage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly mode = signal<AuthMode>(this.route.snapshot.data['mode'] as AuthMode);

  protected readonly isSignup = computed(() => this.mode() === 'cadastro');
  protected phone = '';
  protected password = '';
  protected confirmPassword = '';
  protected username = '';
  protected isSubmitting = false;
  protected errorMessage = '';
  protected successMessage = '';

  constructor() {
    this.route.data.subscribe(({ mode }) => this.mode.set(mode as AuthMode));
    this.route.queryParamMap.subscribe((params) => {
      this.successMessage = '';
      // Só no navegador, para a sugestão não ficar fixa na página pré-gerada.
      if (isPlatformBrowser(this.platformId) && this.isSignup() && !this.username) this.suggestUsername();
      if (params.get('expired') === 'true') {
        this.errorMessage = 'A tua sessão expirou. Inicia sessão novamente.';
      }
      if (params.get('registered') === 'true') {
        this.successMessage = 'Conta criada com sucesso. Já podes iniciar sessão.';
        this.phone = params.get('phone') ?? '';
      }
    });
  }

  protected suggestUsername(): void {
    this.username = `membro${Math.floor(1000 + Math.random() * 9000)}`;
  }

  protected submit(): void {
    this.errorMessage = '';
    this.successMessage = '';

    if (!/^9\d{8}$/.test(this.phone)) {
      this.errorMessage = 'Introduz um número angolano válido com 9 algarismos.';
      return;
    }

    const username = this.username.trim().toLowerCase();
    if (this.isSignup()) {
      const joined = username.replaceAll('_', '');
      if (!/^[a-z0-9_]{3,20}$/.test(username)) {
        this.errorMessage = 'O nome de utilizador deve ter 3 a 20 letras, números ou _.';
        return;
      }
      if (joined.includes(this.phone) || /\d{7,}/.test(joined)) {
        this.errorMessage = 'O nome de utilizador não pode conter o número de telefone.';
        return;
      }
      if (/admin|suporte|alguemconhece/.test(joined)) {
        this.errorMessage = 'Esse nome de utilizador é reservado.';
        return;
      }
    }

    if (this.isSignup() && this.password !== this.confirmPassword) {
      this.errorMessage = 'As palavras-passe não coincidem.';
      return;
    }

    this.isSubmitting = true;
    const registering = this.isSignup();
    const phone = this.phone;
    const endpoint = registering ? 'cadastrar' : 'login';
    this.http
      .post<LoginResponse | RegistrationResponse>(`/api/auth/${endpoint}`, {
        numeroTelefone: phone,
        senha: this.password,
        ...(registering ? { nomeUtilizador: username } : {}),
      })
      .pipe(finalize(() => (this.isSubmitting = false)))
      .subscribe({
        next: (response) => {
          if (registering) {
            void this.router.navigate(['/login'], {
              queryParams: { registered: 'true', phone },
            });
            return;
          }

          if (isPlatformBrowser(this.platformId)) {
            if (!('token' in response)) {
              this.errorMessage = 'O servidor não devolveu um token de sessão. Tenta novamente.';
              return;
            }
            window.sessionStorage.setItem('alguem-conhece-token', response.token);
            window.sessionStorage.setItem('alguem-conhece-role', response.role);
          } else if (!('token' in response)) {
            this.errorMessage = 'O servidor não devolveu um token de sessão. Tenta novamente.';
            return;
          }
          void this.router.navigateByUrl('role' in response && response.role === 'ADMIN' ? '/admin' : '/');
        },
        error: (error: HttpErrorResponse) => {
          if (error.status === 0) {
            this.errorMessage = 'Não foi possível contactar o servidor. Tenta novamente.';
            return;
          }

          const message = (error.error as AuthError | null)?.erro;
          this.errorMessage = message ?? 'Não foi possível concluir o pedido. Verifica os dados e tenta novamente.';
        },
      });
  }
}
