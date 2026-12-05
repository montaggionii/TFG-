import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { PuntosService } from './puntos.service';
import { environment } from '../../../environments/environment';

/**
 * De los 9 servicios de `core/services/` sin spec que dejó señalados el
 * cierre de AGT-064 (todos wrappers delgados de `HttpClient` salvo
 * `MapsService`, ya cubierto), `PuntosService` es el único con lógica
 * propia real: `streamPuntos` abre un `EventSource` nativo y calcula el
 * delta de puntos entre eventos a mano (el mismo mecanismo que AGT-057
 * corrigió tras una reconexión), sin ningún test que lo fije. El resto de
 * métodos son wrappers de un solo `HttpClient.get/post`.
 *
 * `EventSource` no se usa a través de Angular DI, así que se sustituye el
 * global nativo por un fake mínimo (mismo criterio que `MapsService.spec`
 * con `google.maps.*`): captura la URL real y permite disparar a mano los
 * eventos `message`/`error` que dispararía el navegador.
 */
describe('PuntosService', () => {
  let service: PuntosService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/api`;

  class FakeEventSource {
    static ultimaInstancia: FakeEventSource | null = null;
    private listeners: Record<string, Array<(ev: MessageEvent) => void>> = {};
    onerror: (() => void) | null = null;

    constructor(public url: string) {
      FakeEventSource.ultimaInstancia = this;
    }

    addEventListener(type: string, listener: (ev: MessageEvent) => void): void {
      (this.listeners[type] ??= []).push(listener);
    }

    emitirPuntos(dataCrudo: string): void {
      const ev = { data: dataCrudo } as MessageEvent;
      this.listeners['puntos']?.forEach(listener => listener(ev));
    }

    emitirError(): void {
      this.onerror?.();
    }
  }

  let originalEventSource: typeof EventSource;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(PuntosService);
    httpMock = TestBed.inject(HttpTestingController);

    originalEventSource = (globalThis as any).EventSource;
    (globalThis as any).EventSource = FakeEventSource;
    FakeEventSource.ultimaInstancia = null;
  });

  afterEach(() => {
    httpMock.verify();
    (globalThis as any).EventSource = originalEventSource;
  });

  it('getUsuarioPorId hace GET a /api/usuarios/{id}', () => {
    service.getUsuarioPorId(5).subscribe();
    const req = httpMock.expectOne(`${apiUrl}/usuarios/5`);
    expect(req.request.method).toBe('GET');
    req.flush({ id: 5, nombre: 'Ana', email: 'ana@test.com', puntos: 10 });
  });

  it('identificarUsuarioPorQr hace POST con el qr en el body', () => {
    service.identificarUsuarioPorQr('QR-ABC').subscribe();
    const req = httpMock.expectOne(`${apiUrl}/usuarios/identificar-qr`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ qr: 'QR-ABC' });
    req.flush({ id: 5, nombre: 'Ana', email: 'ana@test.com', puntos: 10 });
  });

  it('getPuntosPorRestaurante hace GET a /api/puntos/{usuarioId}/{restauranteId}', () => {
    service.getPuntosPorRestaurante(5, 10).subscribe();
    const req = httpMock.expectOne(`${apiUrl}/puntos/5/10`);
    expect(req.request.method).toBe('GET');
    req.flush({ puntos: 42 });
  });

  it('getTotalPuntos hace GET a /api/puntos/{usuarioId}/total', () => {
    service.getTotalPuntos(5).subscribe();
    const req = httpMock.expectOne(`${apiUrl}/puntos/5/total`);
    expect(req.request.method).toBe('GET');
    req.flush({ puntos: 100 });
  });

  it('getResumenFidelidad hace GET a /api/puntos/{usuarioId}/resumen', () => {
    service.getResumenFidelidad(5).subscribe();
    const req = httpMock.expectOne(`${apiUrl}/puntos/5/resumen`);
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  it('sumarPuntos hace POST a /api/puntos con el payload completo', () => {
    const payload = { usuarioId: 5, restauranteId: 10, monto: 20, puntos: 2 };
    service.sumarPuntos(payload).subscribe();
    const req = httpMock.expectOne(`${apiUrl}/puntos`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({});
  });

  it('sorpresaDelDia hace POST a /api/puntos/sorpresa sin body', () => {
    service.sorpresaDelDia().subscribe();
    const req = httpMock.expectOne(`${apiUrl}/puntos/sorpresa`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({});
    req.flush({ premio: 1, puntos: 50 });
  });

  it('reclamarPasaporte hace POST a /api/puntos/{usuarioId}/pasaporte/reclamar', () => {
    service.reclamarPasaporte(5).subscribe();
    const req = httpMock.expectOne(`${apiUrl}/puntos/5/pasaporte/reclamar`);
    expect(req.request.method).toBe('POST');
    req.flush({ premio: 1, puntos: 60 });
  });

  it('getRecomendacion hace GET a /api/puntos/{usuarioId}/recomendacion con lat/lng en la query', () => {
    service.getRecomendacion(5, 40.1, -3.7).subscribe();
    const req = httpMock.expectOne(`${apiUrl}/puntos/5/recomendacion?lat=40.1&lng=-3.7`);
    expect(req.request.method).toBe('GET');
    req.flush({});
  });

  describe('streamPuntos', () => {
    it('abre el EventSource con la URL correcta y el token codificado en la query', () => {
      service.streamPuntos(5, 'token con espacios', () => {});

      expect(FakeEventSource.ultimaInstancia).not.toBeNull();
      expect(FakeEventSource.ultimaInstancia!.url).toBe(
        `${environment.apiUrl}/api/puntos/5/stream?token=token%20con%20espacios`
      );
    });

    it('el primer evento solo fija el valor previo, sin disparar onDelta (no hay delta sin un valor anterior)', () => {
      const onDelta = jasmine.createSpy('onDelta');
      service.streamPuntos(5, 'tok', onDelta);

      FakeEventSource.ultimaInstancia!.emitirPuntos(JSON.stringify({ puntos: 100 }));

      expect(onDelta).not.toHaveBeenCalled();
    });

    it('un segundo evento con puntos distintos dispara onDelta con la diferencia exacta', () => {
      const onDelta = jasmine.createSpy('onDelta');
      service.streamPuntos(5, 'tok', onDelta);
      const fuente = FakeEventSource.ultimaInstancia!;

      fuente.emitirPuntos(JSON.stringify({ puntos: 100 }));
      fuente.emitirPuntos(JSON.stringify({ puntos: 135 }));

      expect(onDelta).toHaveBeenCalledOnceWith(35);
    });

    it('un delta puede ser negativo (canje que resta puntos)', () => {
      const onDelta = jasmine.createSpy('onDelta');
      service.streamPuntos(5, 'tok', onDelta);
      const fuente = FakeEventSource.ultimaInstancia!;

      fuente.emitirPuntos(JSON.stringify({ puntos: 100 }));
      fuente.emitirPuntos(JSON.stringify({ puntos: 80 }));

      expect(onDelta).toHaveBeenCalledOnceWith(-20);
    });

    it('un evento con el mismo saldo que el anterior no dispara onDelta', () => {
      const onDelta = jasmine.createSpy('onDelta');
      service.streamPuntos(5, 'tok', onDelta);
      const fuente = FakeEventSource.ultimaInstancia!;

      fuente.emitirPuntos(JSON.stringify({ puntos: 100 }));
      fuente.emitirPuntos(JSON.stringify({ puntos: 100 }));

      expect(onDelta).not.toHaveBeenCalled();
    });

    it('un evento con JSON ilegible se ignora sin lanzar y sin alterar el valor previo', () => {
      const onDelta = jasmine.createSpy('onDelta');
      service.streamPuntos(5, 'tok', onDelta);
      const fuente = FakeEventSource.ultimaInstancia!;

      fuente.emitirPuntos(JSON.stringify({ puntos: 100 }));
      expect(() => fuente.emitirPuntos('no es json')).not.toThrow();
      fuente.emitirPuntos(JSON.stringify({ puntos: 150 }));

      // El evento ilegible no debió tocar "previo": el delta sigue siendo 100 -> 150.
      expect(onDelta).toHaveBeenCalledOnceWith(50);
    });

    it('un fallo del EventSource llama a onError si se proporcionó', () => {
      const onError = jasmine.createSpy('onError');
      service.streamPuntos(5, 'tok', () => {}, onError);

      FakeEventSource.ultimaInstancia!.emitirError();

      expect(onError).toHaveBeenCalledTimes(1);
    });

    it('un fallo del EventSource sin onError no lanza ninguna excepción', () => {
      service.streamPuntos(5, 'tok', () => {});

      expect(() => FakeEventSource.ultimaInstancia!.emitirError()).not.toThrow();
    });
  });
});
