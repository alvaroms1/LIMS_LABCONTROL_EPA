# Reglas del Proyecto (LIMS App)

- **Confirmación en Formularios**: Siempre que se cree o modifique un formulario en la aplicación, se DEBE incluir un mensaje de confirmación (`window.confirm`) para cualquier botón de "Aceptar" / "Guardar" y también para el botón de "Cancelar" / "Salir". 
    - Ejemplo para cancelar: `if (!window.confirm('¿Estás seguro de que deseas salir? Se perderán los datos no guardados.')) return;`
    - Ejemplo para guardar: `if (!window.confirm('¿Desea confirmar el guardado de esta información?')) return;`
