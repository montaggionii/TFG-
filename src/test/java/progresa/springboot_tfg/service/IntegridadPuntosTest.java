package progresa.springboot_tfg.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import progresa.springboot_tfg.controller.PuntosController;
import progresa.springboot_tfg.dao.*;
import progresa.springboot_tfg.dto.RestauranteRegisterRequestDTO;
import progresa.springboot_tfg.entity.*;
import progresa.springboot_tfg.exception.BadRequestException;
import progresa.springboot_tfg.exception.DuplicateResourceException;
import progresa.springboot_tfg.security.JwtUtil;
import progresa.springboot_tfg.util.Puntos;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Regresiones de los bugs de integridad de puntos encontrados en la revisión QA de
 * 2026-12-06 (todos reproducidos antes contra un backend real con MySQL desechable).
 * Sin Spring ni BD: Mockito puro.
 */
@ExtendWith(MockitoExtension.class)
class IntegridadPuntosTest {

    @Mock private UsuarioDAO usuarioDAO;
    @Mock private RestauranteDAO restauranteDAO;
    @Mock private PromocionDAO promocionDAO;
    @Mock private MovimientoPuntosDAO movimientoPuntosDAO;
    @Mock private CanjeDAO canjeDAO;
    @Mock private JwtUtil jwtUtil;
    @Mock private QrService qrService;
    @Mock private PuntosStreamService puntosStreamService;

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    private Usuario usuario(int puntos) {
        Usuario u = new Usuario();
        u.setId(1L);
        u.setNombre("Cliente");
        u.setEmail("cliente@test.com");
        u.setPassword(encoder.encode("original-123"));
        u.setPuntos(puntos);
        u.setRole(Role.ROLE_USER);
        return u;
    }

    // ---------- PUT /api/usuarios/{id} ----------

