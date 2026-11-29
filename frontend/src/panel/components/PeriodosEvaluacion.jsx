import { useState } from 'react';
import { CalendarPlus } from 'lucide-react';
import { crearPeriodoEvaluacion } from '../../services/evaluacion.panel.service';
import { aValorLocal, estadoPeriodo } from '../ciclo';
import { fechaHoraCompleta } from '../formato';
import '../panel.css';
import '../ciclo.css';

const MAX_PERIODOS = 3;
const UN_ANIO_MS = 366 * 24 * 60 * 60 * 1000;
const DIA_MS = 24 * 60 * 60 * 1000;


function validar({ abreEn, cierraEn, instrucciones }, delegacion, periodos) {
  if (!abreEn || !cierraEn) return 'Indica cuándo abre y cuándo cierra el periodo.';
  const abre = new Date(abreEn).getTime();
  const cierra = new Date(cierraEn).getTime();
  const ahora = Date.now();
  if (cierra <= abre) return 'El cierre debe ser posterior a la apertura.';
  if (cierra <= ahora) return 'El periodo ya habría terminado: elige un cierre en el futuro.';
  if (Math.abs(abre - ahora) > UN_ANIO_MS || Math.abs(cierra - ahora) > UN_ANIO_MS) {
    return 'Las fechas deben estar dentro de un año a partir de hoy.';
  }
  if (abre < new Date(delegacion.startsAt).getTime()) {
    return `El periodo no puede abrir antes de que empiece la delegación (${fechaHoraCompleta(delegacion.startsAt)}).`;
  }
  if (delegacion.endsAt && cierra > new Date(delegacion.endsAt).getTime()) {
    return `El periodo no puede cerrar después de que termine la delegación (${fechaHoraCompleta(delegacion.endsAt)}).`;
  }
  const choque = periodos.find(
    (p) => abre < new Date(p.closesAt).getTime() && cierra > new Date(p.opensAt).getTime(),
  );
  if (choque) return 'Ese horario se cruza con otro periodo de evaluación de este delegado.';
  const largo = instrucciones.trim().length;
  if (largo < 20) return 'Las instrucciones deben tener al menos 20 caracteres.';
  if (largo > 1000) return 'Las instrucciones no pueden pasar de 1000 caracteres.';
  return '';
}

