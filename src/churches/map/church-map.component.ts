import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  OnChanges,
  OnDestroy,
  PLATFORM_ID,
  SimpleChanges,
  ViewChild,
  inject,
  input,
  output,
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type * as LeafletType from 'leaflet';
import type { SearchResult } from '../../shared/models';
import { CHURCH_MAP_ID, CHURCH_MAP_TILES_ID, MARKER_CLICK_EVENT } from './map-ids';
import { isGeocoded } from './coordinates';
import {
  COUNTRY_ZOOM,
  MAP_ELEMENT_REFERENCE,
  MARKER_ICON_URLS,
  MARKER_PADDING_PIXELS,
  TILE_LAYER_OPTIONS,
  UNITED_STATES_CENTER,
} from './map-settings';
import { ENVIRONMENT } from '../../environments/environment';
import { ARIA_ROLES } from '../../shared/aria-roles';

@Component({
  selector: 'app-church-map',
  standalone: true,
  template: `
    <div
      #mapEl
      [id]="mapId"
      class="leaflet-container isolate h-120 w-full"
      [attr.role]="ariaRoles.region"
      [attr.aria-label]="'Map of ' + items().length + ' search results'"></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChurchMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  protected readonly ariaRoles = ARIA_ROLES;
  protected readonly mapId = CHURCH_MAP_ID;

  private readonly platformId = inject(PLATFORM_ID);

  readonly items = input<SearchResult[]>([]);
  readonly markerClick = output<string>();

  @ViewChild(MAP_ELEMENT_REFERENCE) private readonly mapElRef?: ElementRef<HTMLDivElement>;
  private map: LeafletType.Map | null = null;
  private markers: LeafletType.Marker[] = [];

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.initMap();
  }

  private async initMap(): Promise<void> {
    if (!this.mapElRef) return;
    const L = await this.loadLeaflet();
    this.fixDefaultIcon(L);
    this.map = L.map(this.mapElRef.nativeElement).setView(UNITED_STATES_CENTER, COUNTRY_ZOOM);
    const tiles = L.tileLayer(ENVIRONMENT.mapTileUrlTemplate, TILE_LAYER_OPTIONS).addTo(this.map);
    const tileContainer = tiles.getContainer();
    if (tileContainer) {
      tileContainer.id = CHURCH_MAP_TILES_ID;
    }
    this.map.invalidateSize();
    this.renderMarkers(L);
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (changes['items'] && this.map) {
      void this.loadLeaflet().then(L => this.renderMarkers(L));
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }

  private async loadLeaflet(): Promise<typeof LeafletType> {
    const mod = await import('leaflet');
    return mod.default ?? mod;
  }

  private renderMarkers(L: typeof LeafletType): void {
    if (!this.map) return;
    for (const m of this.markers) {
      m.remove();
    }
    this.markers = [];
    const current = this.items();
    for (const item of current) {
      const lat = item.church.latitude;
      const lng = item.church.longitude;
      if (!isGeocoded(lat, lng)) continue;
      const marker = L.marker([lat, lng], { alt: item.church.canonicalName })
        .addTo(this.map)
        .bindPopup(item.church.canonicalName);
      marker.getElement()?.setAttribute('id', `church-marker-${item.church.slug}`);
      marker.on(MARKER_CLICK_EVENT, () => this.markerClick.emit(item.church.slug));
      this.markers.push(marker);
    }
    if (this.markers.length > 0) {
      const group = L.featureGroup(this.markers);
      this.map.fitBounds(group.getBounds(), { padding: MARKER_PADDING_PIXELS });
    }
  }

  private fixDefaultIcon(L: typeof LeafletType): void {
    const iconProto = L.Icon.Default.prototype as { _getIconUrl?: unknown };
    delete iconProto._getIconUrl;
    L.Icon.Default.mergeOptions(MARKER_ICON_URLS);
  }
}
