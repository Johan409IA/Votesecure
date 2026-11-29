import { useState } from 'react';
import '../eleccion.css';

const UN_ANIO_MS = 366 * 24 * 60 * 60 * 1000;

// ISO del backend -> valor de <input type="datetime-local"> en hora local.
export function aValorLocal(iso) {
  if (!iso) return '';
  const f = new Date(iso);
  const dos = (n) => String(n).padStart(2, '0');
  return `${f.getFullYear()}-${dos(f.getMonth() + 1)}-${dos(f.getDate())}T${dos(f.getHours())}:${dos(f.getMinutes())}`;
}

// Mismas reglas que el backend (createElectionSchema / updateElectionSchema):
// nombre de 3 a 160 caracteres, cierre posterior al inicio y fechas dentro de ±1 año.
function validar({ nombre, iniciaEn, cierraEn }) {
  if (nombre.trim().length < 3) return 'El nombre debe tener al menos 3 caracteres.';
  if (nombre.trim().length > 160) return 'El nombre no puede pasar de 160 caracteres.';
  if (!iniciaEn || !cierraEn) return 'Indica la fecha de inicio y la de cierre.';
  const inicio = new Date(iniciaEn);
  const cierre = new Date(cierraEn);
  if (cierre <= inicio) return 'La fecha de cierre debe ser posterior a la de inicio.';
  const ahora = Date.now();
  if (Math.abs(inicio - ahora) > UN_ANIO_MS || Math.abs(cierre - ahora) > UN_ANIO_MS) {
    return 'Las fechas deben estar dentro de un año a partir de hoy.';
  }
  return '';
}

// Formulario de datos de una elección (crear y editar borrador).
//   valorInicial   { nombre, iniciaEn, cierraEn } (iniciaEn/cierraEn en ISO)
//   textoBoton     "Crear elección" | "Guardar cambios"
//   alEnviar       async ({ nombre, iniciaEn, cierraEn }) => void   (fechas ya en ISO)
//   alCancelar     opcional
//   error          mensaje del backend (lo maneja el padre)
export default function FormularioEleccion({ valorInicial, textoBoton, alEnviar, alCancelar, error = '' }) {
  const [nombre, setNombre] = useState(valorInicial?.nombre ?? '');
  const [iniciaEn, setIniciaEn] = useState(aValorLocal(valorInicial?.iniciaEn));
  const [cierraEn, setCierraEn] = useState(aValorLocal(valorInicial?.cierraEn));
  const [errorLocal, setErrorLocal] = useState('');
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    const problema = validar({ nombre, iniciaEn, cierraEn });
    setErrorLocal(problema);
    if (problema) return;
    setEnviando(true);
    try {
      await alEnviar({
        nombre: nombre.trim(),
        iniciaEn: new Date(iniciaEn).toISOString(),
        cierraEn: new Date(cierraEn).toISOString(),
      });
    } finally {
      setEnviando(false);
    }
  };

  const mensaje = errorLocal || error;

  return (
    <form className="elec-formulario" onSubmit={enviar} noValidate>
      <div className="elec-campo">
        <label htmlFor="elec-nombre">Nombre de la elección</label>
        <input
          id="elec-nombre"
          type="text"
          value={nombre}
          maxLength={160}
          placeholder="Ej. Elección de delegado 2026-II"
          onChange={(e) => setNombre(e.target.value)}
        />
      </div>
      <div className="elec-fechas">
        <div className="elec-campo">
          <label htmlFor="elec-inicia">Inicia</label>
          <input id="elec-inicia" type="datetime-local" value={iniciaEn} onChange={(e) => setIniciaEn(e.target.value)} />
        </div>
        <div className="elec-campo">
          <label htmlFor="elec-cierra">Cierra</label>
          <input id="elec-cierra" type="datetime-local" value={cierraEn} onChange={(e) => setCierraEn(e.target.value)} />
        </div>
      </div>
      {mensaje && <div className="panel-aviso panel-aviso-error" role="alert">{mensaje}</div>}
      <div className="elec-acciones">
        <button type="submit" className="panel-boton panel-boton-rojo" disabled={enviando}>
          {enviando ? 'Guardando…' : textoBoton}
        </button>
        {alCancelar && (
          <button type="button" className="panel-boton panel-boton-claro" onClick={alCancelar} disabled={enviando}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
