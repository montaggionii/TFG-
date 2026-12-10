package progresa.springboot_tfg.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Tests de integración de la autenticación JWT (/api/auth/**) con la cadena de seguridad
 * real (SecurityConfig + JwtAuthenticationFilter). Usa el perfil "test": H2 en memoria,
 * nunca la MySQL real. Cada test crea sus propias cuentas desechables con email aleatorio.
 */
@SpringBootTest(properties = "fidelyfood.admin.password=") // admin deshabilitado aunque exista la variable de entorno
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AuthJwtIntegrationTest {

    private static final String PASSWORD = "Password-de-test-123";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private progresa.springboot_tfg.security.JwtUtil jwtUtil;

    @Autowired
    private progresa.springboot_tfg.dao.RestauranteDAO restauranteDAO;

    @Value("${app.jwt.secret}")
    private String jwtSecret;

    // ---------- helpers ----------

    private String emailAleatorio(String prefijo) {
        return prefijo + "-" + UUID.randomUUID() + "@test.fidelyfood.local";
    }

    private String json(Map<String, ?> body) throws Exception {
        return objectMapper.writeValueAsString(body);
    }

    private JsonNode registrarCliente(String email) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("nombre", "Cliente Test", "email", email, "password", PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private JsonNode loginCliente(String email, String password) throws Exception {
        MvcResult res = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    // ---------- cliente ----------

    @Test
    void registroYLoginDeClienteDevuelvenTokenConRolUser() throws Exception {
        String email = emailAleatorio("cliente");
        JsonNode registrado = registrarCliente(email);
        assertEquals(email, registrado.get("email").asText());
        assertFalse(registrado.has("password"), "el registro no debe devolver la contraseña");

        JsonNode login = loginCliente(email, PASSWORD);
        String token = login.get("token").asText();
        assertFalse(token.isBlank());

        // El token lleva el email como subject y el rol ROLE_USER
        var claims = Jwts.parserBuilder()
                .setSigningKey(Keys.hmacShaKeyFor(jwtSecret.getBytes()))
                .build().parseClaimsJws(token).getBody();
        assertEquals(email, claims.getSubject());
        assertEquals("ROLE_USER", claims.get("role", String.class));
    }

    @Test
    void registroConEmailDuplicadoNoCreaOtraCuenta() throws Exception {
        String email = emailAleatorio("duplicado");
        registrarCliente(email);

        mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("nombre", "Otro", "email", email, "password", PASSWORD))))
                .andExpect(status().is4xxClientError());
    }

    @Test
    void loginConPasswordIncorrectaOEmailInexistenteDevuelve401() throws Exception {
        String email = emailAleatorio("malpass");
        registrarCliente(email);

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", "incorrecta"))))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.token").doesNotExist());

        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", emailAleatorio("noexiste"), "password", PASSWORD))))
                .andExpect(status().isUnauthorized());
    }

    // ---------- acceso a rutas protegidas con el JWT ----------

    @Test
    void tokenValidoDaAccesoAlPropioPerfil() throws Exception {
        String email = emailAleatorio("perfil");
        long id = registrarCliente(email).get("id").asLong();
        String token = loginCliente(email, PASSWORD).get("token").asText();

        mockMvc.perform(get("/api/usuarios/" + id).header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));
    }

    @Test
    void sinTokenUnaRutaProtegidaDevuelve401() throws Exception {
        mockMvc.perform(get("/api/usuarios/1"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenManipuladoFirmadoConOtraClaveDevuelve401() throws Exception {
        String falso = Jwts.builder()
                .setSubject("atacante@test.fidelyfood.local")
                .claim("role", "ROLE_USER")
                .setExpiration(new Date(System.currentTimeMillis() + 60_000))
                .signWith(Keys.hmacShaKeyFor("otra-clave-que-no-es-la-del-servidor-0123456789".getBytes()))
                .compact();

        mockMvc.perform(get("/api/usuarios/1").header("Authorization", "Bearer " + falso))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenCaducadoDevuelve401() throws Exception {
        String caducado = Jwts.builder()
                .setSubject("caducado@test.fidelyfood.local")
                .claim("role", "ROLE_USER")
                .setIssuedAt(new Date(System.currentTimeMillis() - 120_000))
                .setExpiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(Keys.hmacShaKeyFor(jwtSecret.getBytes()))
                .compact();

        mockMvc.perform(get("/api/usuarios/1").header("Authorization", "Bearer " + caducado))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void tokenDeClienteNoAccedeARutasDeAdminNiDeRestaurante() throws Exception {
        String email = emailAleatorio("rol");
        registrarCliente(email);
        String token = loginCliente(email, PASSWORD).get("token").asText();

        mockMvc.perform(get("/api/admin/restaurantes").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
        mockMvc.perform(post("/api/compras").header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isForbidden());
    }

    // ---------- restaurante ----------

    @Test
    void registroYLoginDeRestauranteDevuelvenTokenConRolRestaurant() throws Exception {
        String email = emailAleatorio("restaurante");
        mockMvc.perform(post("/api/auth/register-restaurante")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("nombre", "Restaurante Test", "email", email, "password", PASSWORD,
                                "direccion", "Calle Test 1", "ciudad", "Madrid", "telefono", "600000000"))))
                .andExpect(status().isOk());

        // El alta queda pendiente hasta que un admin la aprueba (ver RestauranteAprobacionIntegrationTest)
        long id = restauranteDAO.findByEmail(email).orElseThrow().getId();
        mockMvc.perform(patch("/api/admin/businesses/" + id + "/status")
                        .header("Authorization", "Bearer " + jwtUtil.generateToken("admin@fidelyfood.local", "ROLE_ADMIN"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"active\":true}"))
                .andExpect(status().isOk());

        MvcResult res = mockMvc.perform(post("/api/auth/login-restaurante")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        String token = objectMapper.readTree(res.getResponse().getContentAsString(StandardCharsets.UTF_8))
                .get("token").asText();

        var claims = Jwts.parserBuilder()
                .setSigningKey(Keys.hmacShaKeyFor(jwtSecret.getBytes()))
                .build().parseClaimsJws(token).getBody();
        assertEquals("ROLE_RESTAURANT", claims.get("role", String.class));

        mockMvc.perform(post("/api/auth/login-restaurante")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", email, "password", "incorrecta"))))
                .andExpect(status().isUnauthorized());
    }

    // ---------- admin ----------

    @Test
    void loginAdminSinPasswordConfiguradaDevuelve401() throws Exception {
        // El perfil de test no define FIDELYFOOD_ADMIN_PASSWORD: no debe existir admin utilizable.
        mockMvc.perform(post("/api/auth/login-admin")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("email", "admin@fidelyfood.local", "password", "admin123"))))
                .andExpect(status().isUnauthorized());
    }
}
