import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { crearSeccion } from '../../services/seccion.panel.service';
import '../secciones.css';

// Ventana "Nueva sección": crea la sección y el backend genera el código
// SEC-XXXX con el que se unirán los estudiantes. Reutiliza las clases
// panel-modal-* de panel.css y define solo los campos en secciones.css.
export default function ModalNuevaSeccion({ alCerrar, alCreada }) {
  const [codigoCurso, setCodigoCurso] = useState('');
  const [nombreCurso, setNombreCurso] = useState('');
  const [periodoAcademico, setPeriodoAcademico] = useState('');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    const alTeclear = (e) => { if (e.key === 'Escape' && !enviando) alCerrar(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [alCerrar, enviando]);

  const enviar = async (e) => {
    e.preventDefault();
    if (enviando) return;
    setError('');
    if (nombreCurso.trim().length < 3) {
      setError('El nombre del curso necesita al menos 3 caracteres.');
      return;
    }
    setEnviando(true);
    try {
      const seccion = await crearSeccion({
        codigoCurso: codigoCurso.trim(),
        nombreCurso: nombreCurso.trim(),
        periodoAcademico: periodoAcademico.trim(),
      });
      alCreada(seccion);
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  return (
    <div className="panel-modal-fondo" onClick={enviando ? undefined : alCerrar} role="presentation">
      <form
        className="panel-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="secciones-modal-titulo"
        onSubmit={enviar}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" className="panel-modal-cerrar" onClick={alCerrar} disabled={enviando} aria-label="Cerrar">
          <X size={20} />
        </button>
        <h2 id="secciones-modal-titulo">Nueva sección</h2>
        <p className="panel-modal-texto">
          Los estudiantes se unirán con el código de sección que se genera
          automáticamente al crearla.
        </p>

        <div className="secciones-campos">
          <label className="secciones-campo">
            <span>Código del curso</span>
            <input
              type="text"
              required
              maxLength={30}
              placeholder="Ej. SI101"
              value={codigoCurso}
              onChange={(e) => setCodigoCurso(e.target.value)}
              disabled={enviando}
            />
          </label>
          <label className="secciones-campo">
            <span>Nombre del curso</span>
            <input
              type="text"
              required
              maxLength={160}
              placeholder="Ej. Principio de Algoritmos"
              value={nombreCurso}
              onChange={(e) => setNombreCurso(e.target.value)}
              disabled={enviando}
            />
          </label>
          <label className="secciones-campo">
            <span>Período académico</span>
            <input
              type="text"
              required
              maxLength={30}
              placeholder="Ej. 2026-2"
              value={periodoAcademico}
              onChange={(e) => setPeriodoAcademico(e.target.value)}
              disabled={enviando}
            />
          </label>
        </div>

        {error && <div className="panel-aviso panel-aviso-error" role="alert">{error}</div>}

        <div className="panel-modal-acciones">
          <button type="button" className="panel-boton panel-boton-claro" onClick={alCerrar} disabled={enviando}>
            Cancelar
          </button>
          <button type="submit" className="panel-boton panel-boton-rojo" disabled={enviando}>
            {enviando ? 'Creando…' : 'Crear sección'}
          </button>
        </div>
      </form>
    </div>
  );
}