    @Test
    void actualizarPerfilNoPermiteCambiarElSaldoDePuntos() {
        UsuarioService service = new UsuarioService(usuarioDAO, encoder, jwtUtil, qrService);
        Usuario actual = usuario(120);
        when(usuarioDAO.findById(1L)).thenReturn(Optional.of(actual));
        when(usuarioDAO.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Usuario peticion = new Usuario();
        peticion.setNombre("Nuevo nombre");
        peticion.setEmail("cliente@test.com");
        peticion.setPuntos(999_999);           // intento de fijarse el saldo

        service.actualizar(1L, peticion, "cliente@test.com");

        assertEquals(120, actual.getPuntos(), "el saldo no debe cambiar por el PUT de perfil");
        assertEquals("Nuevo nombre", actual.getNombre());
    }

    @Test
    void actualizarPerfilSinCampoPuntosNoPoneElSaldoACero() {
        UsuarioService service = new UsuarioService(usuarioDAO, encoder, jwtUtil, qrService);
        Usuario actual = usuario(120);
        when(usuarioDAO.findById(1L)).thenReturn(Optional.of(actual));
        when(usuarioDAO.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Usuario peticion = new Usuario();  // puntos = 0 por defecto (int)
        peticion.setNombre("Cliente");

        service.actualizar(1L, peticion, "cliente@test.com");

        assertEquals(120, actual.getPuntos());
        assertEquals("cliente@test.com", actual.getEmail(), "sin email en la petición se conserva el actual");
    }

    @Test
    void actualizarPerfilNoCambiaLaContrasenaSinLaActual() {
        UsuarioService service = new UsuarioService(usuarioDAO, encoder, jwtUtil, qrService);
        Usuario actual = usuario(0);
        when(usuarioDAO.findById(1L)).thenReturn(Optional.of(actual));
        when(usuarioDAO.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Usuario peticion = new Usuario();
        peticion.setNombre("Cliente");
        peticion.setPassword("cambiada-sin-verificar");

        service.actualizar(1L, peticion, "cliente@test.com");

        assertTrue(encoder.matches("original-123", actual.getPassword()));
    }

    @Test
    void actualizarPerfilConEmailDeOtraCuentaDevuelveDuplicadoEnVezDe500() {
        UsuarioService service = new UsuarioService(usuarioDAO, encoder, jwtUtil, qrService);
        when(usuarioDAO.findById(1L)).thenReturn(Optional.of(usuario(0)));
        when(usuarioDAO.existsByEmailAndIdNot("otro@test.com", 1L)).thenReturn(true);

        Usuario peticion = new Usuario();
        peticion.setNombre("Cliente");
        peticion.setEmail("otro@test.com");

        assertThrows(DuplicateResourceException.class,
                () -> service.actualizar(1L, peticion, "cliente@test.com"));
        verify(usuarioDAO, never()).save(any());
    }

    // ---------- registro de restaurante ----------

    @Test
    void registrarRestauranteConEmailExistenteDevuelveDuplicadoEnVezDe500() {
        RestauranteService service = new RestauranteService(restauranteDAO, encoder, jwtUtil, movimientoPuntosDAO, promocionDAO);
        when(restauranteDAO.findByEmail("r@test.com")).thenReturn(Optional.of(new Restaurante()));

        RestauranteRegisterRequestDTO dto = new RestauranteRegisterRequestDTO();
        dto.setNombre("R");
        dto.setEmail("r@test.com");
        dto.setPassword("Passw0rd-123");

        assertThrows(DuplicateResourceException.class, () -> service.register(dto));
        verify(restauranteDAO, never()).save(any());
    }

    // ---------- promociones ----------

    private Promocion promoCanjear(boolean activa, LocalDate fin) {
        Restaurante r = new Restaurante();
        r.setId(4L);
        r.setEmail("r@test.com");
        Promocion p = new Promocion();
        p.setId(7L);
        p.setTitulo("Café");
        p.setTipo("CANJEAR");
        p.setPuntosOtorgados(10);
        p.setActiva(activa);
        p.setFechaFin(fin);
        p.setRestaurante(r);
        return p;
    }

    @Test
    void canjearPromocionDesactivadaOCaducadaLanzaBadRequestYNoRestaPuntos() {
        PromocionService service = new PromocionService(promocionDAO, restauranteDAO, usuarioDAO, movimientoPuntosDAO, canjeDAO);
        Usuario u = usuario(100);
        when(usuarioDAO.lockByEmail("cliente@test.com")).thenReturn(Optional.of(u));

        when(promocionDAO.findById(7L)).thenReturn(Optional.of(promoCanjear(false, null)));
        assertThrows(BadRequestException.class, () -> service.canjearPromocion(7L, "cliente@test.com"));

        when(promocionDAO.findById(7L)).thenReturn(Optional.of(promoCanjear(true, LocalDate.now().minusDays(1))));
        assertThrows(BadRequestException.class, () -> service.canjearPromocion(7L, "cliente@test.com"));

        assertEquals(100, u.getPuntos());
        verify(canjeDAO, never()).save(any());
    }

    @Test
    void crearPromocionConPuntosNegativosLanzaBadRequest() {
        PromocionService service = new PromocionService(promocionDAO, restauranteDAO, usuarioDAO, movimientoPuntosDAO, canjeDAO);
        when(restauranteDAO.findByEmail("r@test.com")).thenReturn(Optional.of(new Restaurante()));
        Promocion p = new Promocion();
        p.setTitulo("Trampa");
        p.setTipo("CANJEAR");
        p.setPuntosOtorgados(-1000); // canjearla SUMARÍA 1000 puntos

        assertThrows(BadRequestException.class, () -> service.crear(p, "r@test.com"));
        verify(promocionDAO, never()).save(any());
    }

    // ---------- POST /api/puntos ----------

    @Test
    void sumarPuntosCalculaLosPuntosEnElServidorEIgnoraLosDelCliente() {
        PuntosController controller = new PuntosController(usuarioDAO, restauranteDAO, movimientoPuntosDAO, promocionDAO, puntosStreamService);
        Restaurante r = new Restaurante();
        r.setId(4L);
        r.setNombre("R");
        r.setEmail("r@test.com");
        Usuario u = usuario(0);
        when(restauranteDAO.findByEmail("r@test.com")).thenReturn(Optional.of(r));
        when(usuarioDAO.lockById(1L)).thenReturn(Optional.of(u));

        var auth = new UsernamePasswordAuthenticationToken("r@test.com", null,
                List.of(new SimpleGrantedAuthority("ROLE_RESTAURANT")));
        var res = controller.sumarPuntos(Map.of("usuarioId", 1, "restauranteId", 4, "monto", 12.9, "puntos", 50000), auth);

        assertEquals(12, u.getPuntos(), "12,90 € = 12 puntos, nunca los 50.000 que pide el cliente");
        assertEquals(12, res.getBody().get("puntos"));
        ArgumentCaptor<MovimientoPuntos> mov = ArgumentCaptor.forClass(MovimientoPuntos.class);
        verify(movimientoPuntosDAO).save(mov.capture());
        assertEquals(12, mov.getValue().getPuntos());
    }

    // ---------- desbordamiento del saldo ----------

    @Test
    void importeEnormeNoDesbordaElSaldo() {
        assertThrows(BadRequestException.class, () -> Puntos.deImporte(1e12));
        assertThrows(BadRequestException.class, () -> Puntos.sumar(Integer.MAX_VALUE - 5, 10));
        assertEquals(5, Puntos.deImporte(5.99));
        assertThrows(BadRequestException.class, () -> Puntos.deImporte(Double.NaN));
    }
}
