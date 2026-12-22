import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';
import { AdminPage } from './admin-page';

describe('AdminPage', () => {
  beforeEach(async () => {
    window.sessionStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AdminPage],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  it('sends non-admins back to the home page', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AdminPage);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(navigate).toHaveBeenCalledWith(['/']);
  });

  it('lets the admin remove an ad image', async () => {
    window.sessionStorage.setItem('alguem-conhece-token', 'admin-token');
    window.sessionStorage.setItem('alguem-conhece-role', 'ADMIN');
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminPage);
    fixture.detectChanges();
    http.expectOne('/api/ads').flush({ direita: '/a.png' });
    await fixture.whenStable();
    fixture.detectChanges();
    http.expectOne('/api/posts/comments/pending').flush([]);
    http.expectOne('/api/ads/stats').flush([]);
    http.expectOne('/api/posts').flush([]);
    http.expectOne('/api/posts/pending').flush([]);
    http.expectOne('/api/posts/reports').flush([]);
    const page = fixture.nativeElement as HTMLElement;

    Array.from(page.querySelectorAll('nav button')).find((b) => b.textContent?.trim() === 'Publicidade')!
      .dispatchEvent(new Event('click'));
    fixture.detectChanges();

    (page.querySelector('[data-slot="direita"] .remove') as HTMLButtonElement).click();
    const request = http.expectOne('/api/ads/direita');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
    await fixture.whenStable();
    http.expectOne('/api/ads/stats').flush([]);
    fixture.detectChanges();

    expect(page.querySelector('[data-slot="direita"] img')).toBeNull();
    expect(page.textContent).toContain('Anúncio removido.');
  });
});
