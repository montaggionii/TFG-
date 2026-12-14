# Data Model

> Resumen mínimo. El modelo completo y actualizado está en las entidades de `src/main/java/progresa/springboot_tfg/entity/` y en `DATABASE.md`.

## Usuario
- id: Long
- nombre: String
- email: String
- puntos: int
- qrCode: String

## Restaurante
- id: Long
- nombre: String
- direccion: String
- ciudad: String

## MovimientoPuntos
- puntos: int
- tipo: GANADOS | CANJEADOS
- descripcion: String
- fecha: LocalDateTime