export default function PeriodosEvaluacion({ delegacion, periodos, alCambiar }) {
  const [formAbierto, setFormAbierto] = useState(false);
  const [abreEn, setAbreEn] = useState('');
  const [cierraEn, setCierraEn] = useState('');
  const [instrucciones, setInstrucciones] = useState('');
  const [errorLocal, setErrorLocal] = useState('');
  const [errorBackend, setErrorBackend] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState('');

  const llenos = periodos.length >= MAX_PERIODOS;
  const normalizados = periodos.map((p) => ({ opensAt: p.opensAt, closesAt: p.closesAt }));

  const abrirFormulario = () => {
    const ahora = Date.now();
    setAbreEn(aValorLocal(new Date(ahora)));
    setCierraEn(aValorLocal(new Date(ahora + 7 * DIA_MS)));
    setInstrucciones('');
    setErrorLocal('');
    setErrorBackend('');
    setAviso('');
    setFormAbierto(true);
  };

  const enviar = async (e) => {
    e.preventDefault();
    const problema = validar({ abreEn, cierraEn, instrucciones }, delegacion, normalizados);
    setErrorLocal(problema);
    setErrorBackend('');
    if (problema) return;
    setEnviando(true);
    try {
      await crearPeriodoEvaluacion({
        delegacionId: delegacion.id,
        abreEn: new Date(abreEn).toISOString(),
        cierraEn: new Date(cierraEn).toISOString(),
        instrucciones: instrucciones.trim(),
      });
      setFormAbierto(false);
      setAviso('El periodo de evaluación quedó creado.');
      if (alCambiar) alCambiar();
    } catch (err) {
      setErrorBackend(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const mensaje = errorLocal || errorBackend;

  return (
    <div className="panel-tarjeta ciclo-bloque">
      <div className="ciclo-cabecera">
        <h2>Periodos de evaluación</h2>
        <span className="panel-pildora tono-azul">{periodos.length} de {MAX_PERIODOS}</span>
      </div>
      <p className="ciclo-texto">
        En cada periodo abierto los estudiantes y los docentes de la sección pueden evaluar al delegado
        (una evaluación por persona y por periodo). Se permiten hasta {MAX_PERIODOS} periodos por delegado,
        sin cruzarse entre sí.
      </p>

      {aviso && <div className="panel-aviso panel-aviso-ok" role="status">{aviso}</div>}

      {periodos.length === 0 ? (
        <p className="panel-sin-datos" style={{ marginBottom: '1rem' }}>
          Todavía no hay periodos de evaluación. Abre el primero para que la sección pueda evaluar al delegado.
        </p>
      ) : (
        <ul className="ciclo-periodos">
          {periodos.map((p, i) => {
            const estado = estadoPeriodo(p);
            return (
              <li key={p.periodId} className="ciclo-periodo">
                <div className="ciclo-periodo-cab">
                  <strong>Periodo {i + 1}</strong>
                  <span className={`panel-pildora tono-${estado.tono}`}>{estado.etiqueta}</span>
                  <span className="ciclo-periodo-fechas">
                    {p.totalStudentEvaluations} {p.totalStudentEvaluations === 1 ? 'evaluación' : 'evaluaciones'} de estudiantes
                    {' · '}
                    {p.totalTeacherRatings} {p.totalTeacherRatings === 1 ? 'valoración' : 'valoraciones'} docente
                  </span>
                </div>
                <span className="ciclo-periodo-fechas">
                  {fechaHoraCompleta(p.opensAt)} → {fechaHoraCompleta(p.closesAt)}
                </span>
                <p className="ciclo-periodo-texto">{p.instructions}</p>
              </li>
            );
          })}
        </ul>
      )}

      {formAbierto ? (
        <form className="ciclo-form" onSubmit={enviar} noValidate>
          <div className="ciclo-fechas">
            <div className="ciclo-campo">
              <label htmlFor="ciclo-abre">Abre</label>
              <input id="ciclo-abre" type="datetime-local" value={abreEn} onChange={(e) => setAbreEn(e.target.value)} />
            </div>
            <div className="ciclo-campo">
              <label htmlFor="ciclo-cierra">Cierra</label>
              <input id="ciclo-cierra" type="datetime-local" value={cierraEn} onChange={(e) => setCierraEn(e.target.value)} />
            </div>
          </div>
          <div className="ciclo-campo">
            <label htmlFor="ciclo-instrucciones">Instrucciones para quienes evalúan</label>
            <textarea
              id="ciclo-instrucciones"
              value={instrucciones}
              maxLength={1000}
              placeholder="Ej. Evalúa el desempeño del delegado en la coordinación de la sección durante este periodo."
              onChange={(e) => setInstrucciones(e.target.value)}
            />
            <small>Entre 20 y 1000 caracteres. Las ven estudiantes y docentes al evaluar.</small>
            <span className={`ciclo-contador${instrucciones.trim().length < 20 || instrucciones.length >= 1000 ? ' mal' : ''}`}>
              {instrucciones.trim().length}/1000
            </span>
          </div>
          {mensaje && <div className="panel-aviso panel-aviso-error" role="alert">{mensaje}</div>}
          <div className="ciclo-acciones">
            <button type="submit" className="panel-boton panel-boton-rojo" disabled={enviando}>
              {enviando ? 'Creando…' : 'Crear periodo'}
            </button>
            <button type="button" className="panel-boton panel-boton-claro" onClick={() => setFormAbierto(false)} disabled={enviando}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="ciclo-acciones">
          <button type="button" className="panel-boton panel-boton-rojo" onClick={abrirFormulario} disabled={llenos}>
            <CalendarPlus size={18} /> Abrir periodo de evaluación
          </button>
          {llenos && <span className="ciclo-periodo-fechas">Ya se usaron los {MAX_PERIODOS} periodos permitidos.</span>}
        </div>
      )}
    </div>
  );
}
