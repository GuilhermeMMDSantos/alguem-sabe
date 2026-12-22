import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';

export type AdPosition = 'direita';
export type AdImages = Partial<Record<AdPosition | `${AdPosition}Ligacao`, string>>;

interface SignedUploads {
  publishKey: string;
  uploads: { uploadUrl: string; publicUrl: string }[];
}

@Injectable({ providedIn: 'root' })
export class AdsService {
  private readonly http = inject(HttpClient);
  readonly images = signal<AdImages>({});

  load(): void {
    this.http.get<AdImages>('/api/ads').subscribe({
      next: (images) => this.images.set(images ?? {}),
      // Sem anúncios, os espaços mostram o convite para anunciar.
      error: () => undefined,
    });
  }

  async upload(position: AdPosition, file: File): Promise<void> {
    const headers = this.headers();
    const signed = await firstValueFrom(
      this.http.post<SignedUploads>(
        '/api/storage/ad-images/upload-url',
        { images: [{ contentType: file.type, sizeBytes: file.size }] },
        { headers },
      ),
    );
    const upload = signed.uploads[0];
    await firstValueFrom(
      this.http.put(upload.uploadUrl, file, {
        headers: { apikey: signed.publishKey, 'content-type': file.type, 'x-upsert': 'false' },
        responseType: 'text',
      }),
    );
    await firstValueFrom(
      this.http.put<void>(`/api/ads/${position}`, { imagem: upload.publicUrl }, { headers }),
    );
    this.images.update((images) => ({ ...images, [position]: upload.publicUrl, [`${position}Ligacao`]: undefined }));
  }

  async remove(position: AdPosition): Promise<void> {
    await firstValueFrom(this.http.delete<void>(`/api/ads/${position}`, { headers: this.headers() }));
    this.images.update((images) => ({ ...images, [position]: undefined, [`${position}Ligacao`]: undefined }));
  }

  async setLink(position: AdPosition, link: string): Promise<void> {
    await firstValueFrom(this.http.put<void>(`/api/ads/${position}/link`, { ligacao: link }, { headers: this.headers() }));
    this.images.update((images) => ({ ...images, [`${position}Ligacao`]: link || undefined }));
  }

  count(position: AdPosition, event: 'view' | 'click'): void {
    // Uma falha na contagem nunca deve incomodar o visitante.
    this.http.post(`/api/ads/${position}/${event}`, {}).subscribe({ error: () => undefined });
  }

  private headers(): { Authorization: string } {
    return { Authorization: `Bearer ${window.sessionStorage.getItem('alguem-conhece-token')}` };
  }
}
