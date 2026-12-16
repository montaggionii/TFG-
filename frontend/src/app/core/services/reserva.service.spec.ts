import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ReservaService } from './reserva.service';
import { environment } from '../../../environments/environment';

describe('ReservaService', () => {
  let service: ReservaService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/api/reservas`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(ReservaService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('crear', () => {
    it('hace POST con los datos de la reserva en el body', () => {
      const datos = { restauranteId: 3, fecha: '2026-12-20T20:00:00Z', personas: 2, notas: 'ventana' };
      service.crear(datos).subscribe();

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual(datos);
      req.flush({ id: 1, fecha: datos.fecha, personas: 2, estado: 'PENDING' });
    });

    it('no exige "notas": el body solo lleva lo que se le pasa', () => {
      const datos = { restauranteId: 3, fecha: '2026-12-20T20:00:00Z', personas: 4 };
      service.crear(datos).subscribe();

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.body).toEqual(datos);
      req.flush({ id: 2, fecha: datos.fecha, personas: 4, estado: 'PENDING' });
    });
  });

  describe('mias', () => {
    it('hace GET a /mias', () => {
      service.mias().subscribe();

      const req = httpMock.expectOne(`${apiUrl}/mias`);
      expect(req.request.method).toBe('GET');
      req.flush([{ id: 1, fecha: '2026-12-20T20:00:00Z', personas: 2, estado: 'PENDING' }]);
    });
  });

  describe('cancelar', () => {
    it('hace POST sin body al endpoint de cancelar de la reserva', () => {
      service.cancelar(7).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/7/cancelar`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush({ id: 7, fecha: '2026-12-20T20:00:00Z', personas: 2, estado: 'CANCELLED' });
    });
  });

  describe('delRestaurante', () => {
    it('hace GET a /restaurante', () => {
      service.delRestaurante().subscribe();

      const req = httpMock.expectOne(`${apiUrl}/restaurante`);
      expect(req.request.method).toBe('GET');
      req.flush([{ id: 1, fecha: '2026-12-20T20:00:00Z', personas: 2, estado: 'PENDING' }]);
    });
  });

  describe('cambiarEstado', () => {
    it('hace POST con el estado "CONFIRMED" en el body', () => {
      service.cambiarEstado(9, 'CONFIRMED').subscribe();

      const req = httpMock.expectOne(`${apiUrl}/9/estado`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ estado: 'CONFIRMED' });
      req.flush({ id: 9, fecha: '2026-12-20T20:00:00Z', personas: 2, estado: 'CONFIRMED' });
    });

    it('hace POST con el estado "CANCELLED" en el body', () => {
      service.cambiarEstado(9, 'CANCELLED').subscribe();

      const req = httpMock.expectOne(`${apiUrl}/9/estado`);
      expect(req.request.body).toEqual({ estado: 'CANCELLED' });
      req.flush({ id: 9, fecha: '2026-12-20T20:00:00Z', personas: 2, estado: 'CANCELLED' });
    });
  });
});
