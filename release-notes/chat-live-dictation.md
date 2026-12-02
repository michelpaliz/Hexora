---
announcement_key: chat-live-dictation
status: draft
verification: source_review_only
release_status: unreleased
category: bug_fix
visibility: authenticated
notify_users: false
---

## English

### Title
Live speech in the chat composer

### Content
Pending fix: microphone dictation waits for the browser to start recognition before accepting speech updates. Recognized words appear in the message field while speaking, preserving existing text for review before sending. A startup timeout offers permission guidance if recognition never starts. Browser and device microphone verification remains pending; no tests were run on the VM.

## Español

### Título
Dictado visible en el campo del chat

### Contenido
Corrección pendiente: el dictado espera a que el navegador inicie el reconocimiento antes de recibir las actualizaciones de voz. Las palabras reconocidas aparecen en el campo del mensaje mientras hablas, conservando el texto previo para revisarlo antes de enviar. Si el reconocimiento no comienza, se muestra una indicación sobre los permisos. La verificación del micrófono en navegadores y dispositivos sigue pendiente; no se ejecutaron pruebas en la VM.
