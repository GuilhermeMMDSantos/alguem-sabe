import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, Component, computed, inject, PLATFORM_ID, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

type FeedView = 'Explorar' | 'Guardados';

interface Answer {
  id: string;
  author: string;
  initials: string;
  color: string;
  body: string;
  time: string;
  approved: boolean;
}

interface Question {
  id: string;
  title: string;
  body: string;
  location: string;
  author: string;
  initials: string;
  color: string;
  time: string;
  createdAt: number;
  votes: number;
  answers: Answer[];
}

type StoredQuestion = Omit<Question, 'createdAt'> & { createdAt?: number };

interface PaymentProof {
  milestone: number;
  fileName: string;
  imageData: string;
  submittedAt: string;
}

const seedTime = Date.now();
const starterQuestions: Question[] = [
  {
    id: 'q-1',
    title: 'Alguém conhece um bom técnico de ar condicionado em Luanda?',
    body: 'O meu AC deixou de arrefecer e procuro alguém de confiança para fazer uma avaliação e possível reparação. Se tiverem uma recomendação, agradeço também o contacto e uma ideia dos preços.',
    location: 'Luanda · Maianga',
    author: 'Catarina M.',
    initials: 'CM',
    color: 'lilac',
    time: 'há 12 min',
    createdAt: seedTime - 12 * 60_000,
    votes: 18,
    answers: [
      { id: 'a-1', author: 'Paulo K.', initials: 'PK', color: 'mint', body: 'Recomendo a ClimaTech, na Maianga. Resolveram o meu problema no mesmo dia e deram garantia do serviço.', time: 'há 8 min', approved: true },
      { id: 'a-2', author: 'Ana B.', initials: 'AB', color: 'peach', body: 'Também podes falar com o senhor Mateus: +244 923 000 321. Foi pontual e fez um bom trabalho.', time: 'há 4 min', approved: true },
    ],
  },
  {
    id: 'q-2',
    title: 'Onde encontrar painéis solares pequenos para apartamento?',
    body: 'Estou à procura de um kit compacto para alimentar o router, algumas luzes e carregar telemóveis. Alguém já comprou um aqui em Angola e pode partilhar a experiência?',
    location: 'Luanda · Talatona',
    author: 'Nelson J.',
    initials: 'NJ',
    color: 'blue',
    time: 'há 38 min',
    createdAt: seedTime - 38 * 60_000,
    votes: 12,
    answers: [
      { id: 'a-3', author: 'Marta L.', initials: 'ML', color: 'rose', body: 'A SolStore tem kits de 300W. Comprei o meu há seis meses e continua a funcionar muito bem.', time: 'há 21 min', approved: true },
    ],
  },
  {
    id: 'q-3',
    title: 'Preciso de uma gráfica que imprima pequenas quantidades de etiquetas',
    body: 'É para embalagens de um pequeno negócio. Procuro boa qualidade, mas não preciso de milhares de unidades. Conhecem alguma gráfica que aceite encomendas pequenas?',
    location: 'Benguela',
    author: 'Júlia P.',
    initials: 'JP',
    color: 'yellow',
    time: 'há 1 h',
    createdAt: seedTime - 60 * 60_000,
    votes: 9,
    answers: [],
  },
  {
    id: 'q-4',
    title: 'Recomendação de canalizador disponível ao fim de semana',
    body: 'Tenho uma fuga de água na cozinha e precisava de alguém de confiança que consiga passar este sábado. Agradeço recomendações na zona do Kilamba.',
    location: 'Luanda · Kilamba',
    author: 'André F.',
    initials: 'AF',
    color: 'mint',
    time: 'há 2 h',
    createdAt: seedTime - 2 * 60 * 60_000,
    votes: 7,
    answers: [
      { id: 'a-4', author: 'Manuel T.', initials: 'MT', color: 'peach', body: 'Posso ajudar. Trabalho na zona do Kilamba e tenho disponibilidade sábado de manhã. Envia mensagem para combinarmos.', time: 'há 1 h', approved: true },
    ],
  },
];

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-home',
  templateUrl: './app.html',
})
export class App {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly storageKey = 'alguem-conhece-mvp-v1';

  protected readonly questions = signal<Question[]>(starterQuestions);
  protected readonly activeView = signal<FeedView>('Explorar');
  protected readonly underFiveResponsesOnly = signal(false);
  protected readonly searchTerm = signal('');
  protected readonly expandedQuestionId = signal<string | null>('q-1');
  protected readonly savedQuestionIds = signal<string[]>([]);
  protected readonly votedQuestionIds = signal<string[]>([]);
  protected readonly adminMode = signal(false);
  protected readonly isCreateOpen = signal(false);
  protected readonly isMobileMenuOpen = signal(false);
  protected readonly toastMessage = signal('');
  protected readonly draftTitle = signal('');
  protected readonly draftBody = signal('');
  protected readonly draftLocation = signal('');
  protected readonly answerDrafts = signal<Record<string, string>>({});
  protected readonly paymentProofs = signal<PaymentProof[]>([]);
  protected readonly isReceiptUploading = signal(false);

