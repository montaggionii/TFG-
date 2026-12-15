package progresa.springboot_tfg.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Rutas de Wallet con la cadena de seguridad real. Perfil "test" (H2):
 * nunca la MySQL real. Sin credenciales de Wallet configuradas, ambas
 * carteras deben responder 503 con un mensaje claro.
 */
@SpringBootTest(properties = {
        "fidelyfood.admin.password=",
        "app.google-wallet.issuer-id=",
        "app.google-wallet.key-path=",
        "app.wallet.team-id=",
        "app.wallet.cert-path="
})
@AutoConfigureMockMvc
@ActiveProfiles("test")
class WalletIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private String tokenCliente() throws Exception {
        String email = "wallet-" + UUID.randomUUID() + "@test.fidelyfood.local";
        String password = "Password-de-test-123";
        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("nombre", "Cliente Wallet", "email", email, "password", password))))
                .andExpect(status().isOk());
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .get("token").asText();
    }

    @Test
    void googleWallet_sinToken_401() throws Exception {
        mockMvc.perform(get("/api/wallet/google")).andExpect(status().isUnauthorized());
    }

    @Test
    void googleWallet_sinConfigurar_503ConMensaje() throws Exception {
        mockMvc.perform(get("/api/wallet/google").header("Authorization", "Bearer " + tokenCliente()))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("Google Wallet")));
    }

    @Test
    void googleWallet_noAceptaTokenEnLaUrl() throws Exception {
        // Solo /api/wallet/pass (enlace directo de Safari) admite ?token=
        mockMvc.perform(get("/api/wallet/google").param("token", tokenCliente()))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void applePass_conTokenEnLaUrl_autenticaYResponde503SinCertificado() throws Exception {
        mockMvc.perform(get("/api/wallet/pass").param("token", tokenCliente()))
                .andExpect(status().isServiceUnavailable());
    }

    @Test
    void logo_esPublicoParaQueGoogleLoDescargue() throws Exception {
        mockMvc.perform(get("/api/wallet/logo.png"))
                .andExpect(status().isOk())
                .andExpect(content().contentType(MediaType.IMAGE_PNG));
    }
}
