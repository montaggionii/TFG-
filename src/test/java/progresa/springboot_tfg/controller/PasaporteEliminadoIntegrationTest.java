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
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * El «Pasaporte de Sabor» se ha retirado: el resumen de fidelidad ya no lo incluye y el
 * endpoint para reclamar su premio ya no existe (no puede dar puntos). Perfil "test" (H2).
 */
@SpringBootTest(properties = "fidelyfood.admin.password=")
@AutoConfigureMockMvc
@ActiveProfiles("test")
class PasaporteEliminadoIntegrationTest {

    private static final String PASSWORD = "Password-de-test-123";

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;

    @Test
    void resumenSinPasaporteYReclamarYaNoDaPuntos() throws Exception {
        String email = "pasaporte-" + UUID.randomUUID() + "@test.fidelyfood.local";
        MvcResult reg = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(
                                Map.of("nombre", "Cliente Test", "email", email, "password", PASSWORD))))
                .andExpect(status().isOk()).andReturn();
        long id = objectMapper.readTree(reg.getResponse().getContentAsString(StandardCharsets.UTF_8)).get("id").asLong();
        MvcResult login = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(Map.of("email", email, "password", PASSWORD))))
                .andExpect(status().isOk()).andReturn();
        String token = objectMapper.readTree(login.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .get("token").asText();

        mockMvc.perform(get("/api/puntos/" + id + "/resumen").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.puntos").exists())
                .andExpect(jsonPath("$.pasaporte").doesNotExist());

        int codigo = mockMvc.perform(post("/api/puntos/" + id + "/pasaporte/reclamar")
                        .header("Authorization", "Bearer " + token))
                .andReturn().getResponse().getStatus();
        assertTrue(codigo >= 400, "El endpoint del pasaporte ya no debe existir, devolvió " + codigo);

        MvcResult total = mockMvc.perform(get("/api/puntos/" + id + "/resumen").header("Authorization", "Bearer " + token))
                .andExpect(status().isOk()).andReturn();
        JsonNode r = objectMapper.readTree(total.getResponse().getContentAsString(StandardCharsets.UTF_8));
        assertEquals(0, r.get("puntos").asInt());
    }
}
