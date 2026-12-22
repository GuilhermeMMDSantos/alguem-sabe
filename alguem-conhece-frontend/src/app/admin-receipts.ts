import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit, signal } from '@angular/core';

interface PendingPayment {
  numeroTelefone: string;
  publicacoes: number;
  marco: number;
}

/** Pagamentos por comprovar: o admin paga fora da plataforma e anexa a imagem. */
@Component({
  selector: 'app-admin-receipts',
  template: `
    <h2>Recompensas por comprovar</h2>
    <p role="status">{{ message() }}</p>
    <ul>
      @for (item of pending(); track item.numeroTelefone) {
        <li>
          <span><strong>{{ item.numeroTelefone }}</strong> {{ item.publicacoes }} publicações respondidas, recompensa n.º {{ item.marco }}</span>
          <label>
            <input type="file" accept="image/jpeg,image/png,image/webp" [disabled]="busy()" (change)="attach(item, $event)">
            Anexar comprovativo
          </label>
        </li>
      } @empty {
        <li>Não há pagamentos pendentes.</li>
      }
    </ul>
  `,
  styles: `
    :host { display: block; margin-top: 34px; }
    h2 { font-size: 20px; }
    p { color: #f2c64a; min-height: 20px; }
    ul { padding: 0; margin: 0; list-style: none; display: grid; gap: 10px; }
    li { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 10px; padding: 14px 16px; border: 1px solid #2c2c32; border-radius: 12px; background: #17171a; }
    label { position: relative; padding: 10px 18px; border-radius: 999px; background: #e8b62c; color: #0e0e10; font-weight: 700; font-size: 14px; cursor: pointer; }
    label:focus-within { outline: 2px solid #f4f3ef; outline-offset: 2px; }
    input { position: absolute; inset: 0; width: 100%; opacity: 0; cursor: pointer; }
  `,
})
export class AdminReceipts implements OnInit {
  private readonly http = inject(HttpClient);
  protected readonly pending = signal<PendingPayment[]>([]);
  protected readonly message = signal('');
  protected readonly busy = signal(false);

  ngOnInit(): void {
    this.load();
  }

  protected attach(item: PendingPayment, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      this.message.set('Anexa uma imagem JPG, PNG ou WEBP até 1 MB.');
      return;
    }
    this.busy.set(true);
    const reader = new FileReader();
    reader.onload = () => {
      this.http
        .post('/api/receipts', { numeroTelefone: item.numeroTelefone, imagem: reader.result }, { headers: this.headers() })
        .subscribe({
          next: () => {
            this.busy.set(false);
            this.message.set('Comprovativo enviado. O utilizador já o vê no perfil.');
            this.load();
          },
          error: (error: HttpErrorResponse) => {
            this.busy.set(false);
            this.message.set(error.error?.erro ?? 'Não foi possível guardar o comprovativo.');
          },
        });
    };
    reader.readAsDataURL(file);
  }

  private load(): void {
    this.http.get<PendingPayment[]>('/api/receipts/pending', { headers: this.headers() }).subscribe({
      next: (items) => this.pending.set(items),
      error: () => this.message.set('Não foi possível carregar os pagamentos pendentes.'),
    });
  }

  private headers(): { Authorization: string } {
    return { Authorization: `Bearer ${window.sessionStorage.getItem('alguem-conhece-token')}` };
  }
}
