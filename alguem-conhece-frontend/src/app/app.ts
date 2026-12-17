import { isPlatformBrowser } from '@angular/common';
import { afterNextRender, Component, computed, inject, PLATFORM_ID, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

type Category = 'Serviços' | 'Produtos' | 'Tecnologia' | 'Casa' | 'Saúde' | 'Educação' | 'Transporte';
type FeedView = 'Em destaque' | 'Recentes' | 'Sem resposta' | 'Guardados';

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
  category: Category;
  title: string;
  body: string;
  location: string;
  author: string;
  initials: string;
  color: string;
  time: string;
  votes: number;
  answers: Answer[];
}

interface PaymentProof {
  milestone: number;
  fileName: string;
  imageData: string;
  submittedAt: string;
}

const starterQuestions: Question[] = [
  {
    id: 'q-1',
    category: 'Serviços',
    title: 'Alguém conhece um bom técnico de ar condicionado em Luanda?',
    body: 'O meu AC deixou de arrefecer e procuro alguém de confiança para fazer uma avaliação e possível reparação. Se tiverem uma recomendação, agradeço também o contacto e uma ideia dos preços.',
    location: 'Luanda · Maianga',
    author: 'Catarina M.',
    initials: 'CM',
    color: 'lilac',
    time: 'há 12 min',
    votes: 18,
    answers: [
      { id: 'a-1', author: 'Paulo K.', initials: 'PK', color: 'mint', body: 'Recomendo a ClimaTech, na Maianga. Resolveram o meu problema no mesmo dia e deram garantia do serviço.', time: 'há 8 min', approved: true },
      { id: 'a-2', author: 'Ana B.', initials: 'AB', color: 'peach', body: 'Também podes falar com o senhor Mateus: +244 923 000 321. Foi pontual e fez um bom trabalho.', time: 'há 4 min', approved: true },
    ],
  },
  {
    id: 'q-2',
    category: 'Produtos',
    title: 'Onde encontrar painéis solares pequenos para apartamento?',
    body: 'Estou à procura de um kit compacto para alimentar o router, algumas luzes e carregar telemóveis. Alguém já comprou um aqui em Angola e pode partilhar a experiência?',
    location: 'Luanda · Talatona',
    author: 'Nelson J.',
    initials: 'NJ',
    color: 'blue',
    time: 'há 38 min',
    votes: 12,
    answers: [
      { id: 'a-3', author: 'Marta L.', initials: 'ML', color: 'rose', body: 'A SolStore tem kits de 300W. Comprei o meu há seis meses e continua a funcionar muito bem.', time: 'há 21 min', approved: true },
    ],
  },
  {
    id: 'q-3',
    category: 'Tecnologia',
    title: 'Preciso de uma gráfica que imprima pequenas quantidades de etiquetas',
    body: 'É para embalagens de um pequeno negócio. Procuro boa qualidade, mas não preciso de milhares de unidades. Conhecem alguma gráfica que aceite encomendas pequenas?',
    location: 'Benguela',
    author: 'Júlia P.',
    initials: 'JP',
    color: 'yellow',
    time: 'há 1 h',
    votes: 9,
    answers: [],
  },
  {
    id: 'q-4',
    category: 'Casa',
    title: 'Recomendação de canalizador disponível ao fim de semana',
    body: 'Tenho uma fuga de água na cozinha e precisava de alguém de confiança que consiga passar este sábado. Agradeço recomendações na zona do Kilamba.',
    location: 'Luanda · Kilamba',
    author: 'André F.',
    initials: 'AF',
    color: 'mint',
    time: 'há 2 h',
    votes: 7,
    answers: [
      { id: 'a-4', author: 'Manuel T.', initials: 'MT', color: 'peach', body: 'Posso ajudar. Trabalho na zona do Kilamba e tenho disponibilidade sábado de manhã. Envia mensagem para combinarmos.', time: 'há 1 h', approved: true },
    ],
  },
];

