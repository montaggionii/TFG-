package progresa.springboot_tfg.service;

import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.crypto.RSASSAVerifier;
import com.nimbusds.jwt.SignedJWT;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.test.util.ReflectionTestUtils;
import progresa.springboot_tfg.entity.Role;
import progresa.springboot_tfg.entity.Usuario;
import progresa.springboot_tfg.exception.WalletNotConfiguredException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.RSAPublicKey;
import java.util.Base64;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Tests del enlace "Guardar en Google Wallet". Usan una clave RSA generada
 * en el momento y un JSON de cuenta de servicio falso en un directorio
 * temporal: ninguna credencial real.
 */
class GoogleWalletServiceTest {

    private static final String ISSUER = "3388000000012345678";
    private static final String SA_EMAIL = "wallet-test@proyecto-falso.iam.gserviceaccount.com";

    @TempDir
    Path tmp;

    private Usuario cliente() {
        Usuario u = new Usuario();
        u.setId(7L);
        u.setNombre("Usuario Prueba");
        u.setEmail("prueba@test.com");
        u.setPuntos(42);
        u.setRole(Role.ROLE_USER);
        u.setQrCode("USER_7_abc123");
        return u;
    }

    private GoogleWalletService servicio(String issuer, String keyPath) {
        GoogleWalletService s = new GoogleWalletService();
        ReflectionTestUtils.setField(s, "issuerId", issuer);
        ReflectionTestUtils.setField(s, "keyPath", keyPath);
        ReflectionTestUtils.setField(s, "classSuffix", "fidelyfood_loyalty");
        ReflectionTestUtils.setField(s, "logoUrl", "");
        ReflectionTestUtils.setField(s, "baseUrl", "https://api.ejemplo.test/");
        return s;
    }

    private KeyPair claves() throws Exception {
        KeyPairGenerator gen = KeyPairGenerator.getInstance("RSA");
        gen.initialize(2048);
        return gen.generateKeyPair();
    }

    private Path cuentaServicioFalsa(KeyPair kp) throws Exception {
        String pem = "-----BEGIN PRIVATE KEY-----\n"
                + Base64.getMimeEncoder(64, "\n".getBytes()).encodeToString(kp.getPrivate().getEncoded())
                + "\n-----END PRIVATE KEY-----\n";
        String json = "{\"type\":\"service_account\",\"client_email\":\"" + SA_EMAIL + "\","
                + "\"private_key\":\"" + pem.replace("\n", "\\n") + "\"}";
        Path f = tmp.resolve("sa.json");
        Files.writeString(f, json);
        return f;
    }

    @Test
    void sinConfiguracion_lanzaWalletNotConfigured() {
        assertThatThrownBy(() -> servicio("", "").generarEnlaceGuardar(cliente()))
                .isInstanceOf(WalletNotConfiguredException.class)
                .hasMessageContaining("APP_GOOGLE_WALLET");
    }

    @Test
    void cuentaServicioIlegible_lanzaWalletNotConfigured() {
        assertThatThrownBy(() -> servicio(ISSUER, tmp.resolve("no-existe.json").toString())
                .generarEnlaceGuardar(cliente()))
                .isInstanceOf(WalletNotConfiguredException.class)
                .hasMessageContaining("APP_GOOGLE_WALLET_KEY_PATH");
    }

    @Test
    @SuppressWarnings("unchecked")
    void enlaceFirmado_llevaQrPuntosYNombreDelCliente() throws Exception {
        KeyPair kp = claves();
        String url = servicio(ISSUER, cuentaServicioFalsa(kp).toString()).generarEnlaceGuardar(cliente());

        assertThat(url).startsWith(GoogleWalletService.SAVE_URL_PREFIX);
        SignedJWT jwt = SignedJWT.parse(url.substring(GoogleWalletService.SAVE_URL_PREFIX.length()));

        // Firma RS256 verificable con la clave pública de la cuenta de servicio
        assertThat(jwt.getHeader().getAlgorithm()).isEqualTo(JWSAlgorithm.RS256);
        assertThat(jwt.verify(new RSASSAVerifier((RSAPublicKey) kp.getPublic()))).isTrue();

        var claims = jwt.getJWTClaimsSet();
        assertThat(claims.getIssuer()).isEqualTo(SA_EMAIL);
        assertThat(claims.getAudience()).containsExactly("google");
        assertThat(claims.getStringClaim("typ")).isEqualTo("savetowallet");

        Map<String, Object> payload = (Map<String, Object>) claims.getClaim("payload");
        Map<String, Object> clase = ((List<Map<String, Object>>) payload.get("loyaltyClasses")).get(0);
        Map<String, Object> objeto = ((List<Map<String, Object>>) payload.get("loyaltyObjects")).get(0);

        assertThat(clase.get("id")).isEqualTo(ISSUER + ".fidelyfood_loyalty");
        assertThat(clase.get("programLogo").toString()).contains("https://api.ejemplo.test/api/wallet/logo.png");
        assertThat(objeto.get("id")).isEqualTo(ISSUER + ".USER_7_abc123");
        assertThat(objeto.get("classId")).isEqualTo(clase.get("id"));
        assertThat(objeto.get("accountName")).isEqualTo("Usuario Prueba");

        Map<String, Object> barcode = (Map<String, Object>) objeto.get("barcode");
        assertThat(barcode.get("type")).isEqualTo("QR_CODE");
        assertThat(barcode.get("value")).isEqualTo("USER_7_abc123");

        Map<String, Object> puntos = (Map<String, Object>) objeto.get("loyaltyPoints");
        assertThat(((Map<String, Object>) puntos.get("balance")).get("int")).isEqualTo(42L);
    }

    @Test
    void limpiarId_sustituyeCaracteresNoPermitidos() {
        assertThat(GoogleWalletService.limpiarId("FF-1234 abc/é")).isEqualTo("FF-1234_abc__");
    }
}
