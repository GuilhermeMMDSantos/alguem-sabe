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
  autor: 'Membro da comunidade',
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
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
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
    expect(sidebar.querySelector('.left-ad-card')).toBeNull();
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
    expect(compiled.querySelector('.create-modal')).toBeNull();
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
    expect(compiled.querySelector('a.auth-signup[href="/cadastro"]')).not.toBeNull();
    expect(compiled.textContent).not.toContain('Comentário privado pendente');
    expect(compiled.querySelectorAll('.question-card')).toHaveLength(1);
  });

  it('should publish posts to the API after uploading images', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'test-session-token');
    const fixture = await renderApp();
    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('.topbar-create') as HTMLButtonElement).click();
    fixture.detectChanges();

    const title = compiled.querySelector('.field-label input') as HTMLInputElement;
    title.value = 'Procuro uma bicicleta';
    title.dispatchEvent(new Event('input'));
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

    (compiled.querySelector('.modal-actions .button-primary') as HTMLButtonElement).click();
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
      titulo: 'Procuro uma bicicleta',
      detalhes: 'Uma bicicleta usada em bom estado.',
      localizacao: '',
      imagens: ['https://project.supabase.co/storage/v1/object/public/post-images/posts/test.png'],
    });
    createRequest.flush({
      ...makePost(9),
      titulo: 'Procuro uma bicicleta',
      detalhes: 'Uma bicicleta usada em bom estado.',
      localizacao: '',
      imagens: ['https://project.supabase.co/storage/v1/object/public/post-images/posts/test.png'],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('A tua pergunta foi publicada.');
    expect(compiled.textContent).toContain('Procuro uma bicicleta');
    expect(compiled.querySelectorAll('.question-images img')).toHaveLength(1);
    expect(window.localStorage.getItem('alguem-conhece-mvp-v1')).toBeNull();
  });

  it('should reject unsupported images, more than three images, and totals above 1 MB', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'test-session-token');
    const fixture = await renderApp();
    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('.topbar-create') as HTMLButtonElement).click();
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

  it('should persist comments through the API and let only admins moderate them', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'admin-token');
    window.sessionStorage.setItem('alguem-conhece-role', 'ADMIN');
    const fixture = await renderApp([makePost(1)]);
    const compiled = fixture.nativeElement as HTMLElement;

    (compiled.querySelector('.question-title') as HTMLButtonElement).click();
    fixture.detectChanges();
    const commentsRequest = httpTesting.expectOne('/api/posts/1/comments');
    expect(commentsRequest.request.headers.get('Authorization')).toBe('Bearer admin-token');
    commentsRequest.flush([]);
    await fixture.whenStable();
    fixture.detectChanges();

    const response = compiled.querySelector('.answer-input-wrap textarea') as HTMLTextAreaElement;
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
    (compiled.querySelector('.admin-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    (compiled.querySelector('.approve-button') as HTMLButtonElement).click();
    const approveRequest = httpTesting.expectOne('/api/posts/1/comments/8/approve');
    expect(approveRequest.request.method).toBe('PUT');
    approveRequest.flush({
      id: 8,
      texto: 'Conheço um profissional de confiança.',
      autor: 'Membro da comunidade',
      aprovado: true,
      doUtilizador: true,
      criadaEm: '2026-12-20T14:00:00',
    } satisfies ApiComment);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('1/10');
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
      const response = compiled.querySelector('.answer-input-wrap textarea') as HTMLTextAreaElement;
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
    expect(compiled.querySelector('.answer-input-wrap')).toBeNull();
  });

  it('should keep a failed publication draft and expose the API error', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    const fixture = await renderApp();
    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('.topbar-create') as HTMLButtonElement).click();
    fixture.detectChanges();
    const title = compiled.querySelector('.field-label input') as HTMLInputElement;
    title.value = 'Publicação não enviada';
    title.dispatchEvent(new Event('input'));
    const details = compiled.querySelector('.field-label textarea') as HTMLTextAreaElement;
    details.value = 'Detalhes da publicação.';
    details.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    (compiled.querySelector('.modal-actions .button-primary') as HTMLButtonElement).click();
    const request = httpTesting.expectOne('/api/posts');
    expect(request.request.method).toBe('POST');
    request.flush({ detail: 'Erro de persistência.' }, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(compiled.querySelector('.create-modal')).not.toBeNull();
    expect(compiled.textContent).toContain('Erro de persistência.');
    expect((compiled.querySelector('.field-label input') as HTMLInputElement).value)
      .toBe('Publicação não enviada');
  });

  it('should retain the reward proof flow behind administrator access', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'admin-token');
    window.sessionStorage.setItem('alguem-conhece-role', 'ADMIN');
    const fixture = await renderApp([makePost(1, 10)]);
    const compiled = fixture.nativeElement as HTMLElement;
    (compiled.querySelector('.question-title') as HTMLButtonElement).click();
    fixture.detectChanges();
    httpTesting.expectOne('/api/posts/1/comments').flush(
      Array.from({ length: 10 }, (_, index) => ({
        id: index + 1,
        texto: `Resposta aprovada ${index}`,
        autor: 'Membro da comunidade',
        aprovado: true,
        doUtilizador: true,
        criadaEm: '2026-12-20T14:00:00',
      })) satisfies ApiComment[],
    );
    await fixture.whenStable();
    fixture.detectChanges();
    (compiled.querySelector('.admin-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();

    const fileInput = compiled.querySelector('.proof-upload input') as HTMLInputElement;
    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [new File(['not a PDF receipt'], 'receipt.pdf', { type: 'application/pdf' })],
    });
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(compiled.textContent).toContain('Anexa uma imagem JPG, PNG ou WEBP.');

    Object.defineProperty(fileInput, 'files', {
      configurable: true,
      value: [new File([new Uint8Array([137, 80, 78, 71])], 'payment.png', { type: 'image/png' })],
    });
    fileInput.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise((resolve) => setTimeout(resolve, 20));
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Comprovativo do pagamento externo registado.');
    expect(compiled.textContent).toContain('Recompensa #1 paga');
    expect(window.localStorage.getItem('alguem-conhece-mvp-v1')).toContain('payment.png');
  });
});
