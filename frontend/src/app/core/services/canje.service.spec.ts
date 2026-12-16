import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CanjeService } from './canje.service';
import { environment } from '../../../environments/environment';

describe('CanjeService', () => {
  let service: CanjeService;
  let httpMock: HttpTestingController;
  const apiUrl = `${environment.apiUrl}/api/canjes`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(CanjeService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  describe('canjear', () => {
    it('hace POST con el promocionId en el body', () => {
      service.canjear(7).subscribe();

      const req = httpMock.expectOne(apiUrl);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ promocionId: 7 });
      req.flush({ id: 1, titulo: 't', puntosGastados: 10, codigo: 'CANJE:1:abc', expiraEn: 600, estado: 'PENDIENTE' });
    });
  });

  describe('estado', () => {
    it('hace GET al canje por id', () => {
      service.estado(5).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/5`);
      expect(req.request.method).toBe('GET');
      req.flush({ id: 5, titulo: 't', puntosGastados: 10, codigo: 'CANJE:5:abc', expiraEn: 300, estado: 'PENDIENTE' });
    });
  });

  describe('cancelar', () => {
    it('hace POST sin body al endpoint de cancelar y devuelve los puntos recuperados', () => {
      service.cancelar(9).subscribe();

      const req = httpMock.expectOne(`${apiUrl}/9/cancelar`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({});
      req.flush({ puntosDevueltos: 10 });
    });
  });

  describe('validar', () => {
    it('extrae el canjeId del código CANJE:<id>:<token> y lo usa en la URL', () => {
      service.validar('CANJE:42:tok123').subscribe();

      const req = httpMock.expectOne(`${apiUrl}/42/validar`);
      expect(req.request.method).toBe('POST');
      expect(req.request.body).toEqual({ codigo: 'CANJE:42:tok123' });
      req.flush({ id: 42, estado: 'VALIDADO', titulo: 't', cliente: 'c', puntosGastados: 10 });
    });

    it('un código con un token que a su vez contiene ":" no cambia el id extraído (solo usa el segundo trozo)', () => {
      service.validar('CANJE:13:parte1:parte2').subscribe();

      const req = httpMock.expectOne(`${apiUrl}/13/validar`);
      expect(req.request.body).toEqual({ codigo: 'CANJE:13:parte1:parte2' });
      req.flush({});
    });

    it('un código sin el formato esperado (QR ajeno o roto) produce un id NaN en vez de fallar antes de llamar al backend', () => {
      service.validar('cualquier-texto-sin-dos-puntos').subscribe({ next: () => {}, error: () => {} });

      const req = httpMock.expectOne(`${apiUrl}/NaN/validar`);
      expect(req.request.method).toBe('POST');
      req.flush({}, { status: 404, statusText: 'Not Found' });
    });
  });
});
