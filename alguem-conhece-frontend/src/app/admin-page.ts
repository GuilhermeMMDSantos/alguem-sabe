import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { afterNextRender, Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AdPosition, AdsService } from './ads.service';
import { CommunityLogo } from './community-logo';
import { AdminReceipts } from './admin-receipts';

const maxImageBytes = 1024 * 1024;
const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];

interface Post { id: number; autor?: string; detalhes: string; criadaEm: string; totalComentarios: number; imagens?: string[]; aprovada?: boolean }
interface Reply { id: number; autor?: string; texto: string }
interface Report { id: number; publicacaoId: number; detalhes: string; motivo: string; criadaEm: string }

interface Pending { id: number; autor?: string; texto: string; publicacaoId: number; tituloPublicacao: string }
interface Stat { posicao: string; visualizacoes: number; cliques: number }

const tabs = ['Visão geral', 'Aprovações', 'Publicações', 'Denúncias', 'Pagamentos', 'Publicidade'] as const;

@Component({
  selector: 'app-admin-page',
  imports: [DatePipe, CommunityLogo, AdminReceipts],
  templateUrl: './admin-page.html',
  styleUrl: './admin-page.css',
})
export class AdminPage {
  private readonly http = inject(HttpClient);
  protected readonly tabs = tabs;
  protected readonly tab = signal<(typeof tabs)[number]>('Visão geral');
  protected readonly posts = signal<Post[]>([]);
  protected readonly reports = signal<Report[]>([]);
  protected readonly pendingPosts = signal<Post[]>([]);
  protected readonly pending = signal<Pending[]>([]);
  protected readonly stats = signal<Stat[]>([]);
  protected readonly openPost = signal<number | null>(null);
  protected readonly replies = signal<Reply[]>([]);
  private readonly router = inject(Router);
  protected readonly ads = inject(AdsService);
  protected readonly allowed = signal(false);
  protected readonly busy = signal<AdPosition | null>(null);
  protected readonly message = signal('');
  protected readonly failed = signal(false);
  protected readonly slots: { id: AdPosition; name: string }[] = [
    { id: 'direita', name: 'Barra lateral direita' },
  ];

  constructor() {
    afterNextRender(() => {
      // Só esconde o painel; quem protege de facto as alterações é o backend.
      const isAdmin = Boolean(window.sessionStorage.getItem('alguem-conhece-token'))
        && window.sessionStorage.getItem('alguem-conhece-role') === 'ADMIN';
      if (!isAdmin) {
        void this.router.navigate(['/']);
        return;
      }
      this.allowed.set(true);
      this.ads.load();
      this.loadContent();
    });
  }

  protected stat(position: AdPosition): Stat {
    return this.stats().find((item) => item.posicao === position) ?? { posicao: position, visualizacoes: 0, cliques: 0 };
  }

  protected decide(postId: number, approve: boolean): void {
    if (!approve && !window.confirm('Reprovar esta publicação? O autor será notificado.')) return;
    this.http.put(`/api/posts/${postId}/${approve ? 'approve' : 'reject'}`, {}, { headers: this.headers() }).subscribe({
      next: () => {
        this.report(approve ? 'Publicação aprovada.' : 'Publicação reprovada. O autor foi notificado.', false);
        this.loadContent();
      },
      error: () => this.report('Não foi possível concluir a decisão.', true),
    });
  }

  protected approve(item: Pending): void {
    this.http.put(`/api/posts/${item.publicacaoId}/comments/${item.id}/approve`, {}, { headers: this.headers() }).subscribe({
      next: () => {
        this.report('Resposta aprovada.', false);
        this.loadContent();
      },
      error: () => this.report('Não foi possível aprovar a resposta.', true),
    });
  }

  protected reject(item: Pending): void {
    this.removeReply(item.publicacaoId, item.id);
  }

  protected async saveLink(position: AdPosition, value: string): Promise<void> {
    const link = value.trim();
    if (link && !/^https?:\/\/\S+$/.test(link)) return this.report('A ligação deve começar por http:// ou https://.', true);
    await this.run(position, () => this.ads.setLink(position, link), 'Ligação guardada.');
  }

