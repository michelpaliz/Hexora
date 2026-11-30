---
announcement_key: workspace-editor-state-retention
status: draft
verification: focused_widget_tests_passed
release_status: unreleased
category: bug_fix
---

## English

### Title
Keep your editor open when switching workspace tabs

### Content
Planned fix: switching to a workspace section outside the main menu and back preserves open editors and unsaved changes instead of resetting the page. This preserves the current session; it does not save drafts across browser reloads or closed tabs.

Reopening a section from the main menu also resumes its existing navigation state. Replacing the business workspace clears its old cached pages so forms are not reused across businesses.

## Español

### Título
Conserva el editor al cambiar de pestaña

### Contenido
Corrección prevista: al cambiar a una sección del espacio de trabajo que no figura en el menú principal y volver, se conservan los editores abiertos y los cambios sin guardar, sin reiniciar la página. Se conserva la sesión actual; no se guardan borradores al recargar el navegador o cerrar pestañas.

Volver a abrir una sección desde el menú principal también conserva su estado de navegación. Al sustituir el espacio de trabajo del negocio se descartan sus páginas anteriores, evitando reutilizar formularios entre empresas.

## Internal validation

- 48 focused tests passed across workspace navigation, submenu transitions, invoice loading, receipt refresh and proposal interactions. Added coverage for resuming navigation arguments and isolating cached forms when replacing the workspace manager.
- Focused static analysis passed. Live browser invoice editing has not been manually verified.
