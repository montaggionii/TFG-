import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { WalletService } from './wallet.service';
import { environment } from '../../../environments/environment';

/**
 * @capacitor/browser expone `Browser` como un Proxy (registerPlugin en
 * @capacitor/core, igual que @capacitor/geolocation, ver
 * geolocation.service.spec.ts): su trap `get` genera un wrapper nuevo en
 * cada acceso, así que spyOn(Browser, 'open') no tiene ningún efecto real.
 * La implementación web real (BrowserWeb.open) llama a window.open(url,
 * windowName), así que estos tests mockean ese nivel.
 */
describe('WalletService', () => {
  let service: WalletService;

  beforeEach(() => {
    localStorage.removeItem('token');
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(WalletService);
  });

  afterEach(() => {
    localStorage.removeItem('token');
  });

  describe('addToWallet', () => {
    it('abre la URL del pase con el token de localStorage en la query', async () => {
      localStorage.setItem('token', 'tok123');
      const openSpy = spyOn(window, 'open').and.returnValue(null);

      await service.addToWallet();

      expect(openSpy).toHaveBeenCalledWith(`${environment.apiUrl}/api/wallet/pass?token=tok123`, '_blank');
    });

    it('codifica caracteres especiales del token en la URL (evita romper la query string)', async () => {
      localStorage.setItem('token', 'a.b+c/d=e&f');
      const openSpy = spyOn(window, 'open').and.returnValue(null);

      await service.addToWallet();

      const expectedUrl = `${environment.apiUrl}/api/wallet/pass?token=${encodeURIComponent('a.b+c/d=e&f')}`;
      expect(openSpy).toHaveBeenCalledWith(expectedUrl, '_blank');
    });

    it('no abre nada si no hay token en localStorage (usuario no autenticado)', async () => {
      const openSpy = spyOn(window, 'open').and.returnValue(null);

      await service.addToWallet();

      expect(openSpy).not.toHaveBeenCalled();
    });
  });
});
