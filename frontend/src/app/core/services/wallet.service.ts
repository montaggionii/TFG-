import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Browser } from '@capacitor/browser';
import { Capacitor } from '@capacitor/core';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

export type WalletDisponible = 'apple' | 'google';

/**
 * Tarjeta de fidelización del cliente en la cartera del móvil.
 *
 * - Apple Wallet: abre el .pkpass generado por el backend; Safari lo ofrece
 *   como "Añadir a Apple Wallet". El JWT viaja como ?token= porque el pase
 *   se abre como enlace directo y no puede llevar cabeceras (el backend solo
 *   lo acepta así para /api/wallet/pass).
 * - Google Wallet: pide al backend (con la cabecera Authorization normal) el
 *   enlace firmado "Guardar en Google Wallet" y lo abre.
 */
@Injectable({ providedIn: 'root' })
export class WalletService {

  private http = inject(HttpClient);

  /** Carteras que tiene sentido ofrecer en este dispositivo. */
  disponibles(plataforma = Capacitor.getPlatform(), userAgent = navigator.userAgent): WalletDisponible[] {
    if (plataforma === 'ios') return ['apple'];
    if (plataforma === 'android') return ['google'];
    if (/iPhone|iPad|iPod/i.test(userAgent)) return ['apple'];
    if (/Android/i.test(userAgent)) return ['google'];
    return ['apple', 'google'];
  }

  async addToAppleWallet(): Promise<void> {
    const token = localStorage.getItem('token');
    if (!token) throw new Error('Sesión no iniciada');

    const url = `${environment.apiUrl}/api/wallet/pass?token=${encodeURIComponent(token)}`;
    await Browser.open({ url });
  }

  async addToGoogleWallet(): Promise<void> {
    const { saveUrl } = await firstValueFrom(
      this.http.get<{ saveUrl: string }>(`${environment.apiUrl}/api/wallet/google`)
    );
    await Browser.open({ url: saveUrl });
  }
}