const categories: Category[] = ['Serviços', 'Produtos', 'Tecnologia', 'Casa', 'Saúde', 'Educação', 'Transporte'];

@Component({
  imports: [FormsModule],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly storageKey = 'alguem-conhece-mvp-v1';

  protected readonly categories = categories;
  protected readonly questions = signal<Question[]>(starterQuestions);
  protected readonly activeCategory = signal<Category | 'Todas'>('Todas');
  protected readonly activeView = signal<FeedView>('Em destaque');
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
  protected readonly draftCategory = signal<Category>('Serviços');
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
  protected readonly approvedAnswerTotal = computed(() =>
    this.questions().reduce(
      (total, question) => total + question.answers.filter((answer) => answer.approved).length,
      0,
    ),
  );
  protected readonly rewardProgress = computed(() => {
    const contributions = this.approvedContributions();
    return contributions > 0 && contributions % 10 === 0 ? 10 : contributions % 10;
  });
  protected readonly rewardsUnlocked = computed(() => Math.floor(this.approvedContributions() / 10));
  protected readonly isCommunityMember = signal(false);
  protected readonly visibleQuestions = computed(() => {
    const category = this.activeCategory();
    const view = this.activeView();
    const term = this.searchTerm().trim().toLocaleLowerCase('pt');
    let result = this.questions().filter((question) => {
      const hasVisibleAnswer = question.answers.some((answer) => answer.approved);
      const matchesCategory = category === 'Todas' || question.category === category;
      const matchesTerm =
        !term ||
        `${question.title} ${question.body} ${question.location} ${question.category}`
          .toLocaleLowerCase('pt')
          .includes(term);
      const matchesView =
        (view !== 'Sem resposta' || !hasVisibleAnswer) &&
        (view !== 'Guardados' || this.savedQuestionIds().includes(question.id));
      return matchesCategory && matchesTerm && matchesView;
    });

    if (view === 'Em destaque') {
      result = [...result].sort((a, b) => b.votes + b.answers.length * 3 - (a.votes + a.answers.length * 3));
    }

    return result;
  });

  constructor() {
    afterNextRender(() => this.restoreFromStorage());
  }

  protected setCategory(category: Category | 'Todas'): void {
    this.activeCategory.set(category);
    this.isMobileMenuOpen.set(false);
  }

  protected setView(view: FeedView): void {
    this.activeView.set(view);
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
    if (question.answers.length >= 10) {
      this.showToast('Esta publicação já atingiu o limite de 10 respostas.');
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
      category: this.draftCategory(),
      title,
      body,
      location: this.draftLocation().trim() || 'Angola',
      author: 'Tu',
      initials: 'TU',
      color: 'blue',
      time: 'agora',
      votes: 1,
      answers: [],
    };
    this.questions.update((items) => [question, ...items]);
    this.activeCategory.set('Todas');
    this.activeView.set('Recentes');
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

  protected toggleCommunityMembership(): void {
    this.isCommunityMember.update((joined) => !joined);
    this.showToast(this.isCommunityMember() ? 'Já fazes parte desta comunidade!' : 'Saíste da comunidade.');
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

  protected categoryIcon(category: Category): string {
    const icons: Record<Category, string> = {
      'Serviços': '✳',
      'Produtos': '◇',
      'Tecnologia': '⌘',
      'Casa': '⌂',
      'Saúde': '＋',
      'Educação': '▤',
      'Transporte': '↗',
    };
    return icons[category];
  }

  private restoreFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const saved = window.localStorage.getItem(this.storageKey);
    if (!saved) return;

    try {
      const state = JSON.parse(saved) as {
        questions?: Question[];
        savedQuestionIds?: string[];
        votedQuestionIds?: string[];
        paymentProofs?: PaymentProof[];
      };
      if (Array.isArray(state.questions)) this.questions.set(state.questions);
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
