import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WalletService } from './wallet.service';
import { environment } from '../../../environments/environment';

describe('WalletService', () => {
  let service: WalletService;
  let http: HttpTestingController;

  const UA_IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1';
  const UA_ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36';
  const UA_ESCRITORIO = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(WalletService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('ofrece solo Apple Wallet en la app de iOS y solo Google Wallet en Android', () => {
    expect(service.disponibles('ios', UA_ESCRITORIO)).toEqual(['apple']);
    expect(service.disponibles('android', UA_ESCRITORIO)).toEqual(['google']);
  });

  it('en la web decide por el navegador y en escritorio ofrece ambas', () => {
    expect(service.disponibles('web', UA_IPHONE)).toEqual(['apple']);
    expect(service.disponibles('web', UA_ANDROID)).toEqual(['google']);
    expect(service.disponibles('web', UA_ESCRITORIO)).toEqual(['apple', 'google']);
  });

  it('Google Wallet: pide el enlace al backend y lo abre', async () => {
    // En la web, @capacitor/browser abre la URL con window.open
    const abrir = spyOn(window, 'open').and.returnValue(null);
    const promesa = service.addToGoogleWallet();

    const req = http.expectOne(`${environment.apiUrl}/api/wallet/google`);
    expect(req.request.method).toBe('GET');
    expect(req.request.url).not.toContain('token=');
    req.flush({ saveUrl: 'https://pay.google.com/gp/v/save/abc' });

    await promesa;
    expect(abrir).toHaveBeenCalled();
    expect(abrir.calls.mostRecent().args[0]).toBe('https://pay.google.com/gp/v/save/abc');
  });

  it('Google Wallet: propaga el 503 para que la tarjeta muestre el aviso', async () => {
    const promesa = service.addToGoogleWallet();
    http.expectOne(`${environment.apiUrl}/api/wallet/google`)
      .flush({ message: 'no configurado' }, { status: 503, statusText: 'Service Unavailable' });
    await expectAsync(promesa).toBeRejected();
  });

  it('Apple Wallet sin sesión iniciada falla en vez de no hacer nada', async () => {
    localStorage.removeItem('token');
    await expectAsync(service.addToAppleWallet()).toBeRejected();
  });
});
