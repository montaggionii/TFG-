import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { MapsService } from './maps.service';
import { environment } from '../../../environments/environment';

/**
 * El SDK real de Google Maps (`google.maps.*`) nunca se carga en los tests:
 * `loadMapApi()` inyecta un <script> real en el DOM, así que se intercepta
 * `document.head.appendChild` para capturar ese <script> y disparar
 * `onload`/`onerror` a mano, igual que haría el navegador. `google` se
 * define como un global de prueba con fakes mínimos de `Map`/`Marker`/
 * `Geocoder`/`Size`/`Animation` para poder comprobar cómo los usa el
 * servicio, sin depender de la API real.
 */
describe('MapsService', () => {
  let service: MapsService;
  let httpMock: HttpTestingController;
  let appendSpy: jasmine.Spy;
  let capturedScript: HTMLScriptElement | null;
  let geocodeSpy: jasmine.Spy;

  function triggerScriptLoad(): void {
    capturedScript?.onload?.(new Event('load'));
  }

  function triggerScriptError(): void {
    capturedScript?.onerror?.(new Event('error'));
  }

  /** Deja correr la cola de microtareas (varios `await` encadenados tras resolver el script). */
  function flushMicrotasks(): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, 0));
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(MapsService);
    httpMock = TestBed.inject(HttpTestingController);

    capturedScript = null;
    appendSpy = spyOn(document.head, 'appendChild').and.callFake((node: any) => {
      capturedScript = node;
      return node;
    });

    (globalThis as any).google = {
      maps: {
        Map: jasmine.createSpy('Map').and.callFake(function (this: any, element: any, opts: any) {
          this.element = element;
          this.opts = opts;
        }),
        Marker: jasmine.createSpy('Marker').and.callFake(function (this: any, opts: any) {
          this.opts = opts;
          this.setMap = jasmine.createSpy('setMap');
          this.set = jasmine.createSpy('set');
        }),
        // Función normal (no jasmine.createSpy): jasmine envuelve los spies usados con `new` en su
        // propio objeto interno y descarta el objeto que devuelva `callFake`, así que un spy aquí
        // no deja usar el `geocode` devuelto. Una función normal sí respeta el objeto devuelto por `new`.
        Geocoder: function GeocoderFake(this: any) {
          geocodeSpy = jasmine.createSpy('geocode');
          return { geocode: geocodeSpy };
        },
        Size: jasmine.createSpy('Size').and.callFake(function (this: any, w: number, h: number) {
          this.w = w;
          this.h = h;
        }),
        Animation: { DROP: 'DROP' }
      }
    };
  });

  afterEach(() => {
    httpMock.verify();
    delete (globalThis as any).google;
  });

  describe('loadMapApi', () => {
    it('inyecta un <script> con la API key de entorno y resuelve cuando carga', async () => {
      const promise = service.loadMapApi();
      expect(appendSpy).toHaveBeenCalledTimes(1);
      expect(capturedScript!.src).toContain(`key=${environment.googleMapsApiKey}`);

      triggerScriptLoad();
      await expectAsync(promise).toBeResolved();
    });

    it('rechaza si el script no llega a cargar', async () => {
      const promise = service.loadMapApi();
      triggerScriptError();
      await expectAsync(promise).toBeRejected();
    });

    it('una vez cargado, una segunda llamada no vuelve a inyectar otro <script>', async () => {
      const first = service.loadMapApi();
      triggerScriptLoad();
      await first;

      await service.loadMapApi();

      expect(appendSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('createMap', () => {
    it('carga la API si falta y construye el mapa con el centro/zoom recibidos', async () => {
      const center = { lat: 40.4168, lng: -3.7038 };
      const createPromise = service.createMap(document.createElement('div'), center, 12);
      triggerScriptLoad();
      const map = await createPromise;

      expect((globalThis as any).google.maps.Map).toHaveBeenCalledTimes(1);
      expect(map.opts.center).toEqual(center);
      expect(map.opts.zoom).toBe(12);
      expect(map.opts.disableDefaultUI).toBeTrue();
    });

    it('usa zoom 15 por defecto si no se especifica', async () => {
      const createPromise = service.createMap(document.createElement('div'), { lat: 0, lng: 0 });
      triggerScriptLoad();
      const map = await createPromise;

      expect(map.opts.zoom).toBe(15);
    });
  });

  describe('getCurrentLocation', () => {
    let originalGeolocation: Geolocation;

    beforeEach(() => {
      originalGeolocation = navigator.geolocation;
    });

    afterEach(() => {
      Object.defineProperty(navigator, 'geolocation', { value: originalGeolocation, configurable: true });
    });

    it('resuelve con las coordenadas reales del navegador cuando hay permiso', async () => {
      spyOn(navigator.geolocation, 'getCurrentPosition').and.callFake((success: any) => {
        success({ coords: { latitude: 10, longitude: 20 } });
      });

      const coords = await service.getCurrentLocation();

      expect(coords).toEqual({ lat: 10, lng: 20 });
    });

    it('si el navegador rechaza, hace fallback a la API de geolocalización de Google', async () => {
      spyOn(navigator.geolocation, 'getCurrentPosition').and.callFake(
        (_success: any, error: any) => error(new Error('denegado'))
      );

      const promise = service.getCurrentLocation();

      const req = httpMock.expectOne(
        `https://www.googleapis.com/geolocation/v1/geolocate?key=${environment.googleGeolocationKey}`
      );
      expect(req.request.method).toBe('POST');
      req.flush({ location: { lat: 41.0, lng: 2.0 } });

      await expectAsync(promise).toBeResolvedTo({ lat: 41.0, lng: 2.0 });
    });

    it('si no existe navigator.geolocation, va directo al fallback de Google', async () => {
      Object.defineProperty(navigator, 'geolocation', { value: undefined, configurable: true });

      const promise = service.getCurrentLocation();

      const req = httpMock.expectOne(
        `https://www.googleapis.com/geolocation/v1/geolocate?key=${environment.googleGeolocationKey}`
      );
      req.flush({ location: { lat: 5, lng: 6 } });

      await expectAsync(promise).toBeResolvedTo({ lat: 5, lng: 6 });
    });

    it('rechaza con un mensaje claro si el fallback de Google también falla', async () => {
      spyOn(navigator.geolocation, 'getCurrentPosition').and.callFake(
        (_success: any, error: any) => error(new Error('denegado'))
      );

      const promise = service.getCurrentLocation();

      const req = httpMock.expectOne(
        `https://www.googleapis.com/geolocation/v1/geolocate?key=${environment.googleGeolocationKey}`
      );
      req.flush('error', { status: 500, statusText: 'Server Error' });

      await expectAsync(promise).toBeRejectedWith('No se pudo obtener la ubicación');
    });
  });

  describe('addMarker / clearMarkers', () => {
    it('crea el marcador con la posición y el mapa recibidos', () => {
      const map = {};
      const marker = service.addMarker(map, { lat: 1, lng: 2 }, { title: 'Restaurante' });

      expect((globalThis as any).google.maps.Marker).toHaveBeenCalledTimes(1);
      expect(marker.opts.position).toEqual({ lat: 1, lng: 2 });
      expect(marker.opts.map).toBe(map);
      expect(marker.opts.title).toBe('Restaurante');
      expect(marker.opts.icon).toBeNull();
    });

    it('con un icono, construye el icon con la URL y un Size de 40x40', () => {
      const marker = service.addMarker({}, { lat: 1, lng: 2 }, { icon: 'icono.png' });

      expect(marker.opts.icon.url).toBe('icono.png');
      expect((globalThis as any).google.maps.Size).toHaveBeenCalledWith(40, 40);
    });

    it('con datos asociados, llama a marker.set("data", ...)', () => {
      const data = { id: 7 };
      const marker = service.addMarker({}, { lat: 1, lng: 2 }, { data });

      expect(marker.set).toHaveBeenCalledWith('data', data);
    });

    it('clearMarkers quita del mapa todos los marcadores añadidos y no los dos veces', () => {
      const m1 = service.addMarker({}, { lat: 1, lng: 1 });
      const m2 = service.addMarker({}, { lat: 2, lng: 2 });

      service.clearMarkers();

      expect(m1.setMap).toHaveBeenCalledWith(null);
      expect(m2.setMap).toHaveBeenCalledWith(null);

      service.clearMarkers();
      expect(m1.setMap).toHaveBeenCalledTimes(1);
      expect(m2.setMap).toHaveBeenCalledTimes(1);
    });
  });

  describe('geocodeAddress', () => {
    it('resuelve con las coordenadas cuando el status es OK', async () => {
      const promise = service.geocodeAddress('Calle Falsa 123');
      triggerScriptLoad();
      await flushMicrotasks();

      const [, callback] = geocodeSpy.calls.mostRecent().args;
      callback(
        [{ geometry: { location: { lat: () => 39.4, lng: () => -0.37 } } }],
        'OK'
      );

      await expectAsync(promise).toBeResolvedTo({ lat: 39.4, lng: -0.37 });
    });

    it('rechaza con el status cuando la geocodificación no encuentra la dirección', async () => {
      const promise = service.geocodeAddress('dirección inexistente');
      triggerScriptLoad();
      await flushMicrotasks();

      const [, callback] = geocodeSpy.calls.mostRecent().args;
      callback([], 'ZERO_RESULTS');

      await expectAsync(promise).toBeRejectedWith('No se pudo encontrar la dirección: ZERO_RESULTS');
    });
  });
});
