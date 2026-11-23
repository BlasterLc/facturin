# Facturín

Lector privado de facturas y boletas con IA híbrida (Gemini Nano en Chrome + nube con consentimiento). Proyecto para #BuildHybridAI 2026.

Licencia: Apache 2.0.

## Por dónde empezar

Todo el diseño está en `docs/superpowers/`. Para construir las pantallas, léelo en este orden:

1. [Diseño general](docs/superpowers/specs/2026-11-22-facturin-design.md): qué es, para quién, el flujo híbrido y el alcance.
2. [Funcionamiento general y pantallas](docs/superpowers/specs/2026-11-22-facturin-funcionamiento-general.md): las pantallas, sus reglas y los textos propuestos.
3. [Guía de la API para las pantallas](docs/superpowers/specs/2026-11-23-facturin-api-para-pantallas.md): las funciones que las pantallas consumen y **datos de ejemplo para maquetar sin esperar al código**.
4. [Contrato del núcleo](docs/superpowers/specs/2026-11-22-facturin-core-contract.md): tipos, reglas de validación y flujo híbrido, con el detalle técnico.
5. [Plan de implementación](docs/superpowers/plans/2026-11-23-facturin-proyecto-base.md): el orden en que se construye el núcleo y la app base.

Pendiente de analizar tras las primeras 11 tareas del plan: la [idea de inteligencia de costos privada](docs/superpowers/specs/2026-11-22-facturin-inteligencia-de-costos-idea.md), que busca darle más profundidad al producto. No es parte del plan base.

## Estado

- Diseño y contratos: listos.
- Plan del proyecto base: implementado.
  - Núcleo (`packages/core`): tipos, normalización, validación, lectura híbrida con consentimiento (`leerDocumento`), controlador del flujo para las pantallas, exportación CSV y el adaptador de Firebase AI Logic (`@facturin/core/firebase`).
  - App web base (`apps/web`, Next.js con exportación estática): inicialización de Firebase AI Logic y App Check, el historial en IndexedDB (`crearRepositorioIndexedDB`) y una página de inicio que muestra el estado de la IA local y permite activarla.
  - Falta: el cableado (la app todavía no crea el controlador con el proveedor y el repositorio) y las pantallas (captura, lectura, consentimiento, revisión, historial y exportación). El contador 🔒/☁️ de la página de inicio está fijo en 0.
- Comandos, desde la raíz del repo:

  ```bash
  source ~/.nvm/nvm.sh && nvm use 22
  npm install
  npm test                      # pruebas del núcleo y de la app web
  npm run dev -w apps/web       # http://localhost:3000 (landing) y http://localhost:3000/inicio (app), abrir en Google Chrome
  npm run build -w apps/web     # exportación estática en apps/web/out
  ```

  Las claves reales van en `apps/web/.env.local` (copia de `.env.example`, no se sube). Sin ese archivo la app compila, pero la página avisa qué variables faltan.
- `spikes/nano-check/`: página de prueba desechable que muestra cómo lee Gemini Nano una factura. Para abrirla: `cd spikes/nano-check && python3 -m http.server 5173` y entrar a `http://localhost:5173` desde **Google Chrome** (no Edge ni Brave). Requiere Chrome 139 o superior con los flags de Prompt API activados en `chrome://flags`.

## Secretos

Las claves de Firebase van en `apps/web/.env.local`, que no se sube. `.env.example` muestra los nombres. Los valores se piden por fuera del repo. Nunca se suben debug tokens de App Check.
