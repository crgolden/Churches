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
} from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import type * as LeafletType from 'leaflet';
import { LOCATION_MAP_ID, LOCATION_MAP_TILES_ID } from './map-ids';
import { isGeocoded } from './coordinates';
import {
  COUNTRY_ZOOM,
  DEEPEST_POINT_ZOOM,
  MAP_ELEMENT_REFERENCE,
  MARKER_ICON_URLS,
  MARKER_PADDING_PIXELS,
  TILE_LAYER_OPTIONS,
  UNITED_STATES_CENTER,
} from './map-settings';
import { ENVIRONMENT } from '../../environments/environment';
import { ARIA_ROLES } from '../../shared/aria-roles';

export const LOCATION_MAP_SELECTOR = 'app-location-map';

const UNNAMED_MAP_LABEL = 'Map';

export interface MapPoint {
  lat: number;
  lng: number;
  label: string;
}

@Component({
  selector: LOCATION_MAP_SELECTOR,
  standalone: true,
  template: `
    <div
      #mapEl
      [id]="mapId"
      class="leaflet-container isolate h-80 w-full"
      [attr.role]="ariaRoles.region"
      [attr.aria-label]="mapLabel()"></div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LocationMapComponent implements AfterViewInit, OnChanges, OnDestroy {
  protected readonly ariaRoles = ARIA_ROLES;
  protected readonly mapId = LOCATION_MAP_ID;

  private readonly platformId = inject(PLATFORM_ID);

  readonly points = input<MapPoint[]>([]);

  @ViewChild(MAP_ELEMENT_REFERENCE) private readonly mapElRef?: ElementRef<HTMLDivElement>;
  private map: LeafletType.Map | null = null;
  private markers: LeafletType.Marker[] = [];

  protected mapLabel(): string {
    const first = this.points()[0];
    return first ? `Map showing the location of ${first.label}` : UNNAMED_MAP_LABEL;
  }

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;
    void this.initMap();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!isPlatformBrowser(this.platformId)) return;
    if (changes['points'] && this.map) {
      void this.loadLeaflet().then(L => this.renderMarkers(L));
    }
  }

  ngOnDestroy(): void {
    this.map?.remove();
    this.map = null;
  }

  private async initMap(): Promise<void> {
    if (!this.mapElRef) return;
    const L = await this.loadLeaflet();
    this.fixDefaultIcon(L);
    this.map = L.map(this.mapElRef.nativeElement).setView(UNITED_STATES_CENTER, COUNTRY_ZOOM);
    const tiles = L.tileLayer(ENVIRONMENT.mapTileUrlTemplate, TILE_LAYER_OPTIONS).addTo(this.map);
    const tileContainer = tiles.getContainer();
    if (tileContainer) {
      tileContainer.id = LOCATION_MAP_TILES_ID;
    }
    this.map.invalidateSize();
    this.renderMarkers(L);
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
    let index = 0;
    for (const point of this.points()) {
      if (!isGeocoded(point.lat, point.lng)) continue;
      const marker = L.marker([point.lat, point.lng], { alt: point.label })
        .addTo(this.map)
        .bindPopup(point.label);
      marker.getElement()?.setAttribute('id', `location-marker-${index}`);
      index += 1;
      this.markers.push(marker);
    }
    if (this.markers.length > 0) {
      const group = L.featureGroup(this.markers);
      this.map.fitBounds(group.getBounds(), { padding: MARKER_PADDING_PIXELS, maxZoom: DEEPEST_POINT_ZOOM });
    }
  }

  private fixDefaultIcon(L: typeof LeafletType): void {
    const iconProto = L.Icon.Default.prototype as { _getIconUrl?: unknown };
    delete iconProto._getIconUrl;
    L.Icon.Default.mergeOptions(MARKER_ICON_URLS);
  }
}
