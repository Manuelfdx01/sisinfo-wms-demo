# Despliegue full-stack académico: Vercel + FastAPI + PostgreSQL

Esta guía conecta el frontend React con la API incluida en `backend/` y una base PostgreSQL administrada. El resultado permite que varios usuarios trabajen sobre los mismos pedidos, tareas, inventario y usuarios desde el enlace público.

## 1. Qué está implementado

- API FastAPI en `backend/app/main.py`, compatible con Vercel Functions.
- Autenticación JWT y contraseñas PBKDF2 (no se guardan en texto plano en la tabla de autenticación).
- RBAC validado en el servidor para cada acción.
- Estado WMS compartido y versionado en PostgreSQL/JSONB.
- Inicialización de la semilla desde el primer administrador.
- Detección de revisiones concurrentes.
- Sincronización del frontend cada 5 segundos y después de cada acción.
- Modo local con `localStorage` cuando no se configura `VITE_API_URL`.
- Indicador de conexión en el header: **En vivo**, **Conectando**, **Sin conexión** o **Modo local**.

> **Alcance académico:** esta versión usa `wms_shared_state` (documento JSONB versionado) para no duplicar toda la lógica del frontend. No implementa todavía el modelo normalizado completo de `models/sql/schema.sql`, Keycloak, Kafka, Saga, multi-AZ ni DRP productivo.

## 2. Arquitectura del despliegue

```text
Navegador A / Navegador B
          │
          ▼
React + Vite — proyecto Vercel frontend
          │ VITE_API_URL
          ▼
FastAPI — proyecto Vercel backend
          │ DATABASE_URL
          ▼
PostgreSQL — Neon, Supabase u otro proveedor administrado
```

No necesitas instalar PostgreSQL en tu computador ni ejecutar SQL para el MVP. La API crea automáticamente las tablas `auth_users` y `wms_shared_state` en su primer inicio.

## 3. Pasos externos que debes hacer tú

Estos pasos requieren tus cuentas y credenciales; no los compartas ni los subas a Git.

### A. Crear PostgreSQL en Neon o Supabase

1. Crea una cuenta en [Neon](https://neon.tech) o [Supabase](https://supabase.com).
2. Crea un proyecto/base de datos, preferiblemente en una región cercana a tus usuarios y a la región de Vercel.
3. Copia la cadena de conexión con SSL. Se verá aproximadamente así:

   ```text
   postgresql://USUARIO:PASSWORD@HOST:5432/BASE?sslmode=require
   ```

4. No pegues esa cadena en el código ni en el README.

### B. Crear el proyecto backend en Vercel

1. En Vercel selecciona **Add New → Project** e importa el mismo repositorio.
2. Usa esta configuración:

   | Campo | Valor |
   |---|---|
   | Root Directory | `backend` |
   | Framework | FastAPI (si lo detecta) / Other |
   | Runtime | Python |
   | Build Command | Detección automática |
   | Output | No aplica |

3. En **Settings → Environment Variables**, agrega para **Production**:

   | Variable | Valor |
   |---|---|
   | `DATABASE_URL` | Cadena PostgreSQL copiada |
   | `JWT_SECRET` | Clave aleatoria larga y privada |
   | `CORS_ORIGINS` | `https://TU-FRONTEND.vercel.app` |

   Para pruebas puedes incluir también el origen local separado por coma:

   ```text
   http://localhost:3000,https://TU-FRONTEND.vercel.app
   ```

4. Despliega.
5. Abre en el navegador:

   ```text
   https://TU-BACKEND.vercel.app/api/v1/health
   ```

   Debe responder `"status":"ok"`, `"database":"postgresql"` y `"persistent":true`.

### C. Conectar el proyecto frontend existente

1. Entra al proyecto Vercel del frontend.
2. Ve a **Settings → Environment Variables**.
3. Agrega para **Production**:

   ```text
   VITE_API_URL=https://TU-BACKEND.vercel.app/api/v1
   ```

   No agregues `DATABASE_URL` ni `JWT_SECRET` al frontend.
4. Redeploy del frontend.
5. Vuelve al backend y verifica que `CORS_ORIGINS` contenga exactamente el dominio público del frontend.

### D. Inicializar los datos compartidos

1. Como primer acceso al entorno nuevo, inicia sesión con:

   ```text
   admin.wms@empresa.com
   demo123
   ```

2. El primer administrador carga automáticamente los datos semilla compartidos.
3. El header debe mostrar **En vivo**.
4. Después entra en una ventana de incógnito con `picker1@empresa.com` / `demo123` y prueba el flujo entre roles.

## 4. Prueba de humo recomendada

1. Administrador: crea un usuario y cierra sesión.
2. Inicia sesión con el usuario creado para confirmar que la credencial persistió.
3. Coordinador: crea una ola.
4. Picker: inicia y completa una tarea.
5. Packer: completa el empaque.
6. Coordinador/Outbound: genera un manifiesto.
7. Recarga ambos navegadores y confirma que el estado se conserva.
8. Con dos ventanas abiertas, verifica que la otra ventana se actualiza en un máximo aproximado de 5 segundos.

## 5. Ejecución local

### Backend

Desde la raíz del repositorio:

```bash
cd backend
../venv/bin/pip install -r requirements.txt
cp .env.example .env
```

Edita `.env` con tu `DATABASE_URL`, `JWT_SECRET` y orígenes. Después:

```bash
../venv/bin/uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Si no configuras `DATABASE_URL`, se usa SQLite temporal únicamente para desarrollo. Ese modo no es persistente en Vercel.

### Frontend

En otra terminal:

```bash
cd frontend
cp .env.example .env.local
```

Para probar el backend local, deja:

```env
VITE_API_URL=http://localhost:8000/api/v1
```

Después:

```bash
npm run dev
```

El frontend se abre en `http://localhost:3000`. Si eliminas `VITE_API_URL`, vuelve al modo local sin backend.

## 6. Comportamiento y límites

- La acción del usuario se refleja inmediatamente en su interfaz y se envía a la API.
- Otros usuarios conectados reciben los cambios en el siguiente refresco, aproximadamente cada 5 segundos.
- Si dos usuarios editan sobre la misma revisión, el segundo recibe la versión actual y se le pide repetir la acción.
- La contraseña nunca se devuelve en el estado compartido; al editar un usuario, dejar la contraseña vacía conserva la anterior.
- Las credenciales iniciales usan `demo123`. Para una presentación pública, cambia las contraseñas desde administración.
- El modo local y el modo API son fuentes separadas; no hay sincronización bidireccional ni resolución automática entre ambos.

## 7. Evolución hacia la arquitectura del documento

Para producción se debe migrar el estado JSONB a tablas normalizadas de `models/sql/schema.sql`, incorporar migraciones, OIDC/Keycloak, Outbox/Kafka, pruebas de concurrencia, observabilidad, réplicas, backups/PITR y despliegue multi-AZ. Este MVP demuestra el flujo full-stack, no esos requisitos productivos.
