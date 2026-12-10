import { Router } from 'express';
import { CSRF_COOKIE_NAME, SESSION_COOKIE_NAME } from '../../application/services/sessions';
import * as auth from '../../application/use-cases/auth.use-cases';
import * as userUseCases from '../../application/use-cases/user.use-cases';
import { authenticate } from '../middleware/session';
import { validate, validateData } from '../middleware/validate';
import { loginRateLimit, registerRateLimit, resendVerificationRateLimit } from '../middleware/rate-limits';
import {
  cambiarContrasenaSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  verifyQuerySchema
} from '../dto/auth.dto';
import type { ApiContext } from '../context';
import type { SessionUser } from '../../application/policies';

// §10/Anexo B: las claves JSON del contrato van en español (convención del
// proyecto); los campos internos de TypeScript siguen en inglés.
function toPublicUser(user: SessionUser): {
  id: number;
  nombre: string;
  correo: string;
  tipo: SessionUser['type'];
  correoVerificado: boolean;
} {
  return {
    id: user.id,
    nombre: user.name,
    correo: user.email,
    tipo: user.type,
    correoVerificado: user.emailVerified
  };
}

export function createAuthRoutes(ctx: ApiContext): Router {
  const router = Router();

  // Atributos de cookies derivados del FRONTEND_URL (F-010): Secure del
  // esquema y dominio para la cookie CSRF (ver comentario en /auth/login).
  const frontendUrl = new URL(ctx.env.FRONTEND_URL);
  const secureCookies = frontendUrl.protocol === 'https:';
  const csrfDomain = frontendUrl.hostname;

  router.post('/auth/registro', registerRateLimit, validate(registerSchema), async (req, res, next) => {
    try {
      await auth.registerUser(
        {
          name: req.body.nombre,
          email: req.body.correo,
          password: req.body.contrasena
        },
        ctx.mail,
        ctx.env.FRONTEND_URL
      );
      res
        .status(201)
        .json({ mensaje: 'Si el correo es valido recibiras un enlace de verificacion' });
    } catch (error) {
      next(error);
    }
  });

  // Reenvio del enlace de verificacion. La respuesta es identica exista o no
  // la cuenta (sin enumeracion); el rate limit por IP va primero.
  router.post(
    '/auth/reenviar-verificacion',
    resendVerificationRateLimit,
    validate(resendVerificationSchema),
    async (req, res, next) => {
      try {
        await auth.resendVerification(req.body.correo, ctx.mail, ctx.env.FRONTEND_URL);
        res.json({
          mensaje: 'Si la cuenta existe y no esta verificada, recibiras un nuevo enlace'
        });
      } catch (error) {
        next(error);
      }
    }
  );

  router.post('/auth/login', loginRateLimit, validate(loginSchema), async (req, res, next) => {
    try {
      const session = await auth.login(
        { email: req.body.correo, password: req.body.contrasena },
        ctx.env.SESION_TTL_HORAS
      );
      // El frontend vive en el dominio del FRONTEND_URL y la API en un
      // subdominio: una cookie sin Domain es host-only y document.cookie del
      // frontend no la puede leer, rompiendo el doble envio CSRF (403 en toda
      // mutacion con sesion). La de sesion sigue host-only: solo hace falta
      // viajar al host de la API.
      const maxAge = ctx.env.SESION_TTL_HORAS * 60 * 60 * 1000;
      res.cookie(SESSION_COOKIE_NAME, session.sessionToken, {
        httpOnly: true,
        secure: secureCookies,
        sameSite: 'lax',
        maxAge,
        path: '/'
      });
      res.cookie(CSRF_COOKIE_NAME, session.csrfToken, {
        httpOnly: false,
        secure: secureCookies,
        sameSite: 'lax',
        maxAge,
        path: '/',
        domain: csrfDomain
      });
      res.json({ usuario: toPublicUser(session.user) });
    } catch (error) {
      next(error);
    }
  });

  router.post('/auth/logout', authenticate, async (req, res, next) => {
    try {
      await auth.logout(req.user!.id);
      res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
      res.clearCookie(CSRF_COOKIE_NAME, { path: '/', domain: csrfDomain });
      res.json({ mensaje: 'Sesion cerrada' });
    } catch (error) {
      next(error);
    }
  });

  // F-009: cambio de contrasena del usuario autenticado; la sesion actual se
  // invalida en la BD, por lo que se limpian las cookies.
  router.post(
    '/auth/cambiar-contrasena',
    authenticate,
    validate(cambiarContrasenaSchema),
    async (req, res, next) => {
      try {
        await userUseCases.changePassword(
          req.user!,
          req.body.contrasenaActual,
          req.body.contrasenaNueva
        );
        res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
        res.clearCookie(CSRF_COOKIE_NAME, { path: '/', domain: csrfDomain });
        res.json({ mensaje: 'Contrasena actualizada' });
      } catch (error) {
        next(error);
      }
    }
  );

  router.get('/auth/verificar', async (req, res) => {
    try {
      const { correo, token } = validateData(verifyQuerySchema, req.query);
      await auth.verifyEmail(correo, token);
      res.redirect(`${ctx.env.FRONTEND_URL}/verificar-correo?estado=ok`);
    } catch {
      res.redirect(`${ctx.env.FRONTEND_URL}/verificar-correo?estado=error`);
    }
  });

  router.get('/auth/yo', authenticate, async (req, res, next) => {
    try {
      const fotoUrl = await userUseCases.getOwnPhoto(req.user!);
      res.json({ usuario: { ...toPublicUser(req.user!), fotoUrl } });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
