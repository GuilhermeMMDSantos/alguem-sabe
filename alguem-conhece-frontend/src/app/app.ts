import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { afterNextRender, Component, computed, inject, PLATFORM_ID, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';

type FeedView = 'Explorar' | 'Guardados';

const maxPostImages = 3;
const maxPostImageSizeBytes = 1024 * 1024;
const supportedPostImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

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
  images: string[];
  votes: number;
  answerCount: number;
  approvedAnswerCount: number;
  answers: Answer[];
}

interface PublicacaoResponse {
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

interface ComentarioResponse {
  id: number;
  texto: string;
  autor: string;
  aprovado: boolean;
  doUtilizador: boolean;
  criadaEm: string;
}

interface StoredFeedState {
  savedQuestionIds?: string[];
  votedQuestionIds?: string[];
  voteCounts?: Record<string, number>;
  paymentProofs?: PaymentProof[];
}

interface DraftImage {
  file: File;
  dataUrl: string;
  fileName: string;
  contentType: string;
  sizeBytes: number;
}

interface SignedImageUploadResponse {
  path: string;
  uploadUrl: string;
  publicUrl: string;
}

interface SignedImageUploadsResponse {
  publishKey: string;
  uploads: SignedImageUploadResponse[];
}

const feedColors = ['lilac', 'blue', 'yellow', 'mint', 'peach', 'rose'];

interface PaymentProof {
  milestone: number;
  fileName: string;
  imageData: string;
  submittedAt: string;
}

@Component({
  imports: [FormsModule, RouterLink],
  selector: 'app-home',
  templateUrl: './app.html',
})
export class App {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly storageKey = 'alguem-conhece-mvp-v1';

