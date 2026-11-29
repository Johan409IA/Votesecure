import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarCheck, Flag, Play, Repeat, X, XCircle } from 'lucide-react';
import {
  activarEleccion,
  cancelarEleccion,
  cerrarEleccion,
  crearRepeticion,
  listarEleccionesSeccion,
  programarEleccion,
} from '../../services/ciclo.panel.service';
import { ESTADO_ELECCION, fechaHoraCompleta } from '../formato';
import FormularioEleccion from './FormularioEleccion';
import '../panel.css';
import '../ciclo.css';

const ETAPAS = [
  { clave: 'borrador', etiqueta: 'Borrador' },
  { clave: 'programada', etiqueta: 'Programada' },
  { clave: 'activa', etiqueta: 'Activa' },
  { clave: 'cerrada', etiqueta: 'Cerrada' },
];

// Hora actual que se refresca sola (para habilitar "Activar ahora" cuando llega la hora de inicio).
function useAhora(cadaMs = 30000) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const temporizador = setInterval(() => setAhora(Date.now()), cadaMs);
    return () => clearInterval(temporizador);
  }, [cadaMs]);
  return ahora;
}

// Ventana modal con el mismo estilo que ModalConfirmar, pero con contenido libre.
function Dialogo({ titulo, ancho = false, enviando = false, alCerrar, children }) {
  useEffect(() => {
    const alTeclear = (e) => { if (e.key === 'Escape' && !enviando) alCerrar(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [alCerrar, enviando]);

  return (
    <div className="panel-modal-fondo" onClick={enviando ? undefined : alCerrar} role="presentation">
      <div
        className={`panel-modal${ancho ? ' ciclo-modal-ancho' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="panel-modal-cerrar" onClick={alCerrar} disabled={enviando} aria-label="Cerrar">
          <X size={20} />
        </button>
        <h2>{titulo}</h2>
        {children}
      </div>
    </div>
  );
}

// Diálogo de confirmación simple (programar, activar, cerrar).
function DialogoConfirmar({ titulo, texto, textoConfirmar, enviando, error, alConfirmar, alCerrar }) {
  return (
    <Dialogo titulo={titulo} enviando={enviando} alCerrar={alCerrar}>
      <p className="panel-modal-texto">{texto}</p>
      {error && <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>}
      <div className="panel-modal-acciones">
        <button type="button" className="panel-boton panel-boton-claro" onClick={alCerrar} disabled={enviando}>
          Volver
        </button>
        <button type="button" className="panel-boton panel-boton-rojo" onClick={alConfirmar} disabled={enviando}>
          {enviando ? 'Procesando…' : textoConfirmar}
        </button>
      </div>
    </Dialogo>
  );
}

// Diálogo para cancelar: el backend exige un motivo (1 a 500 caracteres).
function DialogoCancelar({ eleccion, enviando, error, alConfirmar, alCerrar }) {
  const [motivo, setMotivo] = useState('');
  const limpio = motivo.trim();
  const valido = limpio.length >= 1 && limpio.length <= 500;
  const activa = eleccion.status === 'activa';

  return (
    <Dialogo titulo="Cancelar elección" enviando={enviando} alCerrar={alCerrar}>
      <p className="panel-modal-texto">
        {activa
          ? 'La votación en curso se detendrá y no se publicará ningún resultado. '
          : ''}
        Una elección cancelada no se puede reactivar: para volver a votar tendrás que crear una repetición.
      </p>
      <div className="ciclo-campo">
        <label htmlFor="ciclo-motivo">Motivo de la cancelación</label>
        <textarea
          id="ciclo-motivo"
          value={motivo}
          maxLength={500}
          placeholder="Ej. Se registró mal el horario de la votación."
          onChange={(e) => setMotivo(e.target.value)}
        />
        <span className={`ciclo-contador${motivo.length >= 500 ? ' mal' : ''}`}>{motivo.length}/500</span>
      </div>
      {error && <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>}
      <div className="panel-modal-acciones">
        <button type="button" className="panel-boton panel-boton-claro" onClick={alCerrar} disabled={enviando}>
          Volver
        </button>
        <button
          type="button"
          className="panel-boton panel-boton-rojo"
          onClick={() => alConfirmar(limpio)}
          disabled={enviando || !valido}
        >
          {enviando ? 'Cancelando…' : 'Cancelar elección'}
        </button>
      </div>
    </Dialogo>
  );
}

export default function AccionesCiclo({
  estado,
  eleccion,
  alCambiar,
  totalCandidaturas,
  totalHabilitados,
  totalVotaron,
}) {
  const navigate = useNavigate();
  const ahora = useAhora();
  const [dialogo, setDialogo] = useState(null); // programar | activar | cerrar | cancelar | repeticion
  const [enviando, setEnviando] = useState(false);
  const [errorDialogo, setErrorDialogo] = useState('');
  const [aviso, setAviso] = useState('');
  const [repeticiones, setRepeticiones] = useState(null); // repeticiones ya creadas desde esta elección

  const sinVotos = estado === 'cerrada' && totalVotaron === 0;
  const puedeRepetir = estado === 'cancelada' || sinVotos;
  const eleccionId = eleccion?.id;
  const seccionId = eleccion?.sectionId;

  // Antes de ofrecer "Crear repetición", ver si ya existe una vigente para no duplicarla.
  useEffect(() => {
    if (!puedeRepetir || !seccionId) { setRepeticiones(null); return undefined; }
    let activo = true;
    listarEleccionesSeccion(seccionId)
      .then((lista) => {
        if (!activo) return;
        setRepeticiones(
          lista.filter((e) => e.type === 'repeticion' && e.originElectionId === eleccionId && e.status !== 'cancelada'),
        );
      })
      .catch(() => { if (activo) setRepeticiones([]); }); // si falla, el backend valida igual
    return () => { activo = false; };
  }, [puedeRepetir, seccionId, eleccionId]);

  if (!eleccion) return null;

  const inicio = new Date(eleccion.startsAt).getTime();
  const fin = new Date(eleccion.endsAt).getTime();
  const faltanCandidaturas = typeof totalCandidaturas === 'number' && totalCandidaturas < 2;
  const cierreVencido = fin <= ahora;
  const antesDeInicio = ahora < inicio;

  const cerrarDialogo = () => { if (!enviando) { setDialogo(null); setErrorDialogo(''); } };
  const abrirDialogo = (nombre) => { setAviso(''); setErrorDialogo(''); setDialogo(nombre); };

  // Ejecuta una acción del backend, muestra el aviso y pide a la página recargar la elección.
  const ejecutar = async (accion, mensajeOk) => {
    setEnviando(true);
    setErrorDialogo('');
    try {
      await accion();
      setDialogo(null);
      setAviso(mensajeOk);
      if (alCambiar) await alCambiar();
    } catch (err) {
      setErrorDialogo(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const crearLaRepeticion = async (datos) => {
    setErrorDialogo('');
    try {
      const nueva = await crearRepeticion({ seccionId, eleccionOrigenId: eleccionId, ...datos });
      setDialogo(null);
      navigate(`/panel/elecciones/${nueva.id}`);
    } catch (err) {
      setErrorDialogo(err.message);
    }
  };

  const indiceActual = ETAPAS.findIndex((e) => e.clave === estado);
  const info = ESTADO_ELECCION[estado] ?? { etiqueta: estado };

  const botonCancelar = (
    <button type="button" className="panel-boton panel-boton-peligro" onClick={() => abrirDialogo('cancelar')}>
      <XCircle size={18} /> Cancelar elección
    </button>
  );

  const bloqueRepeticion = puedeRepetir && (
    repeticiones === null ? null : repeticiones.length > 0 ? (
      <div className="panel-aviso panel-aviso-info">
        Ya existe una repetición de esta elección ({ESTADO_ELECCION[repeticiones[0].status]?.etiqueta?.toLowerCase() ?? repeticiones[0].status}).{' '}
        <Link to={`/panel/elecciones/${repeticiones[0].id}`}>Ir a la repetición</Link>
      </div>
    ) : (
      <div className="ciclo-acciones">
        <button type="button" className="panel-boton panel-boton-rojo" onClick={() => abrirDialogo('repeticion')}>
          <Repeat size={18} /> Crear repetición
        </button>
      </div>
    )
  );

  return (
    <div className="panel-tarjeta ciclo-bloque">
      <div className="ciclo-cabecera">
        <h2>Ciclo de la elección</h2>
        <span className={`panel-pildora tono-${info.tono ?? 'gris'}`}>{info.etiqueta}</span>
      </div>

      <div className="ciclo-pasos" aria-label="Etapas de la elección">
        {estado === 'cancelada' ? (
          <span className="ciclo-paso cancelada"><XCircle size={16} /> Cancelada</span>
        ) : (
          ETAPAS.map((etapa, i) => (
            <span key={etapa.clave} style={{ display: 'contents' }}>
              <span className={`ciclo-paso${i < indiceActual ? ' hecho' : ''}${i === indiceActual ? ' actual' : ''}`}>
                {etapa.etiqueta}
              </span>
              {i < ETAPAS.length - 1 && <span className="ciclo-paso-sep" aria-hidden="true">›</span>}
            </span>
          ))
        )}
      </div>

      {aviso && <div className="panel-aviso panel-aviso-ok" role="status">{aviso}</div>}

      {/* ── Borrador ── */}
      {estado === 'borrador' && (
        <>
          <p className="ciclo-texto">
            La elección todavía es un borrador. Cuando tenga al menos dos candidaturas y el horario sea
            correcto, prográmala: se activará sola a la hora de inicio.
          </p>
          {faltanCandidaturas && (
            <div className="panel-aviso panel-aviso-info">
              Para programarla se necesitan al menos 2 candidaturas (ahora hay {totalCandidaturas}).
            </div>
          )}
          {cierreVencido && (
            <div className="panel-aviso panel-aviso-error">
              La hora de cierre ya pasó. Edita las fechas de la elección antes de programarla.
            </div>
          )}
          <div className="ciclo-acciones">
            <button
              type="button"
              className="panel-boton panel-boton-rojo"
              onClick={() => abrirDialogo('programar')}
              disabled={faltanCandidaturas || cierreVencido}
            >
              <CalendarCheck size={18} /> Programar elección
            </button>
            {botonCancelar}
          </div>
        </>
      )}

      {/* ── Programada ── */}
      {estado === 'programada' && (
        <>
          {antesDeInicio && (
            <div className="panel-aviso panel-aviso-info">
              Se activará sola el {fechaHoraCompleta(eleccion.startsAt)}. En ese momento el padrón se congela:
              todos los matriculados activos con correo verificado quedan habilitados.
            </div>
          )}
          {!antesDeInicio && !cierreVencido && (
            <div className="panel-aviso panel-aviso-info">
              Ya llegó la hora de inicio. El sistema la activa solo en breve, o puedes activarla ahora.
            </div>
          )}
          {cierreVencido && (
            <div className="panel-aviso panel-aviso-error">
              La hora de cierre ya pasó y la elección no llegó a activarse. Cancélala y crea una repetición.
            </div>
          )}
          <div className="ciclo-acciones">
            <button
              type="button"
              className="panel-boton panel-boton-rojo"
              onClick={() => abrirDialogo('activar')}
              disabled={antesDeInicio || cierreVencido}
              title={antesDeInicio ? 'Solo se puede activar desde la hora de inicio' : undefined}
            >
              <Play size={18} /> Activar ahora
            </button>
            {botonCancelar}
          </div>
        </>
      )}

      {/* ── Activa ── */}
      {estado === 'activa' && (
        <>
          <p className="ciclo-texto">
            La votación está en curso y cierra sola el {fechaHoraCompleta(eleccion.endsAt)}.
            {typeof totalHabilitados === 'number' && typeof totalVotaron === 'number' && (
              <> Hasta ahora votaron {totalVotaron} de {totalHabilitados} habilitados.</>
            )}
          </p>
          <div className="ciclo-acciones">
            <button type="button" className="panel-boton panel-boton-rojo" onClick={() => abrirDialogo('cerrar')}>
              <Flag size={18} /> Cerrar votación ahora
            </button>
            {botonCancelar}
          </div>
        </>
      )}

      {/* ── Cerrada ── */}
      {estado === 'cerrada' && (
        <>
          <p className="ciclo-texto">
            La votación terminó y el resultado ya está publicado.
            {!sinVotos && ' Revisa el resultado y proclama al delegado desde «Resultados y proclamación».'}
          </p>
          {sinVotos && (
            <div className="panel-aviso panel-aviso-info">
              La elección terminó sin votos, así que no hay delegado electo. Puedes crear una repetición.
            </div>
          )}
          {bloqueRepeticion}
        </>
      )}

      {/* ── Cancelada ── */}
      {estado === 'cancelada' && (
        <>
          <p className="ciclo-texto">
            La elección fue cancelada y quedó en solo lectura. Si la sección todavía necesita delegado,
            crea una repetición.
          </p>
          {bloqueRepeticion}
        </>
      )}

      {/* ── Diálogos ── */}
      {dialogo === 'programar' && (
        <DialogoConfirmar
          titulo="Programar elección"
          texto="Al programarla ya no podrás cambiar su nombre ni su horario. Podrás seguir ajustando candidaturas y padrón hasta que se active, y se activará sola a la hora de inicio."
          textoConfirmar="Programar"
          enviando={enviando}
          error={errorDialogo}
          alConfirmar={() => ejecutar(() => programarEleccion(eleccion.id), 'La elección quedó programada.')}
          alCerrar={cerrarDialogo}
        />
      )}
      {dialogo === 'activar' && (
        <DialogoConfirmar
          titulo="Activar elección"
          texto="Se abrirá la votación ahora. El padrón y las candidaturas se congelan: ya no se podrán cambiar."
          textoConfirmar="Activar"
          enviando={enviando}
          error={errorDialogo}
          alConfirmar={() => ejecutar(() => activarEleccion(eleccion.id), 'La votación está abierta.')}
          alCerrar={cerrarDialogo}
        />
      )}
      {dialogo === 'cerrar' && (
        <DialogoConfirmar
          titulo="Cerrar la votación ahora"
          texto={`Se cerrará la votación antes de la hora prevista, se contarán los votos y se publicará el resultado.${typeof totalVotaron === 'number' && typeof totalHabilitados === 'number' ? ` Hasta ahora votaron ${totalVotaron} de ${totalHabilitados} habilitados.` : ''} Esta acción no se puede deshacer.`}
          textoConfirmar="Cerrar votación"
          enviando={enviando}
          error={errorDialogo}
          alConfirmar={() => ejecutar(() => cerrarEleccion(eleccion.id), 'La votación se cerró y el resultado quedó publicado.')}
          alCerrar={cerrarDialogo}
        />
      )}
      {dialogo === 'cancelar' && (
        <DialogoCancelar
          eleccion={eleccion}
          enviando={enviando}
          error={errorDialogo}
          alConfirmar={(motivo) => ejecutar(() => cancelarEleccion(eleccion.id, motivo), 'La elección fue cancelada.')}
          alCerrar={cerrarDialogo}
        />
      )}
      {dialogo === 'repeticion' && (
        <Dialogo titulo="Crear repetición" ancho alCerrar={cerrarDialogo}>
          <p className="panel-modal-texto">
            Se creará una nueva elección en borrador, vinculada a esta. Solo podrán postularse quienes
            fueron candidatos aquí.
          </p>
          <FormularioEleccion
            valorInicial={{ nombre: `${eleccion.name} (repetición)`.slice(0, 160) }}
            textoBoton="Crear repetición"
            alEnviar={crearLaRepeticion}
            alCancelar={cerrarDialogo}
            error={errorDialogo}
          />
        </Dialogo>
      )}
    </div>
  );
}
