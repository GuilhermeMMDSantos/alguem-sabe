import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';
import { App } from './app';

interface ApiPost {
  id: number;
  titulo: string;
  detalhes: string;
  localizacao: string;
  imagens: string[];
  autor: string;
  criadaEm: string;
  totalComentarios: number;
  comentariosAprovados: number;
}

interface ApiComment {
  id: number;
  texto: string;
  autor: string;
  aprovado: boolean;
  doUtilizador: boolean;
  criadaEm: string;
}

const makePost = (id: number, replyCount = 0, createdAt = '2026-12-20T14:00:00') => ({
  id,
  titulo: `Pergunta ${id}`,
  detalhes: 'Detalhes da pergunta.',
  localizacao: 'Luanda',
  imagens: [],
  autor: 'maria_luanda',
  criadaEm: createdAt,
  totalComentarios: replyCount,
  comentariosAprovados: replyCount,
});

describe('App', () => {
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  async function renderApp(posts: ApiPost[] = []): Promise<ComponentFixture<App>> {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts').flush(posts);
    flushSessionRequests();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  /** Pedidos feitos só quando há sessão: publicações acompanhadas/próprias e notificações. */
  function flushSessionRequests(
    overrides: { following?: number[]; mine?: ApiPost[]; notifications?: unknown[] } = {},
  ): void {
    const bodies: Record<string, object> = {
      '/api/posts/following': overrides.following ?? [],
      '/api/posts/mine': overrides.mine ?? [],
      '/api/notifications': overrides.notifications ?? [],
      '/api/ads': {},
      '/api/posts/mine/comments': [],
    };
    httpTesting
      .match((request) => request.url in bodies)
      .forEach((request) => request.flush(bodies[request.request.url]));
  }

  it('should create the app and explain the community purpose', async () => {
    const fixture = await renderApp();
    expect(fixture.componentInstance).toBeTruthy();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.welcome-banner h1')?.textContent)
      .toContain('Existe sempre alguém que conhece');
    expect(compiled.querySelector('.welcome-banner')?.textContent).toContain('produtos e serviços');
  });

  it('should keep only the menu in the left sidebar and hide the community card', async () => {
    const fixture = await renderApp();
    const compiled = fixture.nativeElement as HTMLElement;
    const sidebar = compiled.querySelector('.left-sidebar') as HTMLElement;

    expect(sidebar.querySelector('.sidebar-label')?.textContent).toContain('MENU');
    expect(sidebar.querySelectorAll('.ad-card')).toHaveLength(0);
    expect(sidebar.textContent).not.toContain('Guardados');
    expect(sidebar.textContent).not.toContain('A acompanhar');
    expect(sidebar.querySelector('.sidebar-promo')).toBeNull();
    expect(sidebar.querySelector('.sidebar-footer')).toBeNull();
    expect(compiled.querySelector('.community-card')).toBeNull();
  });

  it('should load public posts from the API, order newest first and filter below five comments', async () => {
    const fixture = await renderApp([
      makePost(1, 0, '2026-12-18T14:00:00'),
      makePost(2, 5, '2026-12-19T14:00:00'),
      makePost(3, 4, '2026-12-20T14:00:00'),
    ]);
    const compiled = fixture.nativeElement as HTMLElement;
    const titles = () =>
      Array.from(compiled.querySelectorAll('.question-title'), (button) => button.textContent?.trim());

    expect(titles()).toEqual(['Pergunta 3', 'Pergunta 2', 'Pergunta 1']);
    (compiled.querySelector('.feed-tabs button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(titles()).toEqual(['Pergunta 3', 'Pergunta 1']);
  });

  it('should show posts to visitors but require a session to publish or view comments', async () => {
    const fixture = await renderApp([makePost(1)]);
    const compiled = fixture.nativeElement as HTMLElement;
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    expect(compiled.querySelectorAll('.question-card')).toHaveLength(1);
    expect(compiled.querySelectorAll('.answer-row')).toHaveLength(0);
    expect(compiled.querySelectorAll('.answers-panel')).toHaveLength(0);
    expect(compiled.querySelector('.admin-toggle')).toBeNull();
    expect(compiled.querySelector('.reward-card')).not.toBeNull();
    expect(compiled.querySelector('.reward-progress-label')).toBeNull();
    expect(compiled.querySelector('.progress-track')).toBeNull();
    expect(compiled.querySelector('a.action-link[href="/login"]')?.textContent)
      .toContain('Entrar para ver respostas');

    (compiled.querySelector('.question-title') as HTMLButtonElement).click();
    (compiled.querySelector('.topbar-create') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith(['/login']);
    expect(compiled.querySelector('.create-card')).toBeNull();
    httpTesting.expectNone('/api/posts/1/comments');
  });

  it('should show logout for signed-in users and clear private comments on logout', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'test-session-token');
    window.sessionStorage.setItem('alguem-conhece-role', 'USER');
    const fixture = await renderApp([makePost(1)]);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.logout-button')?.textContent).toContain('Sair');
    expect(compiled.querySelector('.reward-card')).not.toBeNull();
    expect(compiled.querySelector('.reward-progress-label')).not.toBeNull();
    (compiled.querySelector('.question-title') as HTMLButtonElement).click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts/1/comments').flush([
      {
        id: 21,
        texto: 'Comentário privado pendente',
        autor: 'Membro da comunidade',
        aprovado: false,
        doUtilizador: true,
        criadaEm: '2026-12-20T14:00:00',
      },
    ] satisfies ApiComment[]);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Comentário privado pendente');

    (compiled.querySelector('.logout-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(window.sessionStorage.getItem('alguem-conhece-token')).toBeNull();
    expect(window.sessionStorage.getItem('alguem-conhece-role')).toBeNull();
    expect(compiled.querySelector('.logout-button')).toBeNull();
    expect(compiled.querySelector('.reward-card')).not.toBeNull();
    expect(compiled.querySelector('.reward-progress-label')).toBeNull();
    expect(compiled.querySelector('a.auth-nav[href="/login"]')?.textContent).toContain('Entrar');
    expect(compiled.querySelector('a.auth-signup')).toBeNull();
    expect(compiled.textContent).not.toContain('Comentário privado pendente');
    expect(compiled.querySelectorAll('.question-card')).toHaveLength(1);
  });

  it('should publish posts to the API after uploading images', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'test-session-token');
    const fixture = await renderApp();
    const compiled = fixture.nativeElement as HTMLElement;
    (fixture.componentInstance as any).isCreateOpen.set(true);
    fixture.detectChanges();

    const details = compiled.querySelector('.field-label textarea') as HTMLTextAreaElement;
    details.value = 'Uma bicicleta usada em bom estado.';
    details.dispatchEvent(new Event('input'));
    const imageInput = compiled.querySelector('.image-upload-button input') as HTMLInputElement;
    Object.defineProperty(imageInput, 'files', {
      configurable: true,
      value: [new File(['imagem'], 'bicicleta.png', { type: 'image/png' })],
    });
    imageInput.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.detectChanges();

    (compiled.querySelector('.create-card .modal-actions .button-primary') as HTMLButtonElement).click();
    const signRequest = httpTesting.expectOne('/api/storage/post-images/upload-urls');
    expect(signRequest.request.headers.get('Authorization')).toBe('Bearer test-session-token');
    expect(signRequest.request.body.images).toEqual([{ contentType: 'image/png', sizeBytes: 6 }]);
    signRequest.flush({
      publishKey: 'sb_publishable_test',
      uploads: [{
        path: 'posts/test.png',
        uploadUrl: 'https://project.supabase.co/storage/v1/object/upload/sign/post-images/posts/test.png?token=token',
        publicUrl: 'https://project.supabase.co/storage/v1/object/public/post-images/posts/test.png',
      }],
    });
    await Promise.resolve();
    const uploadRequest = httpTesting.expectOne(
      'https://project.supabase.co/storage/v1/object/upload/sign/post-images/posts/test.png?token=token',
    );
    expect(uploadRequest.request.method).toBe('PUT');
    uploadRequest.flush('uploaded');
    await Promise.resolve();

    const createRequest = httpTesting.expectOne('/api/posts');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.headers.get('Authorization')).toBe('Bearer test-session-token');
    expect(createRequest.request.body).toEqual({
      detalhes: 'Uma bicicleta usada em bom estado.',
      localizacao: '',
      imagens: ['https://project.supabase.co/storage/v1/object/public/post-images/posts/test.png'],
    });
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    createRequest.flush({
      ...makePost(9),
      titulo: 'Procuro uma bicicleta',
      detalhes: 'Uma bicicleta usada em bom estado.',
      localizacao: '',
      imagens: ['https://project.supabase.co/storage/v1/object/public/post-images/posts/test.png'],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith(['/'], { state: { toast: 'A tua pergunta foi enviada para aprovação.' } });
    (fixture.componentInstance as any).isCreateOpen.set(false);
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Uma bicicleta usada em bom estado.');
    expect(compiled.querySelectorAll('.question-images img')).toHaveLength(1);
    expect(window.localStorage.getItem('alguem-conhece-mvp-v1')).toBeNull();
  });

  it('should reject unsupported images, more than three images, and totals above 1 MB', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'test-session-token');
    const fixture = await renderApp();
    const compiled = fixture.nativeElement as HTMLElement;
    (fixture.componentInstance as any).isCreateOpen.set(true);
    fixture.detectChanges();
    const imageInput = compiled.querySelector('.image-upload-button input') as HTMLInputElement;
    const selectFiles = (files: File[]) => {
      Object.defineProperty(imageInput, 'files', { configurable: true, value: files });
      imageInput.dispatchEvent(new Event('change', { bubbles: true }));
      fixture.detectChanges();
    };

    selectFiles([new File(['ficheiro'], 'documento.pdf', { type: 'application/pdf' })]);
    expect(compiled.textContent).toContain('Anexa imagens JPG, PNG ou WEBP.');
    selectFiles([
      new File(['1'], 'um.png', { type: 'image/png' }),
      new File(['2'], 'dois.png', { type: 'image/png' }),
      new File(['3'], 'tres.png', { type: 'image/png' }),
      new File(['4'], 'quatro.png', { type: 'image/png' }),
    ]);
    expect(compiled.textContent).toContain('Podes anexar no máximo 3 imagens por publicação.');

    selectFiles([new File([new Uint8Array(1024 * 1024)], 'limite.png', { type: 'image/png' })]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.detectChanges();
    expect(compiled.querySelectorAll('.attachment-preview')).toHaveLength(1);
    selectFiles([
      new File([new Uint8Array(1)], 'mais-um.png', { type: 'image/png' }),
      new File([new Uint8Array(1)], 'mais-dois.png', { type: 'image/png' }),
    ]);
    expect(compiled.textContent).toContain('As imagens não podem ultrapassar 1 MB no total.');
  });

  it('should persist comments through the API', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    window.sessionStorage.setItem('alguem-conhece-role', 'USER');
    const fixture = await renderApp([makePost(1)]);
    const compiled = fixture.nativeElement as HTMLElement;

    (compiled.querySelector('.question-title') as HTMLButtonElement).click();
    fixture.detectChanges();
    const commentsRequest = httpTesting.expectOne('/api/posts/1/comments');
    expect(commentsRequest.request.headers.get('Authorization')).toBe('Bearer user-token');
    commentsRequest.flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const response = compiled.querySelector('.answer-composer textarea') as HTMLTextAreaElement;
    response.value = 'Conheço um profissional de confiança.';
    response.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (compiled.querySelector('.button-small') as HTMLButtonElement).click();
    const createRequest = httpTesting.expectOne('/api/posts/1/comments');
    expect(createRequest.request.method).toBe('POST');
    expect(createRequest.request.body).toEqual({ texto: 'Conheço um profissional de confiança.' });
    createRequest.flush({
      id: 8,
      texto: 'Conheço um profissional de confiança.',
      autor: 'Membro da comunidade',
      aprovado: false,
      doUtilizador: true,
      criadaEm: '2026-12-20T14:00:00',
    } satisfies ApiComment);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Conheço um profissional de confiança.');
    expect(compiled.textContent).toContain('A aguardar aprovação');
    expect(compiled.textContent).toContain('1/5');
  });

  it('should enforce the five-comment limit using the server total', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    window.sessionStorage.setItem('alguem-conhece-role', 'USER');
    const fixture = await renderApp([makePost(1, 2)]);
    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('.question-title') as HTMLButtonElement).click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts/1/comments').flush([
      {
        id: 1, texto: 'Resposta 1', autor: 'Membro da comunidade', aprovado: true,
        doUtilizador: false, criadaEm: '2026-12-20T14:00:00',
      },
      {
        id: 2, texto: 'Resposta 2', autor: 'Membro da comunidade', aprovado: true,
        doUtilizador: false, criadaEm: '2026-12-20T14:00:00',
      },
    ] satisfies ApiComment[]);
    await fixture.whenStable();
    fixture.detectChanges();

    for (let index = 0; index < 3; index += 1) {
      const response = compiled.querySelector('.answer-composer textarea') as HTMLTextAreaElement;
      response.value = `Resposta de teste ${index}`;
      response.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      (compiled.querySelector('.button-small') as HTMLButtonElement).click();
      const request = httpTesting.expectOne('/api/posts/1/comments');
      request.flush({
        id: 10 + index,
        texto: `Resposta de teste ${index}`,
        autor: 'Membro da comunidade',
        aprovado: false,
        doUtilizador: true,
        criadaEm: '2026-12-20T14:00:00',
      } satisfies ApiComment);
      await fixture.whenStable();
      fixture.detectChanges();
    }

    expect(compiled.textContent).toContain('5/5');
    expect(compiled.textContent).toContain('atingiu o limite de 5 respostas');
    expect(compiled.querySelector('.answer-composer')).toBeNull();
  });

  it('should keep a failed publication draft and expose the API error', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    const fixture = await renderApp();
    const compiled = fixture.nativeElement as HTMLElement;
    (fixture.componentInstance as any).isCreateOpen.set(true);
    fixture.detectChanges();
    const details = compiled.querySelector('.field-label textarea') as HTMLTextAreaElement;
    details.value = 'Detalhes da publicação.';
    details.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (compiled.querySelector('.create-card .modal-actions .button-primary') as HTMLButtonElement).click();
    const request = httpTesting.expectOne('/api/posts');
    expect(request.request.method).toBe('POST');
    request.flush({ detail: 'Erro de persistência.' }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('.create-card')).not.toBeNull();
    expect(compiled.textContent).toContain('Erro de persistência.');
    expect((compiled.querySelector('.field-label textarea') as HTMLTextAreaElement).value)
      .toBe('Detalhes da publicação.');
  });

  it('should render the platform community logo with three people', async () => {
    const fixture = await renderApp();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelectorAll('.brand app-community-logo svg g')).toHaveLength(3);
  });

  it('should hide the notification bell from visitors', async () => {
    const fixture = await renderApp();
    expect((fixture.nativeElement as HTMLElement).querySelector('.notif-button')).toBeNull();
  });

  it('should show unread notifications, open the related question and mark them as read', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    window.sessionStorage.setItem('alguem-conhece-role', 'USER');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts').flush([makePost(1)]);
    flushSessionRequests({
      notifications: [
        { id: 1, tipo: 'NOVO_COMENTARIO', mensagem: 'Alguém respondeu à tua pergunta: «Pergunta 1»', publicacaoId: 1, lida: false, criadaEm: '2026-12-21T10:00:00' },
        { id: 2, tipo: 'MARCO_COMENTARIOS', mensagem: 'O utilizador 923 já respondeu a 10 publicações.', publicacaoId: null, lida: true, criadaEm: '2026-12-20T10:00:00' },
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.notif-badge')?.textContent?.trim()).toBe('1');
    (compiled.querySelector('.notif-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    httpTesting.match('/api/notifications').forEach((request) => request.flush([]));
    expect(compiled.querySelectorAll('.notif-item')).toHaveLength(2);
    expect(compiled.querySelectorAll('.notif-item.unread')).toHaveLength(1);
    expect(compiled.querySelector('.notif-item.milestone')?.textContent).toContain('10 publicações');

    (compiled.querySelector('.notif-item.unread') as HTMLButtonElement).click();
    const readRequest = httpTesting.expectOne('/api/notifications/1/read');
    expect(readRequest.request.method).toBe('PUT');
    expect(readRequest.request.headers.get('Authorization')).toBe('Bearer user-token');
    readRequest.flush(null);
    httpTesting.expectOne('/api/posts/1/comments').flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('.notif-badge')).toBeNull();
    expect(compiled.querySelector('.notif-panel')).toBeNull();
    expect(compiled.querySelector('.answers-panel')).not.toBeNull();
  });

  it('should mark every notification as read', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts').flush([]);
    flushSessionRequests({
      notifications: [
        { id: 1, tipo: 'NOVO_COMENTARIO', mensagem: 'A', publicacaoId: 1, lida: false, criadaEm: '2026-12-21T10:00:00' },
        { id: 2, tipo: 'NOVO_COMENTARIO', mensagem: 'B', publicacaoId: 1, lida: false, criadaEm: '2026-12-21T11:00:00' },
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.notif-badge')?.textContent?.trim()).toBe('2');

    (compiled.querySelector('.notif-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    httpTesting.match('/api/notifications').forEach((request) => request.flush([]));
    (compiled.querySelector('.notif-markall') as HTMLButtonElement).click();
    httpTesting.expectOne('/api/notifications/read-all').flush(null);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('.notif-badge')).toBeNull();
  });

  it('should follow and unfollow a question from the post menu', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts').flush([makePost(1)]);
    flushSessionRequests();
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const openMenu = () => {
      (compiled.querySelector('.post-menu-button') as HTMLButtonElement).click();
      fixture.detectChanges();
      return compiled.querySelector('.follow-action') as HTMLButtonElement;
    };

    expect(compiled.querySelector('.follow-action')).toBeNull();
    openMenu().click();
    httpTesting.expectOne('/api/posts/1/follow').flush(null);
    await fixture.whenStable();
    fixture.detectChanges();
    const following = openMenu();
    expect(following.textContent).toContain('A acompanhar');
    following.click();
    const unfollow = httpTesting.expectOne('/api/posts/1/follow');
    expect(unfollow.request.method).toBe('DELETE');
    unfollow.flush(null);
    await fixture.whenStable();
  });

  it('should hide the follow button from visitors and never show the generic author', async () => {
    const fixture = await renderApp([makePost(1)]);
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.post-menu')).toBeNull();
    expect(compiled.textContent).not.toContain('apoios');
    expect(compiled.textContent).not.toContain('Membro da comunidade');
  });

  it('should not offer a reply box on your own post', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts').flush([makePost(1)]);
    flushSessionRequests({ mine: [makePost(1)] });
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    (compiled.querySelector('.question-title') as HTMLButtonElement).click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts/1/comments').flush([]);
    fixture.detectChanges();

    expect(compiled.querySelector('.answer-composer')).toBeNull();
    expect(compiled.textContent).toContain('Só os outros utilizadores podem responder');
  });

  it('should not let authors unfollow their own question', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts').flush([makePost(1)]);
    flushSessionRequests({ following: [1], mine: [makePost(1)] });
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    (compiled.querySelector('.post-menu-button') as HTMLButtonElement).click();
    fixture.detectChanges();
    (compiled.querySelector('.follow-action') as HTMLButtonElement).click();

    fixture.detectChanges();
    httpTesting.expectNone('/api/posts/1/follow');
    expect(compiled.textContent).toContain('Recebes sempre notificações');
  });

  it('should show the ad images chosen by the admin in the right sidebar', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts').flush([]);
    httpTesting.expectOne('/api/ads').flush({ direita: '/b.png' });
    flushSessionRequests();
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('.right-sidebar .ad-image')?.getAttribute('src')).toBe('/b.png');
  });
});
