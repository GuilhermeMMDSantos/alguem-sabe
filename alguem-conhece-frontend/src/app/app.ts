import { isPlatformBrowser, NgTemplateOutlet } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import {
  afterNextRender,
  Component,
  computed,
  DestroyRef,
  HostListener,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { AdSlot } from './ad-slot';
import { AdsService } from './ads.service';
import { CommunityLogo } from './community-logo';
import { ProfilePage } from './profile-page';

type FeedView = 'Explorar' | 'A acompanhar';
type NotificationType = 'NOVO_COMENTARIO' | 'MARCO_COMENTARIOS' | 'PUBLICACAO_REPROVADA' | 'PEDIDO_CONTACTO' | 'CONTACTO_ACEITE';

const draftKey = 'alguem-conhece-draft';
const notificationPollMs = 45_000;

const maxPostImages = 3;
const maxPostImageSizeBytes = 1024 * 1024;
const supportedPostImageTypes = ['image/jpeg', 'image/png', 'image/webp'];

interface Answer {
  id: string;
  name: string;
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
  hasOwnTitle: boolean;
  location: string;
  author: string;
  initials: string;
  color: string;
  time: string;
  createdAt: number;
  images: string[];
  answerCount: number;
  approvedAnswerCount: number;
  answers: Answer[];
  approved: boolean;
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
  aprovada?: boolean;
}

interface ComentarioResponse {
  id: number;
  texto: string;
  autor: string;
  aprovado: boolean;
  doUtilizador: boolean;
  criadaEm: string;
}

interface NotificacaoResponse {
  id: number;
  tipo: NotificationType;
  mensagem: string;
  publicacaoId: number | null;
  lida: boolean;
  criadaEm: string;
}

interface AppNotification {
  id: number;
  type: NotificationType;
  message: string;
  postId: string | null;
  read: boolean;
  time: string;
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

@Component({
  imports: [NgTemplateOutlet, FormsModule, RouterLink, CommunityLogo, AdSlot, ProfilePage],
  selector: 'app-home',
  templateUrl: './app.html',
})
export class App {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly ads = inject(AdsService);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private pendingOpenPost: string | null = null;
  private notificationTimer: ReturnType<typeof setInterval> | null = null;

  protected readonly authenticated = signal(false);
  protected readonly questions = signal<Question[]>([]);
  protected readonly activeView = signal<FeedView>('Explorar');
  protected readonly underFiveResponsesOnly = signal(false);
  protected readonly searchTerm = signal('');
  protected readonly expandedQuestionId = signal<string | null>(null);
  protected readonly loadingCommentIds = signal<string[]>([]);
  protected readonly loadedCommentIds = signal<string[]>([]);
  protected readonly commentErrors = signal<Record<string, string>>({});
  protected readonly isLoadingPosts = signal(true);
  protected readonly postsError = signal('');
  protected readonly isCreateOpen = signal(
    Boolean(inject(ActivatedRoute, { optional: true })?.snapshot?.data?.['publicar']),
  );
  protected readonly isProfile = Boolean(
    inject(ActivatedRoute, { optional: true })?.snapshot?.data?.['perfil'],
  );
  protected readonly openMenuId = signal<string | null>(null);
  protected readonly isMobileMenuOpen = signal(false);
  private readonly contactStatus = signal<Record<string, string>>({});

  protected hasAnswered(question: Question): boolean {
    return this.answeredPostIds().includes(question.id) || question.answers.some((answer) => answer.author === 'Tu');
  }

  protected contactMessage(postId: string, answerId = ''): string {
    return this.contactStatus()[`${postId}:${answerId}`] ?? '';
  }

  protected requestContact(postId: string, answerId = ''): void {
    const key = `${postId}:${answerId}`;
    const show = (text: string) => this.contactStatus.update((all) => ({ ...all, [key]: text }));
    const body = { publicacaoId: Number(postId), comentarioId: answerId ? Number(answerId) : null };
    this.http.post<void>('/api/contact-requests', body, { headers: this.authHeaders() }).subscribe({
      next: () => show('Pedido enviado. Acompanha-o no teu perfil.'),
      error: (error: HttpErrorResponse) => show(error.error?.erro ?? 'Não foi possível enviar o pedido.'),
    });
  }

  private readonly slides = signal<Record<string, number>>({});

  protected slideOf(id: string | number): number {
    return this.slides()[id] ?? 0;
  }

  protected onSlideScroll(id: string | number, track: HTMLElement): void {
    const index = Math.round(track.scrollLeft / (track.clientWidth || 1));
    this.slides.update((slides) => ({ ...slides, [id]: index }));
  }

  protected goToSlide(track: HTMLElement, index: number): void {
    track.scrollTo({ left: index * track.clientWidth, behavior: 'smooth' });
  }
  protected readonly isSearchOpen = signal(false);
  protected readonly isNotifOpen = signal(false);
  protected readonly notifications = signal<AppNotification[]>([]);
  protected readonly followedIds = signal<string[]>([]);
  protected readonly ownPostIds = signal<string[]>([]);
  protected readonly toastMessage = signal('');
  protected readonly draftBody = signal('');
  protected readonly draftLocation = signal('');
  protected readonly draftImages = signal<DraftImage[]>([]);
  protected readonly isReadingDraftImages = signal(false);
  protected readonly isUploadingDraftImages = signal(false);
  protected readonly isPublishingQuestion = signal(false);
  protected readonly draftImageError = signal('');
  protected readonly draftPostError = signal('');
  protected readonly answerDrafts = signal<Record<string, string>>({});
  protected readonly answeredPostIds = signal<string[]>([]);

  protected readonly unreadCount = computed(
    () => this.notifications().filter((notification) => !notification.read).length,
  );
  protected readonly followedCount = computed(() => this.followedIds().length);
  /** Publicações diferentes em que o utilizador respondeu (a mesma regra da recompensa). */
  protected readonly contributions = computed(() => this.answeredPostIds().length);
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
        const matchesFollowed = view !== 'A acompanhar' || this.followedIds().includes(question.id);
        const matchesAnswerLimit = !this.underFiveResponsesOnly() || question.answerCount < 5;
        return matchesTerm && matchesFollowed && matchesAnswerLimit;
      })
      .sort((a, b) => b.createdAt - a.createdAt);
  });

  constructor() {
    afterNextRender(() => {
      this.authenticated.set(Boolean(window.sessionStorage.getItem('alguem-conhece-token')));
      if (this.isCreateOpen()) this.restoreDraft();
      this.ads.load();
      if (this.isCreateOpen() && !this.authenticated()) void this.router.navigate(['/login']);
      const toast = window.history.state?.['toast'];
      if (toast) this.showToast(toast);
      this.loadQuestions();
      if (this.authenticated()) {
        this.loadFollowing();
        this.loadContributions();
        this.loadNotifications();
        this.startNotificationPolling();
        const openPost = window.history.state?.['openPost'];
        if (openPost) this.pendingOpenPost = String(openPost);
      }
    });
    this.destroyRef.onDestroy(() => this.stopNotificationPolling());
  }

  @HostListener('document:click', ['$event'])
  protected closeOverlaysOnOutsideClick(event: Event): void {
    const target = event.target as HTMLElement | null;
    if (this.isNotifOpen() && !target?.closest('.notif-wrap')) this.isNotifOpen.set(false);
    if (!target?.closest('.post-menu')) this.openMenuId.set(null);
  }

  @HostListener('document:keydown.escape')
  protected closeOverlaysOnEscape(): void {
    this.isNotifOpen.set(false);
    this.openMenuId.set(null);
    this.isSearchOpen.set(false);
    this.isMobileMenuOpen.set(false);
  }

  protected showAdContact(): void {
    this.showToast('Em breve: informações para anunciar na plataforma.');
  }

  protected toggleMenu(questionId: string): void {
    this.openMenuId.update((open) => (open === questionId ? null : questionId));
  }

  protected toggleSearch(): void {
    this.isSearchOpen.update((open) => !open);
  }

  protected toggleNotifications(): void {
    this.isNotifOpen.update((open) => !open);
    if (this.isNotifOpen()) this.loadNotifications();
  }

  protected isFollowing(questionId: string): boolean {
    return this.followedIds().includes(questionId);
  }

  protected isOwnPost(questionId: string): boolean {
    return this.ownPostIds().includes(questionId);
  }

  protected async toggleFollow(question: Question): Promise<void> {
    if (!this.isAuthenticated()) {
      void this.router.navigate(['/login']);
      return;
    }
    if (this.isOwnPost(question.id)) {
      this.showToast('Recebes sempre notificações sobre as tuas próprias perguntas.');
      return;
    }
    const following = this.isFollowing(question.id);
    try {
      if (following) {
        await firstValueFrom(
          this.http.delete<void>(`/api/posts/${question.id}/follow`, { headers: this.authHeaders() }),
        );
        this.followedIds.update((ids) => ids.filter((id) => id !== question.id));
        this.showToast('Deixaste de acompanhar esta pergunta.');
      } else {
        await firstValueFrom(
          this.http.put<void>(`/api/posts/${question.id}/follow`, {}, { headers: this.authHeaders() }),
        );
        this.followedIds.update((ids) => [...ids, question.id]);
        this.showToast('Vais receber notificações quando houver novas respostas.');
      }
    } catch (error) {
      this.showToast(this.getRequestError(error, 'Não foi possível actualizar o acompanhamento.'));
    }
  }

  protected async markAllNotificationsRead(): Promise<void> {
    const previous = this.notifications();
    this.notifications.set(previous.map((notification) => ({ ...notification, read: true })));
    try {
      await firstValueFrom(
        this.http.put<void>('/api/notifications/read-all', {}, { headers: this.authHeaders() }),
      );
    } catch (error) {
      this.notifications.set(previous);
      this.showToast(this.getRequestError(error, 'Não foi possível marcar as notificações como lidas.'));
    }
  }

  protected async openNotification(notification: AppNotification): Promise<void> {
    this.isNotifOpen.set(false);
    if (!notification.read) {
      this.notifications.update((items) =>
        items.map((item) => (item.id === notification.id ? { ...item, read: true } : item)),
      );
      this.http
        .put<void>(`/api/notifications/${notification.id}/read`, {}, { headers: this.authHeaders() })
        .subscribe({ error: () => undefined });
    }
    if (notification.type === 'PEDIDO_CONTACTO' || notification.type === 'CONTACTO_ACEITE') {
      void this.router.navigate(['/perfil'], { queryParams: { tab: 'contactos', t: Date.now() } });
      return;
    }
    if (!notification.postId) return;
    if (this.isCreateOpen() || this.isProfile) {
      void this.router.navigate(['/'], { state: { openPost: notification.postId } });
      return;
    }
    this.revealQuestion(notification.postId);
  }

  private revealQuestion(questionId: string): void {
    this.activeView.set('Explorar');
    this.searchTerm.set('');
    this.underFiveResponsesOnly.set(false);
    this.expandedQuestionId.set(questionId);
    if (!this.loadedCommentIds().includes(questionId)) this.loadComments(questionId);
    setTimeout(
      () => document.getElementById(`pergunta-${questionId}`)?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }),
      120,
    );
  }

  protected loadFollowing(): void {
    if (!this.isAuthenticated()) return;
    const headers = this.authHeaders();
    this.http.get<number[]>('/api/posts/following', { headers }).subscribe({
      next: (ids) => this.followedIds.set(ids.map(String)),
      error: () => undefined,
    });
    this.http.get<PublicacaoResponse[]>('/api/posts/mine', { headers }).subscribe({
      next: (posts) => this.ownPostIds.set(posts.map((post) => String(post.id))),
      error: () => undefined,
    });
  }

  private loadContributions(): void {
    this.http
      .get<{ publicacaoId: number; aprovado: boolean }[]>('/api/posts/mine/comments', { headers: this.authHeaders() })
      .subscribe({
        next: (comments) =>
          this.answeredPostIds.set([...new Set(comments.filter((comment) => comment.aprovado).map((comment) => String(comment.publicacaoId)))]),
        error: () => undefined,
      });
  }

  protected loadNotifications(): void {
    if (!this.isAuthenticated()) return;
    this.http
      .get<NotificacaoResponse[]>('/api/notifications', { headers: this.authHeaders() })
      .subscribe({
        next: (items) =>
          this.notifications.set(
            items.map((item) => ({
              id: item.id,
              type: item.tipo,
              message: item.mensagem,
              postId: item.publicacaoId === null ? null : String(item.publicacaoId),
              read: item.lida,
              time: this.relativeTime(Date.parse(item.criadaEm)),
            })),
          ),
        error: () => undefined,
      });
  }

  private startNotificationPolling(): void {
    this.stopNotificationPolling();
    this.notificationTimer = setInterval(() => {
      if (!document.hidden) this.loadNotifications();
    }, notificationPollMs);
  }

  private stopNotificationPolling(): void {
    if (this.notificationTimer !== null) clearInterval(this.notificationTimer);
    this.notificationTimer = null;
  }

  protected setView(view: FeedView): void {
    this.activeView.set(view);
    this.isMobileMenuOpen.set(false);
    this.isSearchOpen.set(false);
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
    window.sessionStorage.removeItem(draftKey);
    this.authenticated.set(false);
    this.stopNotificationPolling();
    this.notifications.set([]);
    this.followedIds.set([]);
    this.ownPostIds.set([]);
    this.answeredPostIds.set([]);
    this.isNotifOpen.set(false);
    if (this.activeView() === 'A acompanhar') this.activeView.set('Explorar');
    this.expandedQuestionId.set(null);
    this.loadedCommentIds.set([]);
    this.loadingCommentIds.set([]);
    this.commentErrors.set({});
    this.answerDrafts.set({});
    this.questions.update((questions) =>
      questions.map((question) => ({ ...question, answers: [] })),
    );
    if (this.isCreateOpen() || this.isProfile) void this.router.navigate(['/']);
    this.draftBody.set('');
    this.draftLocation.set('');
    this.draftImages.set([]);
    this.draftImageError.set('');
    this.draftPostError.set('');
    this.showToast('Sessão terminada.');
  }

  protected isLoadingComments(questionId: string): boolean {
    return this.loadingCommentIds().includes(questionId);
  }

  protected commentError(questionId: string): string {
    return this.commentErrors()[questionId] ?? '';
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
      this.followedIds.update((ids) => (ids.includes(question.id) ? ids : [...ids, question.id]));
      this.showToast('Resposta enviada para aprovação da equipa.');
    } catch (error) {
      this.showToast(this.getRequestError(error, 'Não foi possível enviar a resposta.'));
    }
  }

  protected openCreate(): void {
    if (!this.isAuthenticated()) {
      void this.router.navigate(['/login']);
      return;
    }
    void this.router.navigate(['/publicar']);
  }

  protected closeCreate(): void {
    if (this.isPublishingQuestion()) return;
    void this.router.navigate(['/']);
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
    const body = this.draftBody().trim();
    if (
      !this.isAuthenticated()
      || !body
      || this.isReadingDraftImages()
      || this.isPublishingQuestion()
    ) {
      if (!this.isAuthenticated()) void this.router.navigate(['/login']);
      return;
    }

    this.isPublishingQuestion.set(true);
    window.sessionStorage.setItem(
      draftKey,
      JSON.stringify({ body: this.draftBody(), location: this.draftLocation() }),
    );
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
            detalhes: body,
            localizacao: this.draftLocation().trim(),
            imagens: imageUrls,
          },
          { headers: this.authHeaders() },
        ),
      );
      const question = this.toQuestion(post);
      this.questions.update((items) => [question, ...items]);
      this.loadedCommentIds.update((ids) => [...ids, question.id]);
      this.ownPostIds.update((ids) => [...ids, question.id]);
      this.followedIds.update((ids) => (ids.includes(question.id) ? ids : [...ids, question.id]));

      this.activeView.set('Explorar');
      this.expandedQuestionId.set(question.id);
      window.sessionStorage.removeItem(draftKey);
      this.draftBody.set('');
      this.draftLocation.set('');
      this.draftImages.set([]);
      this.draftImageError.set('');
      this.draftPostError.set('');
      void this.router.navigate(['/'], { state: { toast: 'A tua pergunta foi enviada para aprovação.' } });
    } catch (error) {
      this.draftPostError.set(this.getRequestError(error, 'Não foi possível publicar a pergunta.'));
    } finally {
      this.isPublishingQuestion.set(false);
      this.isUploadingDraftImages.set(false);
    }
  }

  protected approvedAnswerCount(question: Question): number {
    return question.approvedAnswerCount;
  }

  private restoreDraft(): void {
    try {
      const draft = JSON.parse(window.sessionStorage.getItem(draftKey) ?? 'null');
      this.draftBody.set(draft?.body ?? '');
      this.draftLocation.set(draft?.location ?? '');
    } catch {
      window.sessionStorage.removeItem(draftKey);
    }
  }

  protected loadQuestions(): void {
    this.isLoadingPosts.set(true);
    this.postsError.set('');
    const token = isPlatformBrowser(this.platformId)
      ? window.sessionStorage.getItem('alguem-conhece-token')
      : null;
    // Com sessão, a lista inclui as publicações do próprio que ainda esperam aprovação.
    const options: { headers?: Record<string, string> } = token ? { headers: { Authorization: `Bearer ${token}` } } : {};
    this.http.get<PublicacaoResponse[]>('/api/posts', options).subscribe({
      next: (posts) => {
        this.questions.set(posts.map((post) => this.toQuestion(post)));
        this.isLoadingPosts.set(false);
        if (this.pendingOpenPost) this.revealQuestion(this.pendingOpenPost);
        this.pendingOpenPost = null;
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
      hasOwnTitle: !this.isTitleFromBody(post.titulo, post.detalhes),
      location: post.localizacao ?? '',
      author: post.autor,
      initials: 'MC',
      color: feedColors[post.id % feedColors.length],
      time: this.relativeTime(createdAt),
      createdAt: Number.isFinite(createdAt) ? createdAt : Date.now(),
      images: Array.isArray(post.imagens) ? post.imagens : [],
      answerCount: post.totalComentarios,
      approvedAnswerCount: post.comentariosAprovados,
      answers: [],
      approved: post.aprovada !== false,
    };
  }

  /** Nas publicações novas o título é o início da descrição; não se mostra em duplicado. */
  private isTitleFromBody(title: string, body: string): boolean {
    const normalize = (text: string) => text.replace(/\s+/g, ' ').trim();
    return normalize(body).startsWith(normalize(title.replace(/…$/, '')));
  }

  private toAnswer(comment: ComentarioResponse): Answer {
    const createdAt = Date.parse(comment.criadaEm);
    return {
      id: String(comment.id),
      name: comment.autor,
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
      if (error.url?.includes('/storage/v1/')) {
        return 'O armazenamento recusou a imagem. Tenta novamente; se persistir, avisa a equipa.';
      }
      if (error.status === 401) {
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
