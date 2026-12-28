import { Injectable, Signal, signal } from '@angular/core';
import { Params } from '@angular/router';
import { ROOT_SCOPE } from './injection-scope';

@Injectable({ providedIn: ROOT_SCOPE })
export class SearchContextService {
  private readonly _lastSearch = signal<Params>({});

  public readonly lastSearch: Signal<Params> = this._lastSearch.asReadonly();

  public remember(params: Params): void {
    this._lastSearch.set({ ...params });
  }
}
