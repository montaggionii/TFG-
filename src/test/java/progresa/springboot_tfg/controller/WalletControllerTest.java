package progresa.springboot_tfg.controller;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import progresa.springboot_tfg.entity.Usuario;
import progresa.springboot_tfg.exception.BadRequestException;
import progresa.springboot_tfg.exception.ResourceNotFoundException;
import progresa.springboot_tfg.exception.WalletNotConfiguredException;
import progresa.springboot_tfg.service.GoogleWalletService;
import progresa.springboot_tfg.service.WalletPassService;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * AGT-062 — WalletController (GET /api/wallet/pass) no tenía ningún test
 * propio. Igual que el resto de controladores ya cubiertos (Favorito/Canje/
 * Puntos/...), identifica siempre al usuario por el email del JWT
 * (Authentication), nunca por un id del body o la ruta; esta prueba fija
 * tanto esa delegación como las cabeceras HTTP del .pkpass descargado y la
 * propagación de los errores de WalletPassService (ya cubiertos a nivel de
 * servicio en WalletPassServiceTest, pero nunca a través del controlador).
 *
 * `enlaceGoogleWallet` (GET /api/wallet/google) se añadió después (#63,
 * Google Wallet) con el mismo patrón de ownership por JWT; se cubre aquí
 * mismo en vez de en un fichero aparte.
 */
@ExtendWith(MockitoExtension.class)
class WalletControllerTest {

    @Mock
    private WalletPassService walletPassService;

    @Mock
    private GoogleWalletService googleWalletService;

    private WalletController controller;

    @BeforeEach
    void setUp() {
        controller = new WalletController(walletPassService, googleWalletService);
    }

    private Authentication authComo(String email) {
        Authentication authentication = mock(Authentication.class);
        when(authentication.getName()).thenReturn(email);
        return authentication;
    }

    private Usuario usuarioConId(Long id) {
        Usuario usuario = new Usuario();
        usuario.setId(id);
        return usuario;
    }

    @Test
    void descargarPassUsaSiempreElUsuarioDelJwtYDevuelveElPkpassConLasCabecerasCorrectas() {
        Authentication authentication = authComo("cliente@test.com");
        Usuario usuario = usuarioConId(5L);
        byte[] pkpass = {1, 2, 3, 4};
        when(walletPassService.obtenerCliente("cliente@test.com")).thenReturn(usuario);
        when(walletPassService.generarPkpass(usuario)).thenReturn(pkpass);

        ResponseEntity<byte[]> res = controller.descargarPass(authentication);

        assertThat(res.getStatusCode().value()).isEqualTo(200);
        assertThat(res.getBody()).isEqualTo(pkpass);
        assertThat(res.getHeaders().getContentType()).isEqualTo(
                org.springframework.http.MediaType.parseMediaType("application/vnd.apple.pkpass"));
        assertThat(res.getHeaders().getContentDisposition().getFilename()).isEqualTo("FidelyFood.pkpass");
    }

    @Test
    void descargarPassUsaElUsuarioDelJwtAunqueOtroClienteTengaUnIdDistinto() {
        Authentication authentication = authComo("otro@test.com");
        Usuario usuario = usuarioConId(99L);
        when(walletPassService.obtenerCliente("otro@test.com")).thenReturn(usuario);
        when(walletPassService.generarPkpass(usuario)).thenReturn(new byte[0]);

        controller.descargarPass(authentication);

        verify(walletPassService).obtenerCliente("otro@test.com");
        verify(walletPassService, never()).obtenerCliente(eq("cliente@test.com"));
        verify(walletPassService).generarPkpass(usuario);
    }

