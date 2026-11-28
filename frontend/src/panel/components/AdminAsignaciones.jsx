import { useState } from 'react';
import { CheckCircle2, UserCheck, UserMinus, UserPlus, XCircle } from 'lucide-react';
import Avatar from '../../components/Avatar';
import { asignarDocente, cambiarAsignacion } from '../../services/seccion.panel.service';
import ModalConfirmar from './ModalConfirmar';
import BuscadorPersonas from './BuscadorPersonas';
import '../secciones.css';

// Bloque solo del administrador: docentes asignados a la sección, con altas,
// bajas y reactivación de asignaciones.
export default function AdminAsignaciones({ seccionId, asignaciones, alActualizarAsignaciones }) {
  const [verBuscador, setVerBuscador] = useState(false);
  const [aRetirar, setARetirar] = useState(null); // asignación a retirar
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState(null); // { tipo, texto }

  const asignar = async (persona) => {
    setEnviando(true);
    setError('');
    setAviso(null);
    try {
      const asignacion = await asignarDocente(seccionId, persona.id);
      alActualizarAsignaciones([...asignaciones, asignacion]);
      setAviso({ tipo: 'ok', texto: `${persona.nombre} quedó asignado como docente de la sección.` });
      setVerBuscador(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const cambiar = async (asignacion, activa) => {
    setEnviando(true);
    setError('');
    setAviso(null);
    try {
      await cambiarAsignacion(asignacion.id, activa);
      alActualizarAsignaciones(
        asignaciones.map((a) => (a.id === asignacion.id ? { ...a, activa } : a))
      );
      setARetirar(null);
      setAviso({
        tipo: 'ok',
        texto: activa
          ? `${asignacion.teacherName} volvió a estar asignado a la sección.`
          : `La asignación de ${asignacion.teacherName} quedó retirada.`,
      });
    } catch (err) {
      if (activa) setAviso({ tipo: 'error', texto: err.message });
      else setError(err.message); // el retiro se confirmó en el modal
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="secciones-tab secciones-admin">
      <div className="secciones-admin-cabecera">
        <h2>Docentes asignados</h2>
        <button
          type="button"
          className="panel-boton panel-boton-chico panel-boton-gris"
          onClick={() => { setVerBuscador(!verBuscador); setError(''); }}
          disabled={enviando}
        >
          <UserPlus size={16} /> {verBuscador ? 'Cerrar buscador' : 'Asignar docente'}
        </button>
      </div>
      <p className="secciones-ayuda">
        El docente asignado y activo administra la sección: bloquea inscripciones,
        crea su elección y la proyecta en clase.
      </p>

      {aviso && (
        <div className={`panel-aviso panel-aviso-${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
          {aviso.texto}
        </div>
      )}

      {verBuscador && (
        <div className="panel-tarjeta secciones-tarjeta-buscador">
          <p className="secciones-ayuda">
            Busca al docente por nombre o correo y elígelo para asignarlo.
          </p>
          <BuscadorPersonas tipo="docente" alElegir={asignar} enviando={enviando} />
        </div>
      )}

      {error && <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>}

      {asignaciones.length === 0 ? (
        <div className="panel-vacio">
          <UserCheck size={34} />
          <h2>Nadie asignado todavía</h2>
          <p>Asigna al docente responsable de esta sección.</p>
        </div>
      ) : (
        <div className="panel-tabla-caja">
          <table className="panel-tabla">
            <thead>
              <tr>
                <th>Docente</th>
                <th>Estado</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {asignaciones.map((a) => (
                <tr key={a.id} className={a.activa ? '' : 'fila-inactiva'}>
                  <td>
                    <div className="panel-persona">
                      <Avatar nombre={a.teacherName} tamano={42} />
                      <div>
                        <strong>{a.teacherName}</strong>
                        <span>{a.teacherEmail}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`panel-pildora ${a.activa ? 'tono-verde' : 'tono-gris'}`}>
                      {a.activa ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      {a.activa ? 'Activa' : 'Retirada'}
                    </span>
                  </td>
                  <td className="panel-derecha">
                    <button
                      type="button"
                      className={`panel-boton panel-boton-chico ${a.activa ? 'panel-boton-peligro' : 'panel-boton-gris'}`}
                      onClick={() => {
                        if (a.activa) {
                          setError('');
                          setARetirar(a);
                        } else {
                          cambiar(a, true);
                        }
                      }}
                      disabled={enviando}
                    >
                      <UserMinus size={15} />
                      {a.activa ? 'Retirar' : 'Reactivar'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {aRetirar && (
        <ModalConfirmar
          titulo="Retirar asignación"
          texto={`¿Retirar la asignación de ${aRetirar.teacherName}? Dejará de ver y administrar esta sección, aunque puedes reactivarla después.`}
          textoConfirmar="Retirar asignación"
          peligro
          enviando={enviando}
          error={error}
          alConfirmar={() => cambiar(aRetirar, false)}
          alCancelar={() => setARetirar(null)}
        />
      )}
    </section>
  );
}
