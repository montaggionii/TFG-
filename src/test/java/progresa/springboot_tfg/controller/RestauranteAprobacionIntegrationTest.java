package progresa.springboot_tfg.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import progresa.springboot_tfg.dao.RestauranteDAO;
import progresa.springboot_tfg.security.JwtUtil;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Flujo completo de aprobación de restaurantes (alta pública → pendiente → aprobación del
 * admin → operativo → desactivación) con la cadena de seguridad real sobre H2 (perfil test).
 */
@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class RestauranteAprobacionIntegrationTest {

    private static final String PASSWORD = "Password-de-test-123";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private JwtUtil jwtUtil;
    @Autowired private RestauranteDAO restauranteDAO;

    private String adminToken() {
        return "Bearer " + jwtUtil.generateToken("admin@fidelyfood.local", "ROLE_ADMIN");
    }

    private long registrar(String email) throws Exception {
        mockMvc.perform(post("/api/auth/register-restaurante")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of(
                                "nombre", "Pendiente " + email, "email", email, "password", PASSWORD,
                                "ciudad", "Madrid"))))
                .andExpect(status().isOk());
        return restauranteDAO.findByEmail(email).orElseThrow().getId();
    }

    private String login(String email, int esperado) throws Exception {
        var res = mockMvc.perform(post("/api/auth/login-restaurante")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", PASSWORD))))
                .andExpect(status().is(esperado))
                .andReturn();
        JsonNode body = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
        return body.has("token") ? body.get("token").asText() : body.path("message").asText();
    }

    private void cambiarEstado(long id, boolean activo) throws Exception {
        mockMvc.perform(patch("/api/admin/businesses/" + id + "/status")
                        .header("Authorization", adminToken())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":" + activo + "}"))
                .andExpect(status().isOk());
    }

    private boolean apareceEnCatalogo(long id) throws Exception {
        String json = mockMvc.perform(get("/api/restaurantes")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8);
        for (JsonNode r : objectMapper.readTree(json)) {
            if (r.get("id").asLong() == id) return true;
        }
        return false;
    }

    @Test
    void altaPublicaQuedaPendienteYNoPuedeEntrarNiApareceEnElCatalogo() throws Exception {
        String email = "pend-" + UUID.randomUUID() + "@test.fidelyfood.local";
        long id = registrar(email);

        String mensaje = login(email, 403);
        assertTrue(mensaje.contains("pendiente de aprobación"), mensaje);
        assertFalse(apareceEnCatalogo(id));
        mockMvc.perform(get("/api/restaurantes/" + id)).andExpect(status().isNotFound());

        // El admin lo ve como pendiente en su panel
        mockMvc.perform(get("/api/admin/businesses/" + id).header("Authorization", adminToken()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.pendingApproval").value(true));
    }

    @Test
    void passwordIncorrectaEnUnoPendienteSigueSiendo401() throws Exception {
        String email = "pend401-" + UUID.randomUUID() + "@test.fidelyfood.local";
        registrar(email);
        mockMvc.perform(post("/api/auth/login-restaurante")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", "incorrecta"))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void trasLaAprobacionEntraYOperaYAlDesactivarloSuTokenDejaDeValer() throws Exception {
        String email = "apr-" + UUID.randomUUID() + "@test.fidelyfood.local";
        long id = registrar(email);

        cambiarEstado(id, true);
        mockMvc.perform(get("/api/admin/businesses/" + id).header("Authorization", adminToken()))
                .andExpect(jsonPath("$.pendingApproval").value(false));

        String token = login(email, 200);
        assertTrue(apareceEnCatalogo(id));
        mockMvc.perform(post("/api/promociones").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Café\",\"tipo\":\"GANAR\",\"puntosOtorgados\":5}"))
                .andExpect(status().isOk());

        // Desactivado: el token emitido antes ya no autentica y el login explica el motivo
        cambiarEstado(id, false);
        mockMvc.perform(post("/api/promociones").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"titulo\":\"Otra\",\"tipo\":\"GANAR\",\"puntosOtorgados\":5}"))
                .andExpect(status().isUnauthorized());
        login(email, 403);
        assertFalse(apareceEnCatalogo(id));

        // Un negocio desactivado por el admin no figura como "pendiente"
        mockMvc.perform(get("/api/admin/businesses/" + id).header("Authorization", adminToken()))
                .andExpect(jsonPath("$.pendingApproval").value(false));
    }
}
