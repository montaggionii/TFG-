package progresa.springboot_tfg.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import progresa.springboot_tfg.util.Puntos;
import java.time.LocalDate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.web.multipart.MultipartFile;
import progresa.springboot_tfg.dao.CanjeDAO;
import progresa.springboot_tfg.dao.PromocionDAO;
import progresa.springboot_tfg.dao.RestauranteDAO;
import progresa.springboot_tfg.dao.UsuarioDAO;
import progresa.springboot_tfg.dao.MovimientoPuntosDAO;
import progresa.springboot_tfg.entity.Canje;
import progresa.springboot_tfg.entity.Promocion;
import progresa.springboot_tfg.entity.Restaurante;
import progresa.springboot_tfg.entity.Usuario;
import progresa.springboot_tfg.entity.MovimientoPuntos;
import progresa.springboot_tfg.exception.BadRequestException;
import progresa.springboot_tfg.exception.ResourceNotFoundException;
import progresa.springboot_tfg.util.ImagenUtil;

import java.util.List;
import java.util.UUID;
import java.time.LocalDateTime;

@Service
public class PromocionService {

    private final PromocionDAO promocionDAO;
    private final RestauranteDAO restauranteDAO;
    private final UsuarioDAO usuarioDAO;
    private final MovimientoPuntosDAO movimientoPuntosDAO;
    private final CanjeDAO canjeDAO;

    public PromocionService(
            PromocionDAO promocionDAO,
            RestauranteDAO restauranteDAO,
            UsuarioDAO usuarioDAO,
            MovimientoPuntosDAO movimientoPuntosDAO,
            CanjeDAO canjeDAO
    ) {
        this.promocionDAO = promocionDAO;
        this.restauranteDAO = restauranteDAO;
        this.usuarioDAO = usuarioDAO;
        this.movimientoPuntosDAO = movimientoPuntosDAO;
        this.canjeDAO = canjeDAO;
    }


    public Promocion crear(Promocion promocion, String emailRestaurante) {

        Restaurante restaurante = restauranteDAO.findByEmail(emailRestaurante)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Restaurante no encontrado"));

        promocion.setRestaurante(restaurante);
        validarDatos(promocion);

        return promocionDAO.save(promocion);
    }

    /**
     * Crea una promocion con imagen adjunta (multipart). El formulario "Crear
     * Promo" del frontend ya construye este FormData desde hace tiempo, pero
     * el endpoint JSON (crear/@RequestBody Map) no puede recibirlo -> la
     * imagen nunca llegaba a guardarse. Reutiliza la misma validacion y
     * carpeta de subida que RestauranteService.subirImagen.
     */
    public Promocion crearConImagen(Promocion promocion, MultipartFile imagen, String emailRestaurante) {
        Restaurante restaurante = restauranteDAO.findByEmail(emailRestaurante)
                .orElseThrow(() -> new ResourceNotFoundException("Restaurante no encontrado"));

        promocion.setRestaurante(restaurante);
        validarDatos(promocion);
        if (imagen != null && !imagen.isEmpty()) {
            promocion.setImagenUrl(guardarImagenPromocion(imagen));
        }
        return promocionDAO.save(promocion);
    }

    public Promocion actualizarConImagen(Long promocionId, Promocion actualizada, MultipartFile imagen, String emailRestaurante) {
        Promocion promocion = promocionDAO.findById(promocionId)
                .orElseThrow(() -> new ResourceNotFoundException("Promoción no encontrada"));
        requirePromotionOwner(promocion, emailRestaurante);

        promocion.setTitulo(actualizada.getTitulo());
        promocion.setDescripcion(actualizada.getDescripcion());
        promocion.setPuntosOtorgados(actualizada.getPuntosOtorgados());
        promocion.setTipo(actualizada.getTipo());
        promocion.setFechaInicio(actualizada.getFechaInicio());
        promocion.setFechaFin(actualizada.getFechaFin());
        promocion.setActiva(actualizada.isActiva());
        validarDatos(promocion);
        if (imagen != null && !imagen.isEmpty()) {
            promocion.setImagenUrl(guardarImagenPromocion(imagen));
        }

        return promocionDAO.save(promocion);
    }

    private String guardarImagenPromocion(MultipartFile imagen) {
        if (imagen.getSize() > 5 * 1024 * 1024) {
            throw new BadRequestException("Archivo demasiado grande. Máximo 5MB");
        }
        String contentType = imagen.getContentType();
        if (contentType == null || !List.of("image/jpeg", "image/png", "image/webp").contains(contentType)) {
            throw new BadRequestException("Formato no permitido. Usa JPG, JPEG, PNG o WEBP");
        }
        return ImagenUtil.aDataUri(imagen);
    }


    /** Catálogo público: sin promociones de restaurantes pendientes de aprobación o dados de baja. */
    public List<Promocion> obtenerTodas() {
        return promocionDAO.findAll().stream()
                .filter(p -> RestauranteService.estaOperativo(p.getRestaurante()))
                .toList();
    }

    public List<Promocion> obtenerPorRestaurante(Long restauranteId) {
        return promocionDAO.findByRestauranteId(restauranteId).stream()
                .filter(p -> RestauranteService.estaOperativo(p.getRestaurante()))
                .toList();
    }

