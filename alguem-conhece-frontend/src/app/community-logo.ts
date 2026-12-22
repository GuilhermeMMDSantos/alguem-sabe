import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Logótipo "a roda": três pessoas vistas de cima, de braços abertos, a fechar um círculo.
 * A pessoa dourada é o "alguém que conhece".
 */
@Component({
  selector: 'app-community-logo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <svg class="community-logo" viewBox="0 0 64 64" role="img" aria-label="Logótipo Alguém Conhece">
      <g><path fill="none" stroke="#e8b62c" stroke-width="7.5" stroke-linecap="round" d="M13.72 14.95 A25 25 0 0 1 50.28 14.95"/><circle fill="#e8b62c" cx="32.00" cy="18.50" r="6.6"/></g>
      <g><path fill="none" stroke="#f4f3ef" stroke-width="7.5" stroke-linecap="round" d="M55.91 24.69 A25 25 0 0 1 37.62 56.36"/><circle fill="#f4f3ef" cx="43.69" cy="38.75" r="6.6"/></g>
      <g><path fill="none" stroke="#97969c" stroke-width="7.5" stroke-linecap="round" d="M26.38 56.36 A25 25 0 0 1 8.09 24.69"/><circle fill="#97969c" cx="20.31" cy="38.75" r="6.6"/></g>
    </svg>
  `,
  styles: `
    :host { display: inline-flex; flex: 0 0 auto; }
    .community-logo { display: block; width: 1.9em; height: auto; }
  `,
})
export class CommunityLogo {}
