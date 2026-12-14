package progresa.springboot_tfg.controller;

import org.springframework.core.io.ClassPathResource;
import org.springframework.http.CacheControl;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import progresa.springboot_tfg.entity.Usuario;
import progresa.springboot_tfg.security.SecurityUtils;
import progresa.springboot_tfg.service.GoogleWalletService;
import progresa.springboot_tfg.service.WalletPassService;

import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Tarjeta de fidelización del cliente en las carteras del móvil:
 * - Apple Wallet: descarga del .pkpass (Safari lo ofrece como
 *   "Añadir a Apple Wallet").
 * - Google Wallet: enlace firmado "Guardar en Google Wallet".
 */
@RestController
@RequestMapping("/api/wallet")
public class WalletController {

    private final WalletPassService walletPassService;

    private final GoogleWalletService googleWalletService;

    public WalletController(WalletPassService walletPassService, GoogleWalletService googleWalletService) {
        this.walletPassService = walletPassService;
        this.googleWalletService = googleWalletService;
    }

    @GetMapping("/pass")
    public ResponseEntity<byte[]> descargarPass(Authentication authentication) {
        String email = SecurityUtils.email(authentication);
        Usuario cliente = walletPassService.obtenerCliente(email);
        byte[] pkpass = walletPassService.generarPkpass(cliente);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.parseMediaType("application/vnd.apple.pkpass"));
        headers.setContentDisposition(ContentDisposition.attachment().filename("FidelyFood.pkpass").build());
        return ResponseEntity.ok().headers(headers).body(pkpass);
    }

    /**
     * Enlace "Guardar en Google Wallet" del cliente autenticado. Se pide con
     * la cabecera Authorization normal (no con ?token=) y la app abre la URL.
     */
    @GetMapping("/google")
    public ResponseEntity<Map<String, String>> enlaceGoogleWallet(Authentication authentication) {
        String email = SecurityUtils.email(authentication);
        Usuario cliente = walletPassService.obtenerCliente(email);
        return ResponseEntity.ok(Map.of("saveUrl", googleWalletService.generarEnlaceGuardar(cliente)));
    }

    /**
     * Logo público del programa: Google Wallet lo descarga desde sus
     * servidores para pintar la tarjeta, así que no puede pedir JWT.
     */
    @GetMapping(value = "/logo.png", produces = MediaType.IMAGE_PNG_VALUE)
    public ResponseEntity<byte[]> logo() throws IOException {
        try (InputStream in = new ClassPathResource("wallet/logo.png").getInputStream()) {
            return ResponseEntity.ok()
                    .cacheControl(CacheControl.maxAge(1, TimeUnit.DAYS).cachePublic())
                    .body(in.readAllBytes());
        }
    }
}
