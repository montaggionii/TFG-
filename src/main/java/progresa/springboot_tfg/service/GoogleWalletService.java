package progresa.springboot_tfg.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.JWSHeader;
import com.nimbusds.jose.crypto.RSASSASigner;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import progresa.springboot_tfg.entity.Usuario;
import progresa.springboot_tfg.exception.WalletNotConfiguredException;

import java.nio.file.Files;
import java.nio.file.Path;
import java.security.KeyFactory;
import java.security.interfaces.RSAPrivateKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.util.Base64;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Genera el enlace «Guardar en Google Wallet» de la tarjeta de fidelización
 * del cliente: una tarjeta de fidelización (loyalty) con el saldo de puntos,
 * el nombre y el mismo QR que el restaurante escanea en caja.
 *
 * El enlace es https://pay.google.com/gp/v/save/{jwt}, donde el JWT
 * (RS256) lo firma la cuenta de servicio de Google Cloud asociada al emisor
 * de la Google Wallet API e incluye la clase y el objeto del pase. Google
 * los crea al guardar el pase; no hace falta llamar antes a la API REST.
 *
 * Configuración (variables de entorno, nunca en el repositorio):
 * APP_GOOGLE_WALLET_ISSUER_ID y APP_GOOGLE_WALLET_KEY_PATH (JSON de la
 * cuenta de servicio). Sin ellas se lanza {@link WalletNotConfiguredException}
 * (503), igual que el pase de Apple.
 */
@Service
public class GoogleWalletService {

    private static final Logger log = LoggerFactory.getLogger(GoogleWalletService.class);
    public static final String SAVE_URL_PREFIX = "https://pay.google.com/gp/v/save/";

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Value("${app.google-wallet.issuer-id:}")
    private String issuerId;

    @Value("${app.google-wallet.key-path:}")
    private String keyPath;

    @Value("${app.google-wallet.class-suffix:fidelyfood_loyalty}")
    private String classSuffix;

    @Value("${app.google-wallet.logo-url:}")
    private String logoUrl;

    @Value("${app.base-url:http://localhost:8081}")
    private String baseUrl;

    /**
     * Devuelve el enlace firmado para añadir la tarjeta a Google Wallet.
     */
    public String generarEnlaceGuardar(Usuario usuario) {
        if (vacio(issuerId) || vacio(keyPath)) {
            throw new WalletNotConfiguredException(
                    "Google Wallet no está configurado en el servidor. "
                            + "Define APP_GOOGLE_WALLET_ISSUER_ID y APP_GOOGLE_WALLET_KEY_PATH "
                            + "(JSON de la cuenta de servicio de la Google Wallet API).");
        }

        CuentaServicio cuenta = cargarCuentaServicio();

        try {
            JWTClaimsSet claims = new JWTClaimsSet.Builder()
                    .issuer(cuenta.email())
                    .audience("google")
                    .issueTime(new Date())
                    .claim("typ", "savetowallet")
                    .claim("origins", List.of())
                    .claim("payload", construirPayload(usuario))
                    .build();

            SignedJWT jwt = new SignedJWT(new JWSHeader.Builder(JWSAlgorithm.RS256).build(), claims);
            jwt.sign(new RSASSASigner(cuenta.clavePrivada()));
            return SAVE_URL_PREFIX + jwt.serialize();
        } catch (JOSEException e) {
            throw new IllegalStateException("No se pudo firmar el pase de Google Wallet: " + e.getMessage(), e);
        }
    }

    /**
     * Clase (diseño común del programa) y objeto (tarjeta del cliente) que
     * viajan dentro del JWT. Visible para pruebas.
     */
    Map<String, Object> construirPayload(Usuario usuario) {
        String classId = issuerId + "." + limpiarId(classSuffix);
        String objectId = issuerId + "." + limpiarId(usuario.getQrCode());

        Map<String, Object> clase = new LinkedHashMap<>();
        clase.put("id", classId);
        clase.put("issuerName", "FidelyFood");
        clase.put("programName", "FidelyFood");
        clase.put("programLogo", Map.of("sourceUri", Map.of("uri", urlLogo())));
        clase.put("hexBackgroundColor", "#FF6941");
        clase.put("reviewStatus", "UNDER_REVIEW");

        Map<String, Object> objeto = new LinkedHashMap<>();
        objeto.put("id", objectId);
        objeto.put("classId", classId);
        objeto.put("state", "ACTIVE");
        objeto.put("accountId", usuario.getQrCode());
        objeto.put("accountName", usuario.getNombre());
        objeto.put("loyaltyPoints", Map.of(
                "label", "Puntos",
                "balance", Map.of("int", usuario.getPuntos())));
        objeto.put("barcode", Map.of(
                "type", "QR_CODE",
                "value", usuario.getQrCode()));

        return Map.of(
                "loyaltyClasses", List.of(clase),
                "loyaltyObjects", List.of(objeto));
    }

    private String urlLogo() {
        if (!vacio(logoUrl)) {
            return logoUrl;
        }
        String base = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        return base + "/api/wallet/logo.png";
    }

    private CuentaServicio cargarCuentaServicio() {
        try {
            JsonNode json = objectMapper.readTree(Files.readString(Path.of(keyPath)));
            String email = json.path("client_email").asText("");
            String pem = json.path("private_key").asText("");
            if (email.isBlank() || pem.isBlank()) {
                throw new IllegalArgumentException("faltan client_email o private_key");
            }
            String base64 = pem
                    .replace("-----BEGIN PRIVATE KEY-----", "")
                    .replace("-----END PRIVATE KEY-----", "")
                    .replaceAll("\\s", "");
            RSAPrivateKey clave = (RSAPrivateKey) KeyFactory.getInstance("RSA")
                    .generatePrivate(new PKCS8EncodedKeySpec(Base64.getDecoder().decode(base64)));
            return new CuentaServicio(email, clave);
        } catch (Exception e) {
            log.error("No se pudo cargar la cuenta de servicio de Google Wallet: {}", e.getMessage());
            throw new WalletNotConfiguredException(
                    "La cuenta de servicio de Google Wallet no es válida. Revisa APP_GOOGLE_WALLET_KEY_PATH.");
        }
    }

    /** Google solo admite letras, números, '.', '_' y '-' en los identificadores. */
    static String limpiarId(String valor) {
        return valor == null ? "" : valor.replaceAll("[^A-Za-z0-9._-]", "_");
    }

    private static boolean vacio(String valor) {
        return valor == null || valor.isBlank();
    }

    private record CuentaServicio(String email, RSAPrivateKey clavePrivada) {
    }
}
