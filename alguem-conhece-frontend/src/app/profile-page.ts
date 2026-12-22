import { HttpClient } from '@angular/common/http';
import { DatePipe } from '@angular/common';
import { afterNextRender, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ContactRequests } from './contact-requests';
import { forkJoin } from 'rxjs';

interface Post {
  id: number;
  detalhes: string;
  criadaEm: string;
  totalComentarios: number;
  aprovada?: boolean;
}

interface MyComment {
  id: number;
  texto: string;
  aprovado: boolean;
  criadaEm: string;
  publicacaoId: number;
  tituloPublicacao: string;
}

interface Receipt {
  id: number;
  marco: number;
  imagem: string;
  criadaEm: string;
}

type Tab = 'posts' | 'commented' | 'comments' | 'receipts' | 'contacts';

@Component({
  selector: 'app-profile-page',
  imports: [DatePipe, ContactRequests],
  templateUrl: './profile-page.html',
  styleUrl: './profile-page.css',
})
export class ProfilePage {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  protected readonly tab = signal<Tab>('posts');
  protected readonly loading = signal(true);
  protected readonly failed = signal(false);
  protected readonly myPosts = signal<Post[]>([]);
  protected readonly allPosts = signal<Post[]>([]);
  protected readonly comments = signal<MyComment[]>([]);
  protected readonly receipts = signal<Receipt[]>([]);
  protected readonly commentedPosts = computed(() => {
    const ids = new Set(this.comments().map((comment) => comment.publicacaoId));
    return this.allPosts().filter((post) => ids.has(post.id));
  });
  protected readonly tabs = computed<{ id: Tab; label: string; count: number | null }[]>(() => [
    { id: 'posts', label: 'Os meus posts', count: this.myPosts().length },
    { id: 'commented', label: 'Posts em que comentei', count: this.commentedPosts().length },
    { id: 'comments', label: 'Os meus comentários', count: this.comments().length },
    { id: 'receipts', label: 'Comprovativos', count: this.receipts().length },
    { id: 'contacts', label: 'Pedidos de contacto', count: null },
  ]);

  constructor() {
    inject(ActivatedRoute, { optional: true })?.queryParamMap.subscribe((params) => {
      if (params.get('tab') === 'contactos') this.tab.set('contacts');
    });
    afterNextRender(() => this.load());
  }

  protected load(): void {
    const token = window.sessionStorage.getItem('alguem-conhece-token');
    if (!token) {
      void this.router.navigate(['/login']);
      return;
    }
    const headers = { Authorization: `Bearer ${token}` };
    this.loading.set(true);
    this.failed.set(false);
    forkJoin({
      all: this.http.get<Post[]>('/api/posts'),
      mine: this.http.get<Post[]>('/api/posts/mine', { headers }),
      comments: this.http.get<MyComment[]>('/api/posts/mine/comments', { headers }),
      receipts: this.http.get<Receipt[]>('/api/receipts/mine', { headers }),
    }).subscribe({
      next: ({ all, mine, comments, receipts }) => {
        this.allPosts.set(all);
        this.myPosts.set(mine);
        this.comments.set(comments);
        this.receipts.set(receipts);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      },
    });
  }

  protected open(postId: number): void {
    void this.router.navigate(['/'], { state: { openPost: String(postId) } });
  }
}
