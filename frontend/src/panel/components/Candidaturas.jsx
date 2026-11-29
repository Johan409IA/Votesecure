import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import Avatar from '../../components/Avatar';
import { agregarCandidatura, quitarCandidatura } from '../../services/eleccion.panel.service';
import AgregarMatricula from './AgregarMatricula';
import ModalConfirmar from './ModalConfirmar';
import '../panel.css';
import '../eleccion.css';

// Candidaturas de una elección: alta y baja mientras esté en borrador o programada.
//   eleccion       la elección completa
//   candidaturas   [{ id, enrollmentId, studentName, studentEmail, photoUrl }]
//   matriculas     matrículas de la sección (para elegir a quién postular)
//   editable       true solo en borrador / programada
//   alCambiar      () => void — el padre vuelve a cargar la elección
//   soloMatriculas opcional: ids de matrícula permitidos (en una repetición solo pueden
//                  postularse quienes ya fueron candidatos de la elección de origen)
export default function Candidaturas({ eleccion, candidaturas, matriculas, editable, alCambiar, soloMatriculas = null }) {
  const [aviso, setAviso] = useState(null);
  const [aQuitar, setAQuitar] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [errorModal, setErrorModal] = useState('');

  const disponibles = useMemo(() => {
    const ya = new Set(candidaturas.map((c) => c.enrollmentId));
    return matriculas.filter(
      (m) => m.active && !ya.has(m.id) && (!soloMatriculas || soloMatriculas.includes(m.id)),
    );
  }, [matriculas, candidaturas, soloMatriculas]);

  const agregar = async (matriculaId) => {
    setAviso(null);
    try {
      await agregarCandidatura(eleccion.id, matriculaId);
      setAviso({ tipo: 'ok', texto: 'Candidatura agregada.' });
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
      await quitarCandidatura(eleccion.id, aQuitar.id);
      setAQuitar(null);
      setAviso({ tipo: 'ok', texto: 'Candidatura retirada.' });
      alCambiar();
    } catch (err) {
      setErrorModal(err.message);
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="panel-tarjeta elec-bloque">
      <div className="elec-bloque-cabecera">
        <h2>Candidaturas</h2>
        <span className="panel-pildora tono-azul">{candidaturas.length}</span>
      </div>
      <p>
        {editable
          ? (soloMatriculas
            ? 'En una repetición solo pueden postularse quienes fueron candidatos de la elección de origen. Para programarla se necesitan al menos dos.'
            : 'Estudiantes que se postulan. Para programar la elección se necesitan al menos dos.')
          : 'Las candidaturas ya no se pueden modificar.'}
      </p>

      {aviso && (
        <div className={`panel-aviso panel-aviso-${aviso.tipo}`} role={aviso.tipo === 'error' ? 'alert' : 'status'}>
          {aviso.texto}
        </div>
      )}

      {editable && <AgregarMatricula opciones={disponibles} etiqueta="candidato" alAgregar={agregar} />}

      {candidaturas.length === 0 ? (
        <p className="panel-sin-datos">Todavía no hay candidaturas.</p>
      ) : (
        <ul className="elec-lista">
          {candidaturas.map((c) => (
            <li key={c.id}>
              <div className="panel-persona">
                <Avatar nombre={c.studentName} fotoUrl={c.photoUrl} tamano={46} />
                <div>
                  <strong>{c.studentName}</strong>
                  <span>{c.studentEmail}</span>
                </div>
              </div>
              {editable && (
                <button
                  type="button"
                  className="panel-boton panel-boton-chico panel-boton-peligro"
                  onClick={() => { setErrorModal(''); setAQuitar(c); }}
                >
                  <Trash2 size={15} /> Retirar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {aQuitar && (
        <ModalConfirmar
          titulo="Retirar candidatura"
          texto={`¿Retirar la candidatura de ${aQuitar.studentName}?`}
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
