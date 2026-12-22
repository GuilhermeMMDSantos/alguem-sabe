import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ProfilePage } from './profile-page';

describe('ProfilePage', () => {
  it('lists posts, commented posts, comments and receipts', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'user-token');
    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();
    const post = (id: number, detalhes: string) => ({ id, detalhes, criadaEm: '2026-12-20T10:00:00', totalComentarios: 1 });
    http.expectOne('/api/posts').flush([post(1, 'Meu post'), post(2, 'Post de outro')]);
    http.expectOne('/api/posts/mine').flush([post(1, 'Meu post')]);
    http.expectOne('/api/posts/mine/comments').flush([
      { id: 5, texto: 'Meu comentário', criadaEm: '2026-12-21T10:00:00', publicacaoId: 2, tituloPublicacao: 'Post de outro' },
    ]);
    http.expectOne('/api/receipts/mine').flush([
      { id: 9, marco: 1, imagem: 'data:image/png;base64,AAAA', criadaEm: '2026-12-21T10:00:00' },
    ]);
    await fixture.whenStable();
    fixture.detectChanges();
    const page = fixture.nativeElement as HTMLElement;
    const show = (tab: string) => {
      (page.querySelector(`[data-tab="${tab}"]`) as HTMLButtonElement).click();
      fixture.detectChanges();
      return page.querySelector('main')!.textContent;
    };

    expect(show('posts')).toContain('Meu post');
    expect(show('commented')).toContain('Post de outro');
    expect(show('comments')).toContain('Meu comentário');
    show('receipts');
    expect(page.querySelector('figure img')).not.toBeNull();
    http.verify();
  });
});