  protected readonly approvedContributions = computed(() =>
    this.questions().reduce(
      (total, question) =>
        total + question.answers.filter((answer) => answer.author === 'Tu' && answer.approved).length,
      0,
    ),
  );
  protected readonly rewardProgress = computed(() => {
    const contributions = this.approvedContributions();
    return contributions > 0 && contributions % 10 === 0 ? 10 : contributions % 10;
  });
  protected readonly rewardsUnlocked = computed(() => Math.floor(this.approvedContributions() / 10));
  protected readonly visibleQuestions = computed(() => {
    const view = this.activeView();
    const term = this.searchTerm().trim().toLocaleLowerCase('pt');
    return this.questions()
      .filter((question) => {
        const matchesTerm =
          !term ||
          `${question.title} ${question.body} ${question.location}`
            .toLocaleLowerCase('pt')
            .includes(term);
        const matchesSaved = view !== 'Guardados' || this.savedQuestionIds().includes(question.id);
        const matchesAnswerLimit = !this.underFiveResponsesOnly() || question.answers.length < 5;
        return matchesTerm && matchesSaved && matchesAnswerLimit;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  });

  constructor() {
    afterNextRender(() => this.restoreFromStorage());
  }

  protected setView(view: FeedView): void {
    this.activeView.set(view);
    this.isMobileMenuOpen.set(false);
  }

  protected toggleUnderFiveResponses(): void {
    this.underFiveResponsesOnly.update((enabled) => !enabled);
  }

  protected toggleQuestion(questionId: string): void {
    this.expandedQuestionId.update((current) => (current === questionId ? null : questionId));
  }

  protected toggleSaved(questionId: string): void {
    this.savedQuestionIds.update((ids) =>
      ids.includes(questionId) ? ids.filter((id) => id !== questionId) : [...ids, questionId],
    );
    this.persist();
    this.showToast(this.savedQuestionIds().includes(questionId) ? 'Pergunta guardada.' : 'Pergunta removida dos guardados.');
  }

  protected toggleVote(questionId: string): void {
    const voted = this.votedQuestionIds().includes(questionId);
    this.votedQuestionIds.update((ids) =>
      voted ? ids.filter((id) => id !== questionId) : [...ids, questionId],
    );
    this.questions.update((items) =>
      items.map((item) => item.id === questionId ? { ...item, votes: item.votes + (voted ? -1 : 1) } : item),
    );
    this.persist();
  }

  protected answerText(questionId: string): string {
    return this.answerDrafts()[questionId] ?? '';
  }

  protected setAnswerText(questionId: string, value: string): void {
    this.answerDrafts.update((drafts) => ({ ...drafts, [questionId]: value }));
  }

  protected submitAnswer(question: Question): void {
    const body = this.answerText(question.id).trim();
    if (!body) return;
    if (question.answers.length >= 5) {
      this.showToast('Esta publicação já atingiu o limite de 5 respostas.');
      return;
    }

    const answer: Answer = {
      id: `a-${Date.now()}`,
      author: 'Tu',
      initials: 'TU',
      color: 'blue',
      body,
      time: 'agora',
      approved: false,
    };

    this.questions.update((items) =>
      items.map((item) => item.id === question.id ? { ...item, answers: [...item.answers, answer] } : item),
    );
    this.answerDrafts.update((drafts) => ({ ...drafts, [question.id]: '' }));
    this.persist();
    this.showToast('Resposta enviada para aprovação da equipa.');
  }

  protected approveAnswer(questionId: string, answerId: string): void {
    this.questions.update((items) =>
      items.map((question) =>
        question.id === questionId
          ? {
              ...question,
              answers: question.answers.map((answer) =>
                answer.id === answerId ? { ...answer, approved: true } : answer,
              ),
            }
          : question,
      ),
    );
    this.persist();
    this.showToast('Resposta aprovada e publicada.');
  }

  protected rejectAnswer(questionId: string, answerId: string): void {
    this.questions.update((items) =>
      items.map((question) =>
        question.id === questionId
          ? { ...question, answers: question.answers.filter((answer) => answer.id !== answerId) }
          : question,
      ),
    );
    this.persist();
    this.showToast('Resposta removida da fila de moderação.');
  }

  protected openCreate(): void {
    this.isCreateOpen.set(true);
  }

  protected closeCreate(): void {
    this.isCreateOpen.set(false);
  }

  protected createQuestion(): void {
    const title = this.draftTitle().trim();
    const body = this.draftBody().trim();
    if (!title || !body) return;

    const question: Question = {
      id: `q-${Date.now()}`,
      title,
      body,
      location: this.draftLocation().trim() || 'Angola',
      author: 'Tu',
      initials: 'TU',
      color: 'blue',
      time: 'agora',
      createdAt: Date.now(),
      votes: 1,
      answers: [],
    };
    this.questions.update((items) => [question, ...items]);
    this.activeView.set('Explorar');
    this.expandedQuestionId.set(question.id);
    this.draftTitle.set('');
    this.draftBody.set('');
    this.draftLocation.set('');
    this.isCreateOpen.set(false);
    this.persist();
    this.showToast('A tua pergunta já está no feed.');
  }

  protected toggleAdminMode(): void {
    this.adminMode.update((enabled) => !enabled);
    this.showToast(this.adminMode() ? 'Modo de moderação activo.' : 'Modo de moderação desactivado.');
  }

  protected submitPaymentProof(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      input.value = '';
      this.showToast('Anexa uma imagem JPG, PNG ou WEBP.');
      return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
      input.value = '';
      this.showToast('A imagem deve ter no máximo 1,5 MB.');
      return;
    }

    if (!this.adminMode() || this.rewardsUnlocked() <= this.paymentProofs().length) {
      input.value = '';
      this.showToast('Não há uma recompensa disponível para registar.');
      return;
    }

    this.isReceiptUploading.set(true);
    const reader = new FileReader();
    reader.onload = () => {
      this.isReceiptUploading.set(false);
      if (typeof reader.result !== 'string') {
        this.showToast('Não foi possível ler a imagem. Tenta novamente.');
        return;
      }

      const proof: PaymentProof = {
        milestone: this.paymentProofs().length + 1,
        fileName: file.name,
        imageData: reader.result,
        submittedAt: new Intl.DateTimeFormat('pt-AO', { dateStyle: 'medium' }).format(new Date()),
      };
      const previousProofs = this.paymentProofs();
      this.paymentProofs.set([...previousProofs, proof]);
      if (!this.persist()) {
        this.paymentProofs.set(previousProofs);
        input.value = '';
        return;
      }
      input.value = '';
      this.showToast('Comprovativo do pagamento externo registado.');
    };
    reader.onerror = () => {
      this.isReceiptUploading.set(false);
      input.value = '';
      this.showToast('Não foi possível ler a imagem. Tenta novamente.');
    };
    reader.readAsDataURL(file);
  }

  protected pendingAnswers(): number {
    return this.questions().reduce(
      (total, question) => total + question.answers.filter((answer) => !answer.approved).length,
      0,
    );
  }

  protected formatVotes(question: Question): number {
    return question.votes;
  }

  protected approvedAnswerCount(question: Question): number {
    return question.answers.filter((answer) => answer.approved).length;
  }

  private restoreFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const saved = window.localStorage.getItem(this.storageKey);
    if (!saved) return;

    try {
      const state = JSON.parse(saved) as {
        questions?: StoredQuestion[];
        savedQuestionIds?: string[];
        votedQuestionIds?: string[];
        paymentProofs?: PaymentProof[];
      };
      if (Array.isArray(state.questions)) {
        const fallbackCreatedAt = Date.now();
        this.questions.set(
          state.questions.map((question, index) => ({
            ...question,
            createdAt:
              typeof question.createdAt === 'number' && Number.isFinite(question.createdAt)
                ? question.createdAt
                : fallbackCreatedAt - index,
          })),
        );
      }
      if (Array.isArray(state.savedQuestionIds)) this.savedQuestionIds.set(state.savedQuestionIds);
      if (Array.isArray(state.votedQuestionIds)) this.votedQuestionIds.set(state.votedQuestionIds);
      if (Array.isArray(state.paymentProofs)) this.paymentProofs.set(state.paymentProofs);
    } catch {
      window.localStorage.removeItem(this.storageKey);
      this.showToast('Os dados guardados estavam inválidos e foram reiniciados.');
    }
  }

  private persist(): boolean {
    if (!isPlatformBrowser(this.platformId)) return false;
    try {
      window.localStorage.setItem(
        this.storageKey,
        JSON.stringify({
          questions: this.questions(),
          savedQuestionIds: this.savedQuestionIds(),
          votedQuestionIds: this.votedQuestionIds(),
          paymentProofs: this.paymentProofs(),
        }),
      );
      return true;
    } catch (error) {
      const message =
        error instanceof DOMException && error.name === 'QuotaExceededError'
          ? 'O armazenamento do navegador está cheio; reduz o tamanho da imagem e tenta novamente.'
          : 'Não foi possível guardar os dados neste navegador.';
      this.showToast(message);
      return false;
    }
  }

  private showToast(message: string): void {
    this.toastMessage.set(message);
    setTimeout(() => {
      if (this.toastMessage() === message) this.toastMessage.set('');
    }, 3200);
  }
}
