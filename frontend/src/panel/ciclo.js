// Promedio con dos decimales; "—" si todavía no hay evaluaciones.
export const notaTexto = (n) => (n === null || n === undefined ? '—' : Number(n).toFixed(2));

// Estado de un periodo de evaluación según la hora actual.
export function estadoPeriodo(periodo, ahora = Date.now()) {
  const abre = new Date(periodo.opensAt).getTime();
  const cierra = new Date(periodo.closesAt).getTime();
  if (ahora < abre) return { clave: 'proximo', etiqueta: 'Próximo', tono: 'azul' };
  if (ahora < cierra) return { clave: 'abierto', etiqueta: 'Abierto', tono: 'verde' };
  return { clave: 'cerrado', etiqueta: 'Cerrado', tono: 'gris' };
}

// Date | ISO -> valor de <input type="datetime-local"> en hora local.
export function aValorLocal(valor) {
  if (!valor) return '';
  const f = new Date(valor);
  const dos = (n) => String(n).padStart(2, '0');
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}T${dos(f.getHours())}:${dos(f.getMinutes())}`;
}
