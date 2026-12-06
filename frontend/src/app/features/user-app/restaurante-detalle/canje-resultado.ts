/**
 * Interpreta la respuesta de POST /api/canjes (CanjeController#canjear).
 *
 * El backend descuenta los puntos al crear el canje y responde con
 * { id, titulo, puntosGastados, codigo, expiraEn, estado }: NO devuelve el
 * saldo resultante. Por eso el saldo nuevo se calcula aquí restando
 * `puntosGastados` al saldo previo (y se respetan los campos de saldo
 * explícitos por si una versión futura del backend los añade).
 *
 * Si la respuesta no trae `codigo`, devuelve null: nunca se inventa un
 * código de canje que el restaurante no podría validar.
 */
export interface ResultadoCanje {
  codigo: string;
  puntosGastados: number;
  saldoRestaurante: number;
  saldoGlobal: number;
}

export function interpretarRespuestaCanje(
  res: any,
  saldoRestaurantePrevio: number,
  saldoGlobalPrevio: number
): ResultadoCanje | null {
  if (!res || typeof res !== 'object') return null;
  const codigo = typeof res.codigo === 'string' ? res.codigo.trim() : '';
  if (!codigo) return null;

  const gastados = Number(res.puntosGastados);
  const puntosGastados = Number.isFinite(gastados) && gastados > 0 ? gastados : 0;

  const explicitoRest = res.saldoActual ?? res.saldoRestaurante;
  const saldoRestaurante = explicitoRest !== undefined && explicitoRest !== null
    ? Number(explicitoRest)
    : Math.max(0, saldoRestaurantePrevio - puntosGastados);

  const saldoGlobal = res.saldoGlobal !== undefined && res.saldoGlobal !== null
    ? Number(res.saldoGlobal)
    : Math.max(0, saldoGlobalPrevio - puntosGastados);

  return { codigo, puntosGastados, saldoRestaurante, saldoGlobal };
}
