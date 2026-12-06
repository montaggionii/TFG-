package progresa.springboot_tfg.dao;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import progresa.springboot_tfg.entity.Usuario;

import java.util.Optional;

public interface UsuarioDAO extends JpaRepository<Usuario, Long> {

    Optional<Usuario> findByEmail(String email);

    Optional<Usuario> findByTelefono(String telefono);

    Optional<Usuario> findByQrCode(String qrCode);

    boolean existsByEmailAndIdNot(String email, Long id);

    boolean existsByTelefonoAndIdNot(String telefono, Long id);

    /**
     * Lee el usuario bloqueando su fila (SELECT ... FOR UPDATE) hasta el final de la
     * transaccion. Se usa en toda operacion que lee el saldo y luego lo modifica: sin
     * bloqueo, dos peticiones simultaneas leen el mismo saldo y gastan los puntos dos veces.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Usuario u where u.id = :id")
    Optional<Usuario> lockById(@Param("id") Long id);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from Usuario u where u.email = :email")
    Optional<Usuario> lockByEmail(@Param("email") String email);
}
