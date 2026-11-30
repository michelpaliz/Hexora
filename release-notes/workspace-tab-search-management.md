---
announcement_key: workspace-tab-search-management
status: draft
verification: focused_unit_and_widget_tests_passed
release_status: unreleased
category: improvement
---

## English

### Title
Find and manage workspace tabs faster

### Content
Planned improvement: the open-tabs panel groups your most recently used tabs separately from the remaining open tabs and shows a compact history of recently closed destinations. Search covers every group, while keyboard navigation makes it quicker to switch, close or restore a tab.

Recently closed history stays isolated to the current user and business. Hexora checks current access before reopening a destination and never duplicates a tab that is already open.

The active tab is brought fully into view when activated or when the available tab bar width changes. Scrolling uses a short smooth transition, respects reduced motion, and lets you browse other tabs manually without snapping back.

## Español

### Título
Encuentra y gestiona las pestañas más rápido

### Contenido
Mejora prevista: el panel de pestañas abiertas separa las usadas recientemente del resto y muestra un historial compacto de destinos cerrados. La búsqueda funciona en todos los grupos y la navegación con teclado permite cambiar, cerrar o restaurar una pestaña con mayor rapidez.

El historial de pestañas cerradas permanece aislado por usuario y negocio. Hexora comprueba los permisos actuales antes de reabrir un destino y evita duplicar una pestaña que ya esté abierta.

La pestaña activa queda completamente visible al activarla o al cambiar el ancho disponible de la barra. El desplazamiento utiliza una transición suave y breve, respeta la preferencia de reducir movimiento y permite explorar otras pestañas manualmente sin volver automáticamente a la activa.

## Internal validation

- The complete focused workspace tab manager suite passed (31 tests), including recent-use ordering, persistence, search, keyboard navigation, close confirmation integration, permission revalidation and recently closed restoration.
- Focused production static analysis passed. One pre-existing protected-member warning remains in the test file's hot-reload coverage.
