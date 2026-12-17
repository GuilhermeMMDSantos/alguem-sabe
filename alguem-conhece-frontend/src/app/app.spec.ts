import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should render title', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('h1')?.textContent).toContain('Alguém conhece');
  });

  it('should publish a response as pending and count it after moderation', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const response = compiled.querySelector('.answer-input-wrap textarea') as HTMLTextAreaElement;
    response.value = 'Conheço um profissional de confiança.';
    response.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    (compiled.querySelector('.button-small') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Resposta enviada para aprovação da equipa.');
    expect(compiled.textContent).not.toContain('Conheço um profissional de confiança.');

    (compiled.querySelector('.admin-toggle') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(compiled.textContent).toContain('A aguardar aprovação');
    (compiled.querySelector('.approve-button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Conheço um profissional de confiança.');
    expect(compiled.textContent).toContain('1/10');
  });

  it('should stop accepting responses when a question reaches ten', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    for (let index = 0; index < 8; index += 1) {
      const response = compiled.querySelector('.answer-input-wrap textarea') as HTMLTextAreaElement;
      response.value = `Resposta de teste ${index}`;
      response.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      (compiled.querySelector('.button-small') as HTMLButtonElement).click();
      fixture.detectChanges();
    }

    expect(compiled.textContent).toContain('10/10');
    expect(compiled.textContent).toContain('atingiu o limite de 10 respostas');
    expect(compiled.querySelector('.answer-input-wrap')).toBeNull();
  });

  it('should let an administrator register an unlocked external payment with an image', async () => {
    window.localStorage.setItem('alguem-conhece-mvp-v1', JSON.stringify({
      questions: [{
        id: 'reward-question',
        category: 'Serviços',
        title: 'Pergunta de teste',
        body: 'Detalhes',
        location: 'Luanda',
        author: 'Tu',
        initials: 'TU',
        color: 'blue',
        time: 'agora',
        votes: 0,
        answers: Array.from({ length: 10 }, (_, index) => ({
          id: `reward-answer-${index}`,
          author: 'Tu',
          initials: 'TU',
          color: 'blue',
          body: 'Resposta aprovada',
          time: 'agora',
          approved: true,
        })),
      }],
    }));

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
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
    await new Promise((resolve) => setTimeout(resolve, 50));
    fixture.detectChanges();

    expect(compiled.textContent).toContain('Comprovativo do pagamento externo registado.');
    expect(compiled.textContent).toContain('Recompensa #1 paga');
    expect(window.localStorage.getItem('alguem-conhece-mvp-v1')).toContain('payment.png');
  });
});
