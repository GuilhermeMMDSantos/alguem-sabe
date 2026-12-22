import { HttpClient } from '@angular/common/http';
import { afterNextRender, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

interface ContactRequest {
  id: number;
  recebido: boolean;
  utilizador: string;
  publicacaoId: number;
  publicacao: string;
  estado: 'PENDENTE' | 'ACEITE' | 'RECUSADO';
  telefone: string | null;
}

@Component({
  selector: 'app-contact-requests',
  template: `
    @if (error()) { <p role="alert">{{ error() }}</p> }
    @for (request of requests(); track request.id) {
      <div class="request">
        <p>{{ request.recebido ? '@' + request.utilizador + ' pediu o teu número' : 'Pediste o número de @' + request.utilizador }}</p>
        <button type="button" class="link" (click)="open(request.publicacaoId)">Ver publicação: «{{ request.publicacao }}»</button>
        @if (request.telefone) {
          <p><a [href]="'tel:' + request.telefone">{{ request.telefone }}</a></p>
        } @else if (request.recebido && request.estado === 'PENDENTE') {
          <p>Ao aceitar, @{{ request.utilizador }} passa a ver o teu número.</p>
          <button type="button" (click)="answer(request.id, 'accept')">Partilhar número</button>
          <button type="button" (click)="answer(request.id, 'reject')">Recusar</button>
        } @else {
          <p>{{ request.estado === 'PENDENTE' ? 'A aguardar resposta' : request.estado === 'ACEITE' ? 'Número partilhado' : 'Pedido recusado' }}</p>
        }
      </div>
    } @empty { @if (!error()) { <p>Ainda não tens pedidos de contacto.</p> } }
  `,
  styles: `
    .request { padding: 14px 0; border-bottom: 1px solid #2c2c32; overflow-wrap: anywhere; }
    button { margin-right: 8px; padding: 8px 14px; border: 1px solid #45454d; border-radius: 999px; background: transparent; color: inherit; cursor: pointer; }
    button.link { padding: 0; border: 0; text-decoration: underline; text-align: left; }
    a { color: inherit; }
  `,
})
export class ContactRequests {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly requests = signal<ContactRequest[]>([]);
  protected readonly error = signal('');

  constructor() {
    afterNextRender(() => this.load());
  }

  private options() {
    return { headers: { Authorization: `Bearer ${window.sessionStorage.getItem('alguem-conhece-token')}` } };
  }

  private load(): void {
    this.http.get<ContactRequest[]>('/api/contact-requests', this.options()).subscribe({
      next: (requests) => this.requests.set(requests),
      error: () => this.error.set('Não foi possível carregar os pedidos.'),
    });
  }

  protected answer(id: number, action: 'accept' | 'reject'): void {
    this.error.set('');
    this.http.put<void>(`/api/contact-requests/${id}/${action}`, {}, this.options()).subscribe({
      next: () => this.load(),
      error: () => this.error.set('Não foi possível responder ao pedido.'),
    });
  }

  protected open(postId: number): void {
    void this.router.navigate(['/'], { state: { openPost: String(postId) } });
  }
}
