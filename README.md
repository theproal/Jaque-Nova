# JaqueNova — Club de Ajedrez Multijugador y Análisis Táctico

Aplicación web full-stack de ajedrez desarrollada con React, Vite, Tailwind CSS, Express, WebSockets y Firebase (Google Auth + Firestore).

## Características principales

- **Modos de juego**: Contra la máquina (3 niveles), Multijugador en tiempo real por sala/código y Duelo local.
- **Análisis post-partida**: Recordatorio visual con flechas para detectar errores críticos y jugadas que evitaban el jaque mate.
- **Cuentas con Google y Firestore**: Guardado automático de partidas, historial y estadísticas ELO por usuario.
- **Estilos visuales personalizables**: 6 temas completos de tablero, piezas e interfaz con guardado persistente.
- **Diseño adaptable**: Interfaz optimizada para escritorio y dispositivos móviles.

## Requisitos previos

- Node.js 18 o superior
- npm

## Instalación y ejecución local

```bash
npm install
cp .env.example .env
npm run dev
```

La aplicación estará disponible en `http://localhost:3000`.

## Compilación para producción

```bash
npm run build
npm start
```

## Subir todos los archivos a GitHub

Si al crear tu repositorio en GitHub solo aparece `README.md`, descarga el proyecto completo desde Google AI Studio (opción **Download app** / exportar ZIP), descomprímelo en tu computadora y ejecuta dentro de la carpeta del proyecto:

```bash
git init
git branch -M main
git add .
git commit -m "Subir proyecto completo JaqueNova"
git remote add origin https://github.com/TU_USUARIO/TU_REPOSITORIO.git
git push -u origin main --force
```
