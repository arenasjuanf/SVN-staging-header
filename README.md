# 🌐 SVN Staging Tool (Cross-Browser Extension)

**Autor:** `@jfarenas`

Extensión web compatible con **Google Chrome, Microsoft Edge, Brave, Mozilla Firefox y Apple Safari** diseñada para inyectar y alternar automáticamente encabezados HTTP (Headers) para entornos **SVN Staging QA** y **SVN Staging PDN**, con soporte para perfiles personalizados, interruptor global de encendido/apagado, detección automática de sitio e importación/exportación de perfiles.

---

## 🚀 Perfiles y URLs Preconfigurados por Defecto

La extensión aplica de forma automática la regla correspondiente según el sitio web en el que te encuentres:

| Perfil | URL / Dominio Objetivo | Nombre del Encabezado (Header) | Valor del Encabezado (Value) | Etiqueta | Color |
| :--- | :--- | :--- | :--- | :---: | :---: |
| **svn Staging QA** | `https://canalnegocios-qa.apps.ambientesbc.com/` | `aws-cf-cd-svn-qa-ef51z7d4` | `ACA8CD38-84A3-4093-B85F-BD5383629989` | `QA` | 🔵 Azul Cielo |
| **svn Staging PDN** | `https://svnegocios.apps.bancolombia.com/` | `aws-cf-cd-svn-pdn-nxa68kau` | `BU3GGKTK-1X9U-M4ZW-MMXZ-QC81CZ8QH97P` | `PDN` | 🟢 Verde Esmeralda |

---

## ✨ Características Principales

- ⚡ **Interruptor Maestro (Master Switch):** Enciende o apaga la inyección de encabezados con un solo clic.
- 🎯 **Detección y Mapeo Automático por Dominio:** Aplica `svn Staging QA` al navegar a `canalnegocios-qa.apps.ambientesbc.com` y `svn Staging PDN` en `svnegocios.apps.bancolombia.com`.
- 🏷️ **Badge Visual Dinámico en la Barra de Herramientas:** Muestra el estado en tiempo real sobre el icono del navegador (`QA`, `PDN`, `ON`, `OFF`) cambiando automáticamente según la pestaña activa.
- 📌 **Indicador Flotante Carbon en Página:** Muestra en pantalla el entorno activo y los encabezados inyectados con opción de minimizado y copia rápida.
- 🛠️ **Gestor Completo de Perfiles:**
  - Crear nuevos perfiles.
  - Editar perfiles existentes y sus dominios asociados.
  - Duplicar perfiles.
  - Eliminar perfiles.
  - Soporte para múltiples encabezados por perfil.
  - Filtro por patrones de URL (`*://*.dominio.com/*`) o dominios específicos.
- 💾 **Importar y Exportar Perfiles:**
  - Exportar configuración completa a archivo `.json` o copiar directo al portapapeles.
  - Importar desde archivo o texto JSON con modos **Combinar (Merge)** o **Reemplazar (Replace)**.
  - Botón de restauración rápida a los perfiles oficiales por defecto.
- 🔒 **Tecnología Moderna Manifest V3:**
  - Utiliza `declarativeNetRequest` (estándar seguro y de alto rendimiento que no bloquea la navegación).
  - Compatible de forma nativa con los navegadores modernos.

---

## 📁 Estructura del Proyecto

```text
stagingSVN/
├── manifest.json              # Manifiesto V3 unificado (Cross-browser)
├── background.js              # Service worker para sincronización de reglas y estado
├── profiles-default.json      # Respaldo JSON de los perfiles por defecto
├── README.md                  # Documentación y guía de instalación
├── icons/                     # Iconos en alta visibilidad y resoluciones estándar
│   ├── icon16.png
│   ├── icon32.png
│   ├── icon48.png
│   ├── icon128.png
│   └── icon.svg
├── popup/                     # Interfaz emergente de la extensión
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── options/                   # Panel de opciones en pestaña completa
│   ├── options.html
│   ├── options.css
│   └── options.js
├── utils/                     # Lógica modular compartida
│   ├── default-profiles.js
│   ├── storage.js
│   └── rules-manager.js
└── scripts/
    ├── generate-icons.ps1     # Generador PowerShell de iconos PNG de alta fidelidad
    └── generate-icons.js      # Generador SVG / Node de iconos
```

---

## 📦 Guía de Instalación en Navegadores

### 1. Google Chrome / Brave Browser / Opera
1. Abre tu navegador y dirígete a:
   - Chrome: `chrome://extensions`
   - Brave: `brave://extensions`
   - Opera: `opera://extensions`
2. Activa la casilla **"Modo de desarrollador"** (Developer mode) en la esquina superior derecha.
3. Haz clic en el botón **"Cargar descomprimida"** (Load unpacked).
4. Selecciona la carpeta del proyecto (`D:\proyectos\stagingSVN`).
5. ¡Listo! Fija el icono de la extensión en la barra de herramientas para un acceso rápido.

---

### 2. Microsoft Edge
1. Abre Edge y navega a `edge://extensions`.
2. En el menú lateral izquierdo, activa **"Modo de desarrollador"**.
3. Haz clic en el botón **"Cargar archivo descomprimido"**.
4. Selecciona la carpeta del proyecto (`D:\proyectos\stagingSVN`).

---

### 3. Mozilla Firefox
1. Abre Firefox y escribe en la barra de direcciones: `about:debugging#/runtime/this-firefox`.
2. Haz clic en el botón **"Cargar complemento temporal..."** (Load Temporary Add-on...).
3. Navega a la carpeta del proyecto y selecciona el archivo `manifest.json`.
4. La extensión se cargará con soporte completo para Manifest V3 y `declarativeNetRequest`.

---

### 4. Apple Safari (macOS / iOS)
Safari utiliza el formato de extensiones Web de Safari basado en Xcode:
1. Abre la Terminal en tu Mac y ejecuta:
   ```bash
   xcrun safari-web-extension-converter /ruta/a/stagingSVN
   ```
2. Esto creará un proyecto Xcode listo para compilar.
3. Abre el proyecto en Xcode y presiona **Run** (`Cmd + R`).
4. En Safari:
   - Ve a **Ajustes / Preferencias** > **Avanzado** y marca **"Mostrar funciones para desarrolladores web"**.
   - En el menú **Desarrollo**, marca **"Permitir extensiones no firmadas"**.
   - Ve a **Ajustes** > **Extensiones** y activa **SVN Staging Tool**.

---

## 💡 Modo de Uso

1. **Inyección Automática:** Simplemente navega a `https://canalnegocios-qa.apps.ambientesbc.com/` o `https://svnegocios.apps.bancolombia.com/` y la extensión inyectará el encabezado correcto automáticamente.
2. **Encender/Apagar:** Usa el interruptor en la esquina superior derecha para habilitar o deshabilitar la inyección de encabezados sin perder tu selección.
3. **Copiar un valor:** Haz clic en el icono de copiar al lado de cualquier valor de encabezado para tenerlo en tu portapapeles.
4. **Exportar a otros equipos:** Ve a **Copias > Exportar > Descargar JSON** y comparte el archivo generado con tus compañeros de equipo para que tengan los mismos encabezados configurados al instante.
