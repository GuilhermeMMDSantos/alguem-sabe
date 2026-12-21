import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [provideRouter([])],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should explain that the community helps find products and services', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.welcome-banner h1')?.textContent).toContain('Existe sempre alguém que conhece');
    expect(compiled.querySelector('.welcome-banner')?.textContent).toContain('produtos e serviços');
    expect(compiled.querySelector('.welcome-button')).toBeNull();
  });

  it('should keep only the menu in the left sidebar', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const sidebar = fixture.nativeElement.querySelector('.left-sidebar') as HTMLElement;

    expect(sidebar.querySelector('.sidebar-label')?.textContent).toContain('MENU');
    expect(sidebar.querySelector('.left-ad-card')).toBeNull();
    expect(sidebar.querySelector('.sidebar-promo')).toBeNull();
    expect(sidebar.querySelector('.sidebar-footer')).toBeNull();
  });

  it('should not render the community card in the right sidebar', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.community-card')).toBeNull();
  });

  it('should describe the reward as appreciation for helping the community', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const rewardCard = fixture.nativeElement.querySelector('.reward-card') as HTMLElement;

    expect(rewardCard.querySelector('h3')?.textContent).toContain('A tua ajuda');
    expect(rewardCard.querySelector('h3')?.textContent).toContain('faz a diferença.');
    expect(rewardCard.textContent).toContain('500 Kz por cada 10 respostas aprovadas.');
  });

  it('should order posts newest first and filter to fewer than five responses', async () => {
    const makeQuestion = (id: string, createdAt: number, replyCount: number) => ({
      id,
      title: id,
      body: 'Detalhes',
      location: 'Luanda',
      author: 'Pessoa',
      initials: 'P',
      color: 'blue',
      time: 'agora',
      createdAt,
      votes: 0,
      answers: Array.from({ length: replyCount }, (_, index) => ({
        id: `${id}-${index}`,
        author: 'Pessoa',
        initials: 'P',
        color: 'blue',
        body: 'Resposta',
        time: 'agora',
        approved: true,
      })),
    });
    window.localStorage.setItem('alguem-conhece-mvp-v1', JSON.stringify({
      questions: [
        makeQuestion('Mais antiga', 100, 0),
        makeQuestion('Cinco respostas', 200, 5),
        makeQuestion('Mais recente', 300, 4),
      ],
    }));

    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const titles = () =>
      Array.from(compiled.querySelectorAll('.question-title'), (button) => button.textContent?.trim());

    expect(titles()).toEqual(['Mais recente', 'Cinco respostas', 'Mais antiga']);
    (compiled.querySelector('.feed-tabs button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(titles()).toEqual(['Mais recente', 'Mais antiga']);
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

  it('should stop accepting responses when a question reaches five', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;

    for (let index = 0; index < 3; index += 1) {
      const response = compiled.querySelector('.answer-input-wrap textarea') as HTMLTextAreaElement;
      response.value = `Resposta de teste ${index}`;
      response.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      (compiled.querySelector('.button-small') as HTMLButtonElement).click();
      fixture.detectChanges();
    }

    expect(compiled.textContent).toContain('5/5');
    expect(compiled.textContent).toContain('atingiu o limite de 5 respostas');
    expect(compiled.querySelector('.answer-input-wrap')).toBeNull();
  });

  it('should let an administrator register an unlocked external payment with an image', async () => {
    window.localStorage.setItem('alguem-conhece-mvp-v1', JSON.stringify({
      questions: [{
        id: 'reward-question',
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