  protected totalReplies(): number {
    return this.posts().reduce((total, post) => total + post.totalComentarios, 0);
  }

  protected logout(): void {
    window.sessionStorage.removeItem('alguem-conhece-token');
    window.sessionStorage.removeItem('alguem-conhece-role');
    void this.router.navigate(['/login']);
  }

  protected showReplies(postId: number): void {
    this.openPost.set(postId);
    this.replies.set([]);
    this.http.get<Reply[]>(`/api/posts/${postId}/comments`, { headers: this.headers() }).subscribe({
      next: (items) => this.replies.set(items),
      error: () => this.report('Não foi possível carregar as respostas.', true),
    });
  }

  protected removePost(postId: number): void {
    if (!window.confirm('Remover esta publicação e todas as respostas?')) return;
    this.http.delete(`/api/posts/${postId}`, { headers: this.headers() }).subscribe({
      next: () => {
        this.report('Publicação removida.', false);
        this.loadContent();
      },
      error: () => this.report('Não foi possível remover a publicação.', true),
    });
  }

  protected removeReply(postId: number, replyId: number): void {
    if (!window.confirm('Remover esta resposta?')) return;
    this.http.delete(`/api/posts/${postId}/comments/${replyId}`, { headers: this.headers() }).subscribe({
      next: () => {
        this.report('Resposta removida.', false);
        if (this.openPost() === postId) this.showReplies(postId);
        this.loadContent();
      },
      error: () => this.report('Não foi possível remover a resposta.', true),
    });
  }

  private loadContent(): void {
    this.http.get<Post[]>('/api/posts/pending', { headers: this.headers() }).subscribe({
      next: (items) => this.pendingPosts.set(items),
      error: () => this.report('Não foi possível carregar as publicações por aprovar.', true),
    });
    this.http.get<Pending[]>('/api/posts/comments/pending', { headers: this.headers() }).subscribe({
      next: (items) => this.pending.set(items),
      error: () => this.report('Não foi possível carregar as respostas por aprovar.', true),
    });
    this.loadStats();
    this.http.get<Post[]>('/api/posts', { headers: this.headers() }).subscribe({
      next: (items) => this.posts.set(items.filter((post) => post.aprovada !== false)),
      error: () => this.report('Não foi possível carregar as publicações.', true),
    });
    this.http.get<Report[]>('/api/posts/reports', { headers: this.headers() }).subscribe({
      next: (items) => this.reports.set(items),
      error: () => this.report('Não foi possível carregar as denúncias.', true),
    });
  }

  private loadStats(): void {
    this.http.get<Stat[]>('/api/ads/stats', { headers: this.headers() }).subscribe({
      next: (items) => this.stats.set(items),
      error: () => this.report('Não foi possível carregar as estatísticas.', true),
    });
  }

  private headers(): { Authorization: string } {
    return { Authorization: `Bearer ${window.sessionStorage.getItem('alguem-conhece-token')}` };
  }

  protected async choose(position: AdPosition, event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!imageTypes.includes(file.type)) return this.report('Escolhe uma imagem JPG, PNG ou WEBP.', true);
    if (file.size > maxImageBytes) return this.report('A imagem deve ter no máximo 1 MB.', true);
    await this.run(position, () => this.ads.upload(position, file), 'Anúncio publicado.');
  }

  protected async remove(position: AdPosition): Promise<void> {
    await this.run(position, () => this.ads.remove(position), 'Anúncio removido.');
  }

  private async run(position: AdPosition, action: () => Promise<void>, success: string): Promise<void> {
    this.busy.set(position);
    this.report('', false);
    try {
      await action();
      this.loadStats();
      this.report(success, false);
    } catch (error) {
      const detail = error instanceof HttpErrorResponse
        ? (error.error as { erro?: string } | null)?.erro
        : undefined;
      this.report(detail ?? 'Não foi possível guardar a alteração. Tenta novamente.', true);
    } finally {
      this.busy.set(null);
    }
  }

  private report(message: string, failed: boolean): void {
    this.message.set(message);
    this.failed.set(failed);
  }
}
