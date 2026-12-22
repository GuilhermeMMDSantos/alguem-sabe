import { Component, input, output } from '@angular/core';

/** Espaço publicitário: mostra a imagem definida pelo admin ou o convite para anunciar. */
@Component({
  selector: 'app-ad-slot',
  template: `
    <section class="ad-card" [class.has-image]="image()">
      <div class="ad-topline"><span>PUBLICIDADE</span><span>AD</span></div>
      @if (image()) {
        @if (link()) {
          <a class="ad-link" [href]="link()" target="_blank" rel="noopener noreferrer sponsored" (click)="clicked.emit()" (auxclick)="$event.button === 1 && clicked.emit()">
            <img class="ad-image" [src]="image()" alt="Anúncio" (load)="viewed.emit()">
          </a>
        } @else {
          <img class="ad-image" [src]="image()" alt="Anúncio" (load)="viewed.emit()">
        }
      } @else {
        <h3>A tua marca, aqui.</h3>
        <p class="ad-kicker">Chega a quem está à procura.</p>
        <button type="button" (click)="contact.emit()">Anuncia connosco</button>
      }
    </section>
  `,
  styles: `
    :host { display: block; }
    .ad-card { display: flex; flex-direction: column; align-items: flex-start; min-height: 260px; }
    @media (min-width: 981px) { .ad-card { min-height: 480px; } }
    h3 { margin-top: 28px; }
    .ad-card .ad-kicker { margin: 8px 0 0; font-size: 11px; line-height: 1.5; }
    .ad-card > button { font-size: 11px; min-height: 32px; }
    .ad-link { display: flex; flex-direction: column; flex: 1; width: 100%; }
    .ad-image { display: block; width: 100%; flex: 1 1 0; min-height: 220px; object-fit: scale-down; background: #000; margin-top: 9px; border-radius: 5px; }
  `,
})
export class AdSlot {
  readonly image = input<string | undefined>();
  readonly link = input<string | undefined>();
  readonly contact = output<void>();
  readonly viewed = output<void>();
  readonly clicked = output<void>();
}
