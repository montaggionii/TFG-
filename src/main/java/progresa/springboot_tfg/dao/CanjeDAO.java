package progresa.springboot_tfg.dao;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import progresa.springboot_tfg.entity.Canje;

import java.util.Optional;

public interface CanjeDAO extends JpaRepository<Canje, Long> {

    /** Bloquea la fila del canje: evita validar o cancelar (y devolver puntos) dos veces. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from Canje c where c.id = :id")
    Optional<Canje> lockById(@Param("id") Long id);
}
