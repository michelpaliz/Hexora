---
announcement_key: bank-navigation-responsiveness
status: draft
verification: Source review only; runtime performance and browser/mobile checks pending. No VM tests run.
release_status: Not deployed
category: improvement
---

## English

Bank navigation reduces repeated processing when changing reports in React and Flutter. React reuses recent business-scoped analytics data for 30 seconds; Refresh and changes to banking data still invalidate the cache. Flutter loads transaction activity alongside summaries and reuses daily grouping between reports.

## Español

La navegación bancaria reduce el procesamiento repetido al cambiar de informe en React y Flutter. React reutiliza los datos analíticos recientes del negocio durante 30 segundos; Actualizar y los cambios de datos bancarios siguen renovando la caché. Flutter carga la actividad junto con los resúmenes y reutiliza la agrupación diaria entre informes.
