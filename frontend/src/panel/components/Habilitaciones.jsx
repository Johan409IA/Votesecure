import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { agregarHabilitacion, quitarHabilitacion } from '../../services/eleccion.panel.service';
import AgregarMatricula from './AgregarMatricula';
import ModalConfirmar from './ModalConfirmar';
import '../panel.css';
import '../eleccion.css';

// Padrón (habilitaciones de voto) de una elección.
// Al ACTIVAR la elección el sistema habilita solo a todos los matriculados activos
// y verificados, y el padrón queda congelado. Aquí se pueden ajustar a mano antes de eso.
//   eleccion, habilitaciones [{ id, enrollmentId, studentName, studentEmail, hasVoted }]
//   matriculas, editable, alCambiar  — igual que en Candidaturas.
export default function Habilitaciones({ eleccion, habilitaciones, matriculas, editable, alCambiar }) {
  const [aviso, setAviso] = useState(null);
  const [aQuitar, setAQuitar] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [errorModal, setErrorModal] = useState('');

  const disponibles = useMemo(() => {
    const ya = new Set(habilitaciones.map((h) => h.enrollmentId));
    return matriculas.filter((m) => m.active && !ya.has(m.id));
  }, [matriculas, habilitaciones]);

  const agregar = async (matriculaId) => {
    setAviso(null);
    try {
      await agregarHabilitacion(eleccion.id, matriculaId);
      setAviso({ tipo: 'ok', texto: 'Votante habilitado.' });
      alCambiar();
      return true;
    } catch (err) {
      setAviso({ tipo: 'error', texto: err.message });
      return false;
    }
  };

  const quitar = async () => {
    setEnviando(true);
    setErrorModal('');
    try {
      await quitarHabilitacion(eleccion.id, aQuitar.id);
      setAQuitar(null);
      setAviso({ tipo: 'ok', texto: 'Habilitación retirada.' });
      alCambiar();
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setEnviando(false);
    }
  };

  const votaron = habilitaciones.filter((h) => h.hasVoted).length;
  const mostrarVoto = !editable; // activa / cerrada: ya hay votos que contar

  return (
    <div className="panel-tarjeta elec-bloque">
      <div className="elec-bloque-cabecera">
        <h2>Padrón de votantes</h2>
        <span className="panel-pildora tono-azul">{habilitaciones.length}</span>
      </div>
      <p>
        {editable
          ? 'Al activar la elección, todos los estudiantes matriculados (activos y con correo verificado) quedan habilitados automáticamente y el padrón se congela. Aquí puedes habilitar o retirar a alguien antes de eso.'
          : 'El padrón está congelado y ya no se puede modificar.'}
      </p>

      {aviso && (
        <div className={`panel-aviso panel-aviso-${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
          {aviso.texto}
        </div>
      )}

      {editable && <AgregarMatricula opciones={disponibles} etiqueta="votante" alAgregar={agregar} />}

      {mostrarVoto && habilitaciones.length > 0 && (
        <p className="panel-aviso panel-aviso-info">{votaron} de {habilitaciones.length} habilitados ya votaron.</p>
      )}

      {habilitaciones.length === 0 ? (
        <p className="panel-sin-datos">
          {editable ? 'Aún no hay habilitaciones manuales; se generarán al activar.' : 'No hay votantes habilitados.'}
        </p>
      ) : (
        <div className="panel-tabla-caja">
          <table className="panel-tabla">
            <thead>
              <tr>
                <th>Estudiante</th>
                {mostrarVoto && <th>Voto</th>}
                <th></th>
              </tr>
            </thead>
            <tbody>
              {habilitaciones.map((h) => (
                <tr key={h.id}>
                  <td>
                    <div className="panel-persona">
                      <div>
                        <strong>{h.studentName}</strong>
                        <span>{h.studentEmail}</span>
                      </div>
                    </div>
                  </td>
                  {mostrarVoto && (
                    <td>
                      <span className={`panel-pildora ${h.hasVoted ? 'tono-verde' : 'tono-gris'}`}>
                        {h.hasVoted ? 'Ya votó' : 'Pendiente'}
                      </span>
                    </td>
                  )}
                  <td className="panel-derecha">
                    {editable && (
                      <button
                        type="button"
                        className="panel-boton panel-boton-chico panel-boton-peligro"
                        onClick={() => { setErrorModal(''); setAQuitar(h); }}
                      >
                        <Trash2 size={15} /> Retirar
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {aQuitar && (
        <ModalConfirmar
          titulo="Retirar habilitación"
          texto={`¿Retirar a ${aQuitar.studentName} del padrón? No podrá votar en esta elección.`}
          textoConfirmar="Retirar"
          peligro
          enviando={enviando}
          error={errorModal}
          alConfirmar={quitar}
          alCancelar={() => setAQuitar(null)}
        />
      )}
    </div>
  );
}
