import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AuthPage } from './auth-page';

describe('AuthPage', () => {
  let httpTesting: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AuthPage],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([
          { path: 'login', component: AuthPage, data: { mode: 'login' } },
          { path: 'cadastro', component: AuthPage, data: { mode: 'cadastro' } },
        ]),
      ],
    }).compileComponents();
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => httpTesting.verify());

  it('creates an account and shows a confirmation on the login page', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cadastro', AuthPage);
    const page = harness.routeNativeElement!;
    const setValue = (selector: string, value: string) => {
      const input = page.querySelector<HTMLInputElement>(selector)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    };

    setValue('input[name="username"]', 'Maria_Luanda');
    setValue('input[name="phone"]', '923456789');
    setValue('input[name="password"]', 'password');
    setValue('input[name="confirmPassword"]', 'password');
    harness.detectChanges();
    page.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    harness.detectChanges();

    const request = httpTesting.expectOne('/api/auth/cadastrar');
    expect(request.request.body).toEqual({ numeroTelefone: '923456789', senha: 'password', nomeUtilizador: 'maria_luanda' });
    request.flush({ id: 1, numeroDoTelefone: '923456789' }, { status: 201, statusText: 'Created' });
    await harness.fixture.whenStable();
    harness.detectChanges();

    expect(TestBed.inject(Router).url).toContain('/login?registered=true');
    expect(harness.routeNativeElement?.textContent).toContain('Conta criada com sucesso.');
    expect((harness.routeNativeElement?.querySelector<HTMLInputElement>('input[name="phone"]'))?.value)
      .toBe('923456789');
  });
});
