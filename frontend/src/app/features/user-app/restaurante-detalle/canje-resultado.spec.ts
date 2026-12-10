import { interpretarRespuestaCanje } from './canje-resultado';

describe('interpretarRespuestaCanje', () => {
  const respuestaBackend = {
    id: 7, titulo: 'Café gratis', puntosGastados: 50,
    codigo: 'AB12CD', expiraEn: 600, estado: 'PENDIENTE'
  };

  it('descuenta puntosGastados del saldo previo cuando el backend no envía saldo', () => {
    const r = interpretarRespuestaCanje(respuestaBackend, 120, 300);
    expect(r).toEqual({ codigo: 'AB12CD', puntosGastados: 50, saldoRestaurante: 70, saldoGlobal: 250 });
  });

  it('respeta los saldos explícitos si el backend los envía', () => {
    const r = interpretarRespuestaCanje({ ...respuestaBackend, saldoActual: 10, saldoGlobal: 40 }, 120, 300);
    expect(r?.saldoRestaurante).toBe(10);
    expect(r?.saldoGlobal).toBe(40);
  });

  it('no inventa un código si la respuesta no lo trae', () => {
    expect(interpretarRespuestaCanje({ ...respuestaBackend, codigo: undefined }, 120, 300)).toBeNull();
    expect(interpretarRespuestaCanje({ ...respuestaBackend, codigo: '  ' }, 120, 300)).toBeNull();
    expect(interpretarRespuestaCanje(null, 120, 300)).toBeNull();
    expect(interpretarRespuestaCanje('ok', 120, 300)).toBeNull();
  });

  it('nunca deja saldos negativos', () => {
    const r = interpretarRespuestaCanje(respuestaBackend, 20, 10);
    expect(r?.saldoRestaurante).toBe(0);
    expect(r?.saldoGlobal).toBe(0);
  });
});
