package progresa.springboot_tfg.util;

import progresa.springboot_tfg.exception.BadRequestException;

/** Reglas comunes de saldo de puntos. */
public final class Puntos {

    private Puntos() {
    }

    /** 1 € = 1 punto (parte entera). Rechaza importes que desbordarían el saldo. */
    public static int deImporte(double importe) {
        if (Double.isNaN(importe) || importe <= 0) {
            throw new BadRequestException("El importe debe ser mayor que cero");
        }
        if (importe >= Integer.MAX_VALUE) {
            throw new BadRequestException("Importe no válido");
        }
        return (int) Math.floor(importe);
    }

    /** Suma sin desbordar el int: un saldo nunca puede volverse negativo por overflow. */
    public static int sumar(int saldo, int delta) {
        try {
            return Math.addExact(saldo, delta);
        } catch (ArithmeticException e) {
            throw new BadRequestException("La operación supera el saldo máximo de puntos");
        }
    }
}
