---
announcement_key: unified-responsive-notifications
status: draft
verification: focused_widget_tests_passed
release_status: unreleased
category: improvement
visibility: authenticated
placements:
  - news
is_pinned: false
notify_users: false
---

## English

### Title

Clearer notifications on every screen

### Summary

User and business notifications now use one consistent, responsive experience across mobile, tablet and desktop.

### Content

Notification cards, category counts, time groups, unread indicators and loading, empty or error states now follow the same Hexora design. Phone layouts remain compact and overflow-safe, while wider screens keep useful metadata and contextual actions without stretching cards across the entire workspace. Business notifications continue to show the selected business and remain separate from personal notifications.

## Español

### Título

Notificaciones más claras en cualquier pantalla

### Resumen

Las notificaciones personales y de empresa ofrecen ahora una experiencia coherente y adaptable en móvil, tablet y escritorio.

### Contenido

Las tarjetas, los contadores por categoría, los grupos temporales, los indicadores de lectura y los estados de carga, vacío o error siguen ahora el mismo diseño de Hexora. En móvil la presentación es compacta y evita desbordamientos, mientras que las pantallas amplias mantienen los metadatos y las acciones útiles sin extender las tarjetas por todo el espacio de trabajo. Las notificaciones de empresa siguen mostrando el negocio seleccionado y permanecen separadas de las notificaciones personales.

## Internal validation

- The complete notification widget test suite passed, including existing destinations, actions, refresh, sidebar and workspace behavior.
- Responsive shared cards passed at 320, 360, 375, 390, 430, 768, 1440 and 1600 dp, including large text and light/dark themes where covered by existing tests.
- Not yet verified on a physical device or against production notification data.