    @Test
    void descargarPassPropagaNotFoundSiElUsuarioDelJwtNoExisteYNuncaLlamaAGenerarPkpass() {
        Authentication authentication = authComo("fantasma@test.com");
        when(walletPassService.obtenerCliente("fantasma@test.com"))
                .thenThrow(new ResourceNotFoundException("Usuario no encontrado"));

        assertThatThrownBy(() -> controller.descargarPass(authentication))
                .isInstanceOf(ResourceNotFoundException.class);

        verify(walletPassService, never()).generarPkpass(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void descargarPassPropagaBadRequestSiElAutenticadoNoEsUnCliente() {
        Authentication authentication = authComo("restaurante@test.com");
        when(walletPassService.obtenerCliente("restaurante@test.com"))
                .thenThrow(new BadRequestException("Solo los clientes tienen pase de fidelización en Wallet"));

        assertThatThrownBy(() -> controller.descargarPass(authentication))
                .isInstanceOf(BadRequestException.class);

        verify(walletPassService, never()).generarPkpass(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void descargarPassPropagaWalletNotConfiguredSiFaltaElCertificado() {
        Authentication authentication = authComo("cliente@test.com");
        Usuario usuario = usuarioConId(5L);
        when(walletPassService.obtenerCliente("cliente@test.com")).thenReturn(usuario);
        when(walletPassService.generarPkpass(usuario))
                .thenThrow(new WalletNotConfiguredException("La descarga del pase de Wallet no está configurada"));

        assertThatThrownBy(() -> controller.descargarPass(authentication))
                .isInstanceOf(WalletNotConfiguredException.class);
    }

    @Test
    void enlaceGoogleWalletUsaSiempreElUsuarioDelJwtYDevuelveElSaveUrl() {
        Authentication authentication = authComo("cliente@test.com");
        Usuario usuario = usuarioConId(5L);
        when(walletPassService.obtenerCliente("cliente@test.com")).thenReturn(usuario);
        when(googleWalletService.generarEnlaceGuardar(usuario))
                .thenReturn("https://pay.google.com/gp/v/save/abc");

        ResponseEntity<Map<String, String>> res = controller.enlaceGoogleWallet(authentication);

        assertThat(res.getStatusCode().value()).isEqualTo(200);
        assertThat(res.getBody()).containsEntry("saveUrl", "https://pay.google.com/gp/v/save/abc");
    }

    @Test
    void enlaceGoogleWalletUsaElUsuarioDelJwtAunqueOtroClienteTengaUnIdDistinto() {
        Authentication authentication = authComo("otro@test.com");
        Usuario usuario = usuarioConId(99L);
        when(walletPassService.obtenerCliente("otro@test.com")).thenReturn(usuario);
        when(googleWalletService.generarEnlaceGuardar(usuario)).thenReturn("https://pay.google.com/gp/v/save/xyz");

        controller.enlaceGoogleWallet(authentication);

        verify(walletPassService).obtenerCliente("otro@test.com");
        verify(walletPassService, never()).obtenerCliente(eq("cliente@test.com"));
        verify(googleWalletService).generarEnlaceGuardar(usuario);
    }

    @Test
    void enlaceGoogleWalletPropagaNotFoundSiElUsuarioDelJwtNoExisteYNuncaLlamaAGenerarEnlace() {
        Authentication authentication = authComo("fantasma@test.com");
        when(walletPassService.obtenerCliente("fantasma@test.com"))
                .thenThrow(new ResourceNotFoundException("Usuario no encontrado"));

        assertThatThrownBy(() -> controller.enlaceGoogleWallet(authentication))
                .isInstanceOf(ResourceNotFoundException.class);

        verify(googleWalletService, never()).generarEnlaceGuardar(org.mockito.ArgumentMatchers.any());
    }

    @Test
    void enlaceGoogleWalletPropagaWalletNotConfiguredSiFaltaLaConfiguracion() {
        Authentication authentication = authComo("cliente@test.com");
        Usuario usuario = usuarioConId(5L);
        when(walletPassService.obtenerCliente("cliente@test.com")).thenReturn(usuario);
        when(googleWalletService.generarEnlaceGuardar(usuario))
                .thenThrow(new WalletNotConfiguredException("Google Wallet no está configurado en el servidor"));

        assertThatThrownBy(() -> controller.enlaceGoogleWallet(authentication))
                .isInstanceOf(WalletNotConfiguredException.class);
    }
}