  protected readonly authenticated = signal(false);
  protected readonly questions = signal<Question[]>([]);
  protected readonly activeView = signal<FeedView>('Explorar');
  protected readonly underFiveResponsesOnly = signal(false);
  protected readonly searchTerm = signal('');
  protected readonly expandedQuestionId = signal<string | null>(null);
  protected readonly savedQuestionIds = signal<string[]>([]);
  protected readonly votedQuestionIds = signal<string[]>([]);
  protected readonly voteCounts = signal<Record<string, number>>({});
  protected readonly loadingCommentIds = signal<string[]>([]);
  protected readonly loadedCommentIds = signal<string[]>([]);
  protected readonly commentErrors = signal<Record<string, string>>({});
  protected readonly isLoadingPosts = signal(true);
  protected readonly postsError = signal('');
  protected readonly adminMode = signal(false);
  protected readonly isCreateOpen = signal(false);
  protected readonly isMobileMenuOpen = signal(false);
  protected readonly toastMessage = signal('');
  protected readonly draftTitle = signal('');
  protected readonly draftBody = signal('');
  protected readonly draftLocation = signal('');
  protected readonly draftImages = signal<DraftImage[]>([]);
  protected readonly isReadingDraftImages = signal(false);
  protected readonly isUploadingDraftImages = signal(false);
  protected readonly isPublishingQuestion = signal(false);
  protected readonly draftImageError = signal('');
  protected readonly draftPostError = signal('');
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
        const matchesAnswerLimit = !this.underFiveResponsesOnly() || question.answerCount < 5;
        return matchesTerm && matchesSaved && matchesAnswerLimit;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  });

  constructor() {
    afterNextRender(() => {
      this.authenticated.set(Boolean(window.sessionStorage.getItem('alguem-conhece-token')));
      this.restoreFromStorage();
      this.loadQuestions();
    });
  }

  protected setView(view: FeedView): void {
    this.activeView.set(view);
    this.isMobileMenuOpen.set(false);
  }

  protected toggleUnderFiveResponses(): void {
    this.underFiveResponsesOnly.update((enabled) => !enabled);
  }

  protected toggleQuestion(questionId: string): void {
    if (!this.isAuthenticated()) {
      void this.router.navigate(['/login']);
      return;
    }
    if (this.expandedQuestionId() === questionId) {
      this.expandedQuestionId.set(null);
      return;
    }
    this.expandedQuestionId.set(questionId);
    if (!this.loadedCommentIds().includes(questionId)) this.loadComments(questionId);
  }

  protected isAuthenticated(): boolean {
    return isPlatformBrowser(this.platformId) && this.authenticated();
  }

  protected logout(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    window.sessionStorage.removeItem('alguem-conhece-token');
    window.sessionStorage.removeItem('alguem-conhece-role');
    this.authenticated.set(false);
    this.adminMode.set(false);
    this.expandedQuestionId.set(null);
    this.loadedCommentIds.set([]);
    this.loadingCommentIds.set([]);
    this.commentErrors.set({});
    this.answerDrafts.set({});
    this.questions.update((questions) =>
      questions.map((question) => ({ ...question, answers: [] })),
    );
    this.isCreateOpen.set(false);
    this.draftTitle.set('');
    this.draftBody.set('');
    this.draftLocation.set('');
    this.draftImages.set([]);
    this.draftImageError.set('');
    this.draftPostError.set('');
    this.showToast('Sessão terminada.');
  }

  protected isAdmin(): boolean {
    return this.isAuthenticated()
      && window.sessionStorage.getItem('alguem-conhece-role') === 'ADMIN';
  }

  protected isLoadingComments(questionId: string): boolean {
    return this.loadingCommentIds().includes(questionId);
  }

  protected commentError(questionId: string): string {
    return this.commentErrors()[questionId] ?? '';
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
    const updatedVotes = this.questions().find((item) => item.id === questionId)?.votes
      ?? this.voteCounts()[questionId]
      ?? 0;
    this.voteCounts.update((counts) => ({
      ...counts,
      [questionId]: updatedVotes + (voted ? -1 : 1),
    }));
    this.questions.update((items) =>
      items.map((item) => item.id === questionId
        ? { ...item, votes: updatedVotes + (voted ? -1 : 1) }
        : item),
    );
    this.persist();
  }

  protected answerText(questionId: string): string {
    return this.answerDrafts()[questionId] ?? '';
  }

  protected setAnswerText(questionId: string, value: string): void {
    this.answerDrafts.update((drafts) => ({ ...drafts, [questionId]: value }));
  }

  protected async submitAnswer(question: Question): Promise<void> {
    if (!this.isAuthenticated()) {
      void this.router.navigate(['/login']);
      return;
    }
    const body = this.answerText(question.id).trim();
    if (!body) return;
    if (question.answerCount >= 5) {
      this.showToast('Esta publicação já atingiu o limite de 5 respostas.');
      return;
    }

    try {
      const comment = await firstValueFrom(
        this.http.post<ComentarioResponse>(
          `/api/posts/${question.id}/comments`,
          { texto: body },
          { headers: this.authHeaders() },
        ),
      );
      this.questions.update((items) =>
        items.map((item) => item.id === question.id
          ? {
              ...item,
              answerCount: item.answerCount + 1,
              answers: [...item.answers, this.toAnswer(comment)],
            }
          : item),
      );
      this.answerDrafts.update((drafts) => ({ ...drafts, [question.id]: '' }));
      this.showToast('Resposta enviada para aprovação da equipa.');
    } catch (error) {
      this.showToast(this.getRequestError(error, 'Não foi possível enviar a resposta.'));
    }
  }

  protected async approveAnswer(questionId: string, answerId: string): Promise<void> {
    try {
      const comment = await firstValueFrom(
        this.http.put<ComentarioResponse>(
          `/api/posts/${questionId}/comments/${answerId}/approve`,
          {},
          { headers: this.authHeaders() },
        ),
      );
      this.updateComment(questionId, comment);
      this.showToast('Resposta aprovada e publicada.');
    } catch (error) {
      this.showToast(this.getRequestError(error, 'Não foi possível aprovar a resposta.'));
    }
  }

  protected async rejectAnswer(questionId: string, answerId: string): Promise<void> {
    try {
      await firstValueFrom(
        this.http.delete<void>(
          `/api/posts/${questionId}/comments/${answerId}`,
          { headers: this.authHeaders() },
        ),
      );
      this.questions.update((items) =>
        items.map((question) => {
          if (question.id !== questionId) return question;
          const removedAnswer = question.answers.find((answer) => answer.id === answerId);
          return {
            ...question,
            answerCount: Math.max(0, question.answerCount - 1),
            approvedAnswerCount: Math.max(
              0,
              question.approvedAnswerCount - Number(removedAnswer?.approved ?? false),
            ),
            answers: question.answers.filter((answer) => answer.id !== answerId),
          };
        }),
      );
      this.showToast('Resposta removida da fila de moderação.');
    } catch (error) {
      this.showToast(this.getRequestError(error, 'Não foi possível remover a resposta.'));
    }
  }

  protected openCreate(): void {
    if (!this.isAuthenticated()) {
      void this.router.navigate(['/login']);
      return;
    }
    this.isCreateOpen.set(true);
  }

  protected closeCreate(): void {
    if (this.isPublishingQuestion()) return;
    this.isCreateOpen.set(false);
  }

  protected async addDraftImages(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.draftImageError.set('');
    if (files.length === 0) return;

    if (this.draftImages().length + files.length > maxPostImages) {
      this.draftImageError.set('Podes anexar no máximo 3 imagens por publicação.');
      return;
    }

    if (files.some((file) => !supportedPostImageTypes.includes(file.type))) {
      this.draftImageError.set('Anexa imagens JPG, PNG ou WEBP.');
      return;
    }

    const currentSize = this.draftImages().reduce((total, image) => total + image.sizeBytes, 0);
    const selectedSize = files.reduce((total, file) => total + file.size, 0);
    if (currentSize + selectedSize > maxPostImageSizeBytes) {
      this.draftImageError.set('As imagens não podem ultrapassar 1 MB no total.');
      return;
    }

    this.isReadingDraftImages.set(true);
    try {
      const newImages = await Promise.all(
        files.map(async (file) => ({
          file,
          dataUrl: await this.readImageAsDataUrl(file),
          fileName: file.name,
          contentType: file.type,
          sizeBytes: file.size,
        })),
      );
      this.draftImages.update((images) => [...images, ...newImages]);
    } catch {
      this.draftImageError.set('Não foi possível carregar as imagens. Tenta novamente.');
    } finally {
      this.isReadingDraftImages.set(false);
    }
  }

  protected removeDraftImage(index: number): void {
    if (this.isPublishingQuestion()) return;
    this.draftImages.update((images) => images.filter((_, imageIndex) => imageIndex !== index));
    this.draftImageError.set('');
  }

  protected async createQuestion(): Promise<void> {
    const title = this.draftTitle().trim();
    const body = this.draftBody().trim();
    if (
      !this.isAuthenticated()
      || !title
      || !body
      || this.isReadingDraftImages()
      || this.isPublishingQuestion()
    ) {
      if (!this.isAuthenticated()) void this.router.navigate(['/login']);
      return;
    }

    this.isPublishingQuestion.set(true);
    this.draftImageError.set('');
    this.draftPostError.set('');
    try {
      let imageUrls: string[] = [];
      const selectedImages = this.draftImages();
      if (selectedImages.length > 0) {
        this.isUploadingDraftImages.set(true);
        try {
          const sessionToken = window.sessionStorage.getItem('alguem-conhece-token');
          if (!sessionToken) throw new Error('A tua sessão expirou. Inicia sessão novamente.');
          const signedUploads = await firstValueFrom(
            this.http.post<SignedImageUploadsResponse>(
              '/api/storage/post-images/upload-urls',
              {
                images: selectedImages.map(({ contentType, sizeBytes }) => ({ contentType, sizeBytes })),
              },
              { headers: { Authorization: `Bearer ${sessionToken}` } },
            ),
          );
          if (
            !signedUploads.publishKey
            || signedUploads.uploads.length !== selectedImages.length
            || signedUploads.uploads.some((upload) => !upload.uploadUrl || !upload.publicUrl)
          ) {
            throw new Error('O servidor devolveu dados incompletos para o upload.');
          }

          imageUrls = [];
          for (let index = 0; index < selectedImages.length; index += 1) {
            const image = selectedImages[index];
            const upload = signedUploads.uploads[index];
            await firstValueFrom(
              this.http.put(upload.uploadUrl, image.file, {
                headers: {
                  apikey: signedUploads.publishKey,
                  'cache-control': 'max-age=3600',
                  'content-type': image.contentType,
                  'x-upsert': 'false',
                },
                responseType: 'text',
              }),
            );
            imageUrls.push(upload.publicUrl);
          }
        } catch (error) {
          this.draftImageError.set(this.getDraftImageUploadError(error));
          return;
        } finally {
          this.isUploadingDraftImages.set(false);
        }
      }

      const post = await firstValueFrom(
        this.http.post<PublicacaoResponse>(
          '/api/posts',
          {
            titulo: title,
            detalhes: body,
            localizacao: this.draftLocation().trim(),
            imagens: imageUrls,
          },
          { headers: this.authHeaders() },
        ),
      );
      const question = this.toQuestion(post);
      this.questions.update((items) => [question, ...items]);
      this.voteCounts.update((counts) => ({ ...counts, [question.id]: question.votes }));
      this.loadedCommentIds.update((ids) => [...ids, question.id]);

      this.activeView.set('Explorar');
      this.expandedQuestionId.set(question.id);
      this.draftTitle.set('');
      this.draftBody.set('');
      this.draftLocation.set('');
      this.draftImages.set([]);
      this.draftImageError.set('');
      this.draftPostError.set('');
      this.isCreateOpen.set(false);
      this.showToast('A tua pergunta foi publicada.');
    } catch (error) {
      this.draftPostError.set(this.getRequestError(error, 'Não foi possível publicar a pergunta.'));
    } finally {
      this.isPublishingQuestion.set(false);
      this.isUploadingDraftImages.set(false);
    }
  }

  protected toggleAdminMode(): void {
    if (!this.isAdmin()) return;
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
    return question.approvedAnswerCount;
  }

  private restoreFromStorage(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    const saved = window.localStorage.getItem(this.storageKey);
    if (!saved) return;

    try {
      const state = JSON.parse(saved) as StoredFeedState;
      if (Array.isArray(state.savedQuestionIds)) this.savedQuestionIds.set(state.savedQuestionIds);
      if (Array.isArray(state.votedQuestionIds)) this.votedQuestionIds.set(state.votedQuestionIds);
      if (state.voteCounts && typeof state.voteCounts === 'object') {
        this.voteCounts.set(state.voteCounts);
      }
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
          savedQuestionIds: this.savedQuestionIds(),
          votedQuestionIds: this.votedQuestionIds(),
          voteCounts: this.voteCounts(),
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

  protected loadQuestions(): void {
    this.isLoadingPosts.set(true);
    this.postsError.set('');
    this.http.get<PublicacaoResponse[]>('/api/posts').subscribe({
      next: (posts) => {
        this.questions.set(posts.map((post) => this.toQuestion(post)));
        this.isLoadingPosts.set(false);
      },
      error: (error: unknown) => {
        this.isLoadingPosts.set(false);
        this.postsError.set(this.getRequestError(error, 'Não foi possível carregar as publicações.'));
      },
    });
  }

  protected loadComments(questionId: string): void {
    if (!this.isAuthenticated() || this.loadingCommentIds().includes(questionId)) return;
    const headers = this.authHeaders();
    this.loadingCommentIds.update((ids) => [...ids, questionId]);
    this.commentErrors.update((errors) => ({ ...errors, [questionId]: '' }));
    this.http.get<ComentarioResponse[]>(
      `/api/posts/${questionId}/comments`,
      { headers },
    ).subscribe({
      next: (comments) => {
        this.questions.update((items) =>
          items.map((question) => question.id === questionId
            ? {
                ...question,
                answers: comments.map((comment) => this.toAnswer(comment)),
                approvedAnswerCount: comments.filter((comment) => comment.aprovado).length,
              }
            : question),
        );
        this.loadedCommentIds.update((ids) => [...ids, questionId]);
        this.loadingCommentIds.update((ids) => ids.filter((id) => id !== questionId));
      },
      error: (error: unknown) => {
        this.commentErrors.update((errors) => ({
          ...errors,
          [questionId]: this.getRequestError(error, 'Não foi possível carregar as respostas.'),
        }));
        this.loadingCommentIds.update((ids) => ids.filter((id) => id !== questionId));
      },
    });
  }

  private toQuestion(post: PublicacaoResponse): Question {
    const createdAt = Date.parse(post.criadaEm);
    const id = String(post.id);
    return {
      id,
      title: post.titulo,
      body: post.detalhes,
      location: post.localizacao ?? '',
      author: 'Membro da comunidade',
      initials: 'MC',
      color: feedColors[post.id % feedColors.length],
      time: this.relativeTime(createdAt),
      createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
      images: Array.isArray(post.imagens) ? post.imagens : [],
      votes: this.voteCounts()[id] ?? 0,
      answerCount: post.totalComentarios,
      approvedAnswerCount: post.comentariosAprovados,
      answers: [],
    };
  }

  private toAnswer(comment: ComentarioResponse): Answer {
    const createdAt = Date.parse(comment.criadaEm);
    return {
      id: String(comment.id),
      author: comment.doUtilizador ? 'Tu' : comment.autor,
      initials: comment.doUtilizador ? 'TU' : 'MC',
      color: comment.doUtilizador ? 'blue' : 'mint',
      body: comment.texto,
      time: this.relativeTime(createdAt),
      approved: comment.aprovado,
    };
  }

  private relativeTime(timestamp: number): string {
    if (!Number.isFinite(timestamp)) return 'agora';
    const elapsedMinutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60_000));
    if (elapsedMinutes < 1) return 'agora';
    if (elapsedMinutes < 60) return `há ${elapsedMinutes} min`;
    const elapsedHours = Math.floor(elapsedMinutes / 60);
    if (elapsedHours < 24) return `há ${elapsedHours} h`;
    const elapsedDays = Math.floor(elapsedHours / 24);
    return `há ${elapsedDays} d`;
  }

  private updateComment(questionId: string, comment: ComentarioResponse): void {
    this.questions.update((items) =>
      items.map((question) => {
        if (question.id !== questionId) return question;
        const previous = question.answers.find((answer) => answer.id === String(comment.id));
        return {
          ...question,
          approvedAnswerCount: question.approvedAnswerCount + Number(!previous?.approved && comment.aprovado),
          answers: question.answers.map((answer) =>
            answer.id === String(comment.id) ? this.toAnswer(comment) : answer,
          ),
        };
      }),
    );
  }

  private authHeaders(): { Authorization: string } {
    const token = isPlatformBrowser(this.platformId)
      ? window.sessionStorage.getItem('alguem-conhece-token')
      : null;
    if (!token) throw new Error('Inicia sessão para continuar.');
    return { Authorization: `Bearer ${token}` };
  }

  private getRequestError(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) {
      return error instanceof Error ? error.message : fallback;
    }
    if (error.status === 0) return 'Não foi possível contactar o servidor. Tenta novamente.';
    if (error.status === 401) {
      return 'A tua sessão expirou. Inicia sessão novamente.';
    }
    const response = error.error as { erro?: string; detail?: string } | null;
    return response?.erro ?? response?.detail ?? fallback;
  }

  private readImageAsDataUrl(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          resolve(reader.result);
        } else {
          reject(new Error('O ficheiro não produziu uma imagem legível.'));
        }
      };
      reader.onerror = () => reject(reader.error ?? new Error('Não foi possível ler o ficheiro.'));
      reader.readAsDataURL(file);
    });
  }

  private getDraftImageUploadError(error: unknown): string {
    if (error instanceof HttpErrorResponse) {
      if (error.status === 401 || error.status === 403) {
        return 'A tua sessão expirou. Inicia sessão novamente para enviar imagens.';
      }
      if (error.status === 0) {
        return 'Não foi possível contactar o servidor ou o Supabase. Tenta novamente.';
      }
      const response = error.error as { erro?: string } | null;
      return response?.erro ?? 'Não foi possível enviar as imagens. Tenta novamente.';
    }
    return error instanceof Error
      ? error.message
      : 'Não foi possível preparar o envio das imagens. Tenta novamente.';
  }

  private showToast(message: string): void {
    this.toastMessage.set(message);
    setTimeout(() => {
      if (this.toastMessage() === message) this.toastMessage.set('');
    }, 3200);
  }
}
