package progresa.springboot_tfg.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import progresa.springboot_tfg.dao.MovimientoPuntosDAO;
import progresa.springboot_tfg.dao.PromocionDAO;
import progresa.springboot_tfg.dao.RestauranteDAO;
import progresa.springboot_tfg.dto.RestauranteLoginRequestDTO;
import progresa.springboot_tfg.dto.RestauranteRegisterRequestDTO;
import progresa.springboot_tfg.entity.Restaurante;
import progresa.springboot_tfg.entity.Role;
import progresa.springboot_tfg.security.JwtUtil;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

/** Alta de restaurantes con aprobación del admin. Mockito puro, sin BD. */
@ExtendWith(MockitoExtension.class)
class RestauranteAprobacionTest {

    @Mock private RestauranteDAO restauranteDAO;
    @Mock private JwtUtil jwtUtil;
    @Mock private MovimientoPuntosDAO movimientoPuntosDAO;
    @Mock private PromocionDAO promocionDAO;

    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    private RestauranteService service() {
        return new RestauranteService(restauranteDAO, encoder, jwtUtil, movimientoPuntosDAO, promocionDAO);
    }

    private Restaurante restaurante(Boolean active) {
        Restaurante r = new Restaurante();
        r.setId(3L);
        r.setNombre("R");
        r.setEmail("r@test.com");
        r.setPassword(encoder.encode("Passw0rd-123"));
        r.setRole(Role.ROLE_RESTAURANT);
        r.setActive(active);
        return r;
    }

    private RestauranteLoginRequestDTO login(String password) {
        RestauranteLoginRequestDTO dto = new RestauranteLoginRequestDTO();
        dto.setEmail("r@test.com");
        dto.setPassword(password);
        return dto;
    }

    @Test
    void elAltaPublicaQuedaInactivaHastaLaAprobacion() {
        when(restauranteDAO.save(any())).thenAnswer(inv -> inv.getArgument(0));
        RestauranteRegisterRequestDTO dto = new RestauranteRegisterRequestDTO();
        dto.setNombre("Nuevo");
        dto.setEmail("nuevo@test.com");
        dto.setPassword("Passw0rd-123");

        service().register(dto);

        ArgumentCaptor<Restaurante> guardado = ArgumentCaptor.forClass(Restaurante.class);
        verify(restauranteDAO).save(guardado.capture());
        assertEquals(Boolean.FALSE, guardado.getValue().getActive());
    }

    @Test
    void loginDeUnRestaurantePendienteLanza403ConMotivoYNoEmiteToken() {
        when(restauranteDAO.findByEmail("r@test.com")).thenReturn(Optional.of(restaurante(false)));

        AccessDeniedException ex = assertThrows(AccessDeniedException.class, () -> service().login(login("Passw0rd-123")));
        assertTrue(ex.getMessage().contains("pendiente de aprobación"));
        verify(jwtUtil, never()).generateToken(anyString(), anyString());
    }

    @Test
    void conPasswordIncorrectaNoRevelaQueEstaPendiente() {
        when(restauranteDAO.findByEmail("r@test.com")).thenReturn(Optional.of(restaurante(false)));
        assertThrows(SecurityException.class, () -> service().login(login("otra")));
    }

    @Test
    void restaurantesAnterioresConActiveNuloSiguenOperando() {
        assertTrue(RestauranteService.estaOperativo(restaurante(null)));
        assertTrue(RestauranteService.estaOperativo(restaurante(true)));
        assertFalse(RestauranteService.estaOperativo(restaurante(false)));
        Restaurante eliminado = restaurante(true);
        eliminado.setDeleted(true);
        assertFalse(RestauranteService.estaOperativo(eliminado));
    }

    @Test
    void elCatalogoPublicoNoIncluyePendientes() {
        Restaurante pendiente = restaurante(false);
        Restaurante activo = restaurante(true);
        activo.setId(4L);
        when(restauranteDAO.findAll()).thenReturn(List.of(pendiente, activo));

        var catalogo = service().obtenerTodosDTO();

        assertEquals(1, catalogo.size());
        assertEquals(4L, catalogo.get(0).getId());
    }
}
