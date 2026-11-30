# HeavyMach Perú — Backend

API REST inicial para el sistema de gestión, cotización y alquiler de maquinaria pesada. La Fase 1 establece la configuración y arquitectura base; los módulos funcionales se implementarán por fases.

## Tecnologías

Node.js (20 o superior), Express 5, MongoDB con Mongoose, dotenv, CORS, Helmet, Morgan, express-rate-limit, Zod y Nodemon. Las pruebas usan el runner nativo de Node y Supertest.

## Requisitos y configuración

Instala Node.js 20 o superior y npm. Copia `.env.example` como `.env` en esta carpeta y completa `MONGODB_URI` con la cadena de conexión de tu clúster MongoDB Atlas. No compartas ni subas `.env`.

En Atlas, crea un clúster, un usuario de base de datos con contraseña, permite la IP desde la que se conectará el backend y copia el URI de conexión. Sustituye usuario, contraseña y nombre de base de datos según los valores reales. No guardes estas credenciales en el repositorio.

Variables disponibles:

| Variable | Uso |
| --- | --- |
| `NODE_ENV` | `development`, `test` o `production` |
| `PORT` | Puerto HTTP; valor local predeterminado `5000` |
| `MONGODB_URI` | URI obligatoria de MongoDB |
| `FRONTEND_URL` | Origen permitido para CORS |

## Ejecutar desde PowerShell

```powershell
cd backend
Copy-Item .env.example .env
# Edita .env y asigna MONGODB_URI antes de iniciar
npm.cmd install
npm.cmd run dev
```

Para producción local: `npm.cmd start`. Pruebas: `npm.cmd test`. El servidor valida el entorno y espera una conexión correcta con MongoDB antes de escuchar solicitudes.

## Endpoint disponible

`GET http://localhost:5000/api/health` informa la disponibilidad de la API y de MongoDB. Devuelve HTTP 200 cuando MongoDB está conectado y HTTP 503 cuando no está disponible.

## Arquitectura

El backend es un monolito modular con capas de rutas, controladores, servicios, modelos, validadores, configuración, middleware y utilidades. `app.js` configura Express sin abrir conexiones; `server.js` valida el entorno, conecta MongoDB y administra el ciclo de vida HTTP.

## Roles previstos

ADMIN, STAFF y CLIENT son roles autenticados previstos para fases futuras. Los visitantes podrán consultar los recursos públicos que se definan más adelante. La autenticación y autorización aún no están implementadas.

## Estado actual

Fase 1: configuración, conexión a base de datos, endpoint de salud, manejo base de errores, documentación y pruebas iniciales. Los demás módulos y endpoints permanecen pendientes.
