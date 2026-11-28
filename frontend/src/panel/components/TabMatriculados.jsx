import { useState } from 'react';
import { CheckCircle2, UserPlus, UserX, XCircle, Users } from 'lucide-react';
import Avatar from '../../components/Avatar';
import { useAuth } from '../../hooks/useAuth';
import { cambiarMatricula, matricularEstudiante } from '../../services/seccion.panel.service';
import ModalConfirmar from './ModalConfirmar';
import BuscadorPersonas from './BuscadorPersonas';
import '../secciones.css';

// Pestaña "Matriculados" del detalle de sección. El docente ve la lista;
// el administrador además matricula, retira y reactiva matrículas.
export default function TabMatriculados({ seccionId, matriculas, alActualizarMatriculas }) {
  const { esAdmin } = useAuth();
  const [verBuscador, setVerBuscador] = useState(false);
  const [aRetirar, setARetirar] = useState(null); // matrícula a retirar
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState(null); // { tipo, texto }

  const alActualizar = (nuevaLista) => {
    alActualizarMatriculas(nuevaLista);
  };

  const matricular = async (persona) => {
    setEnviando(true);
    setError('');
    setAviso(null);
    try {
      const matricula = await matricularEstudiante(seccionId, persona.id);
      alActualizar([...matriculas, matricula]);
      setAviso({ tipo: 'ok', texto: `${persona.nombre} quedó matriculado en la sección.` });
      setVerBuscador(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const cambiar = async (matricula, activa) => {
    setEnviando(true);
    setError('');
    setAviso(null);
    try {
      await cambiarMatricula(matricula.id, activa);
      alActualizar(matriculas.map((m) => (m.id === matricula.id ? { ...m, activa } : m)));
      setARetirar(null);
      setAviso({
        tipo: 'ok',
        texto: activa
          ? `${matricula.studentName} volvió a estar matriculado.`
          : `La matrícula de ${matricula.studentName} quedó retirada.`,
      });
    } catch (err) {
      if (activa) setAviso({ tipo: 'error', texto: err.message });
      else setError(err.message); // el retiro se confirmó en el modal
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="secciones-tab">
      {aviso && (
        <div className={`panel-aviso panel-aviso-${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
          {aviso.texto}
        </div>
      )}

      {esAdmin && (
        <div className="secciones-tab-acciones">
          <button
            type="button"
            className="panel-boton panel-boton-chico panel-boton-gris"
            onClick={() => { setVerBuscador(!verBuscador); setError(''); }}
            disabled={enviando}
          >
            <UserPlus size={16} /> {verBuscador ? 'Cerrar buscador' : 'Añadir estudiante'}
          </button>
        </div>
      )}

      {esAdmin && verBuscador && (
        <div className="panel-tarjeta secciones-tarjeta-buscador">
          <p className="secciones-ayuda">
            Busca al estudiante por nombre o correo y elígelo para matricularlo. Debe
            tener su correo verificado y cuenta activa.
          </p>
          <BuscadorPersonas tipo="estudiante" alElegir={matricular} enviando={enviando} />
        </div>
      )}

      {error && <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>}

      {matriculas.length === 0 ? (
        <div className="panel-vacio">
          <Users size={34} />
          <h2>Sin matriculados todavía</h2>
          <p>
            {esAdmin
              ? 'Añade estudiantes manualmente o comparte el código de sección para que se unan solos.'
              : 'Comparte el código de la sección para que los estudiantes se unan.'}
          </p>
        </div>
      ) : (
        <div className="panel-tabla-caja">
          <table className="panel-tabla">
            <thead>
              <tr>
                <th>Estudiante</th>
                <th>Estado</th>
                {esAdmin && <th></th>}
              </tr>
            </thead>
            <tbody>
              {matriculas.map((m) => (
                <tr key={m.id} className={m.activa ? '' : 'fila-inactiva'}>
                  <td>
                    <div className="panel-persona">
                      <Avatar nombre={m.studentName} tamano={42} />
                      <div>
                        <strong>{m.studentName}</strong>
                        <span>{m.studentEmail}</span>
                      </div>
                    </div>
                  </td>
                  <td>
                    <span className={`panel-pildora ${m.activa ? 'tono-verde' : 'tono-gris'}`}>
                      {m.activa ? <CheckCircle2 size={14} /> : <XCircle size={14} />}
                      {m.activa ? 'Activa' : 'Retirada'}
                    </span>
                  </td>
                  {esAdmin && (
                    <td className="panel-derecha">
                      <button
                        type="button"
                        className={`panel-boton panel-boton-chico ${m.activa ? 'panel-boton-peligro' : 'panel-boton-gris'}`}
                        onClick={() => {
                          if (m.activa) {
                            setError('');
                            setARetirar(m);
                          } else {
                            cambiar(m, true);
                          }
                        }}
                        disabled={enviando}
                      >
                        <UserX size={15} />
                        {m.activa ? 'Retirar' : 'Reactivar'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {aRetirar && (
        <ModalConfirmar
          titulo="Retirar matrícula"
          texto={`¿Retirar la matrícula de ${aRetirar.studentName}? Saldrá del padrón de la sección, aunque puedes reactivarla después.`}
          textoConfirmar="Retirar matrícula"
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
