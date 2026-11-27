# NEW_LABCONTROL — Control-Lab LIMS (ISO/IEC 17025)

Sistema Integral de Gestión de Laboratorio (LIMS) bajo lineamientos **ISO/IEC 17025:2017**, desarrollado con **Next.js 16 (App Router)**, **React 19**, **Tailwind CSS v4** y **Supabase** (PostgreSQL + Auth + Storage).

## Características Principales

- **Gestión de Laboratorio ISO/IEC 17025:** Recepción y custodia de muestras, estaciones GIS, monitoreos, ensayos e incertidumbre, revisión técnica, informes oficiales imprimibles, calibración de equipos, inventario/reactivos, SGC, mejora continua, personal, flota y auditoría forense inmutable.
- **Módulo de Marca Blanca (Exclusivo Administrador):** Disponible en `/configuracion`, permite personalizar razón social, NIT, dirección, contactos, logos, favicon, fondos de pantalla (Login y Dashboard), paleta de colores (modo claro/oscuro/sistema) y tipografía auto-hospedada sin modificar el código fuente.
- **Arquitectura lista para despliegue On-Premise (Servidor Local por Cliente):** Compatible con **Supabase Self-Hosted (Docker)** + imagen compilada de Next.js (`standalone`).

## Desarrollo Local

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Configurar variables de entorno en `.env.local` (este archivo **nunca** se sube a Git):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
3. Iniciar el servidor de desarrollo:
   ```bash
   npm run dev
   ```
4. Abrir [http://localhost:3000](http://localhost:3000).

## Base de Datos y Migraciones

Todas las migraciones SQL se encuentran en `supabase/migrations/`, incluida la migración de Marca Blanca (`20261126000000_configuracion_marca_blanca.sql`), que crea:

- Tabla `public.configuracion_marca_blanca` con RLS (lectura pública para Login, escritura exclusiva para rol `admin`).
- Bucket público `branding_assets` en Supabase Storage (carga/modificación exclusiva para rol `admin`).

## Respaldo en GitHub Privado

El archivo `.gitignore` excluye automáticamente `node_modules/`, `.next/`, `.env*`, `scratch/` y archivos temporales, manteniendo el repositorio ligero (~2 MB) y libre de credenciales.

```bash
git remote add origin https://github.com/<TU_USUARIO>/<TU_REPO_PRIVADO>.git
git push -u origin main
```
