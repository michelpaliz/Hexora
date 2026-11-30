String billingProfileErrorMessage(Object error, {required bool spanish}) {
  final value = error.toString().toLowerCase();
  if (value.contains('forbidden') || value.contains('403')) {
    return spanish
        ? 'No tienes permiso para cambiar la configuración de documentos de esta empresa.'
        : 'You do not have permission to change this business document configuration.';
  }
  if (value.contains('socket') ||
      value.contains('network') ||
      value.contains('connection') ||
      value.contains('timeout')) {
    return spanish
        ? 'No se pudo conectar con Hexora. Comprueba tu conexión e inténtalo de nuevo.'
        : 'Hexora could not be reached. Check your connection and try again.';
  }
  if (value.contains('invalid') ||
      value.contains('validation') ||
      value.contains('400')) {
    return spanish
        ? 'Revisa los datos del perfil, el formato del color y el diseño seleccionado.'
        : 'Check the profile details, color format, and selected design.';
  }
  return spanish
      ? 'No se pudo guardar la configuración de documentos. Tus cambios siguen en el formulario para que puedas intentarlo de nuevo.'
      : 'The document configuration could not be saved. Your changes remain in the form so you can try again.';
}