    public void validarRestauranteAutenticado(Long restauranteId, String emailRestaurante) {
        Restaurante restaurante = restauranteDAO.findById(restauranteId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Restaurante no encontrado"));
        if (emailRestaurante == null || !restaurante.getEmail().equalsIgnoreCase(emailRestaurante)) {
            throw new AccessDeniedException("No puedes consultar promociones de otro restaurante");
        }
    }

    public Promocion actualizar(Long promocionId, Promocion actualizada, String emailRestaurante) {
        Promocion promocion = promocionDAO.findById(promocionId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Promoción no encontrada"));
        requirePromotionOwner(promocion, emailRestaurante);

        promocion.setTitulo(actualizada.getTitulo());
        promocion.setDescripcion(actualizada.getDescripcion());
        promocion.setPuntosOtorgados(actualizada.getPuntosOtorgados());
        promocion.setTipo(actualizada.getTipo());
        promocion.setImagenUrl(actualizada.getImagenUrl());
        promocion.setFechaInicio(actualizada.getFechaInicio());
        promocion.setFechaFin(actualizada.getFechaFin());
        promocion.setActiva(actualizada.isActiva());
        validarDatos(promocion);

        return promocionDAO.save(promocion);
    }

    public void eliminar(Long promocionId, String emailRestaurante) {
        Promocion promocion = promocionDAO.findById(promocionId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Promoción no encontrada"));
        requirePromotionOwner(promocion, emailRestaurante);
        promocionDAO.delete(promocion);
    }

    @Transactional
    public void aplicarPromocion(Long promocionId, Long usuarioId, String emailRestaurante) {

        Promocion promocion = promocionDAO.findById(promocionId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Promoción no encontrada"));
        requirePromotionOwner(promocion, emailRestaurante);
        requireVigente(promocion);

        Usuario usuario = usuarioDAO.lockById(usuarioId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Usuario no encontrado"));

        // sumar puntos
        usuario.setPuntos(Puntos.sumar(usuario.getPuntos(), promocion.getPuntosOtorgados()));
        usuarioDAO.save(usuario);

        // registrar movimiento
        MovimientoPuntos mov = new MovimientoPuntos();
        mov.setUsuario(usuario);
        mov.setRestaurante(promocion.getRestaurante());
        mov.setPuntos(promocion.getPuntosOtorgados());
        mov.setTipo("GANADOS");
        mov.setDescripcion("Promoción aplicada");

        movimientoPuntosDAO.save(mov);
    }

    /**
     * Canjea una promoción de tipo CANJEAR: el usuario autenticado (nunca un
     * usuarioId enviado por el cliente) gasta sus puntos a cambio del
     * beneficio. Mismo patrón que RecompensaService.canjearRecompensa, pero
     * sobre una Promocion de un restaurante concreto en vez de una
     * Recompensa global.
     */
    @Transactional
    public Canje canjearPromocion(Long promocionId, String emailUsuario) {

        // Bloqueo de la fila del usuario: dos canjes simultaneos no pueden gastar el mismo saldo
        Usuario usuario = usuarioDAO.lockByEmail(emailUsuario)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Usuario no encontrado"));

        Promocion promocion = promocionDAO.findById(promocionId)
                .orElseThrow(() ->
                        new ResourceNotFoundException("Promoción no encontrada"));

        if (!"CANJEAR".equalsIgnoreCase(promocion.getTipo())) {
            throw new BadRequestException("Esta promoción no es de tipo canje");
        }
        requireVigente(promocion);

        if (usuario.getPuntos() < promocion.getPuntosOtorgados()) {
            throw new BadRequestException("Puntos insuficientes para canjear esta promoción");
        }

        // restar puntos
        usuario.setPuntos(
                usuario.getPuntos() - promocion.getPuntosOtorgados()
        );
        usuarioDAO.save(usuario);

        // registrar movimiento
        MovimientoPuntos mov = new MovimientoPuntos();
        mov.setUsuario(usuario);
        mov.setRestaurante(promocion.getRestaurante());
        mov.setPuntos(-promocion.getPuntosOtorgados());
        mov.setTipo("CANJEADOS");
        mov.setDescripcion("Canje de promoción: " + promocion.getTitulo());
        movimientoPuntosDAO.save(mov);

        // registrar canje — queda PENDIENTE hasta que el restaurante
        // valide el QR temporal del cliente (ver CanjeService)
        Canje canje = new Canje();
        canje.setUsuario(usuario);
        canje.setPromocion(promocion);
        canje.setPuntosGastados(promocion.getPuntosOtorgados());
        canje.setEstado("PENDIENTE");
        canje.setToken(UUID.randomUUID().toString().replace("-", ""));
        canje.setTokenExpira(LocalDateTime.now().plusMinutes(10));
        return canjeDAO.save(canje);
    }

    /** Una promoción desactivada o fuera de sus fechas no se puede canjear ni aplicar. */
    private void requireVigente(Promocion promocion) {
        LocalDate hoy = LocalDate.now();
        if (!promocion.isActiva()
                || (promocion.getFechaInicio() != null && hoy.isBefore(promocion.getFechaInicio()))
                || (promocion.getFechaFin() != null && hoy.isAfter(promocion.getFechaFin()))) {
            throw new BadRequestException("Esta promoción no está activa");
        }
    }

    private void validarDatos(Promocion promocion) {
        if (promocion.getPuntosOtorgados() < 0) {
            throw new BadRequestException("Los puntos de la promoción no pueden ser negativos");
        }
        if (promocion.getFechaInicio() != null && promocion.getFechaFin() != null
                && promocion.getFechaFin().isBefore(promocion.getFechaInicio())) {
            throw new BadRequestException("La fecha de fin no puede ser anterior a la de inicio");
        }
    }

    private void requirePromotionOwner(Promocion promocion, String emailRestaurante) {
        if (promocion.getRestaurante() == null
                || emailRestaurante == null
                || !promocion.getRestaurante().getEmail().equalsIgnoreCase(emailRestaurante)) {
            throw new AccessDeniedException("No puedes operar sobre promociones de otro restaurante");
        }
    }
}
