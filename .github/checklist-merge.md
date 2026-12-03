## 📋 Checklist tras mergear a master

### Calidad y seguridad
- [ ] El workflow **Calidad** quedó en verde sobre `master`
- [ ] Sin secretos, keystores ni certificados en el cambio
- [ ] Los endpoints nuevos validan la entrada y comprueban permisos
- [ ] La lógica nueva tiene pruebas, también de los casos de error

### Web
- [ ] El sitio compila y las páginas cambiadas se ven bien a 360px y en escritorio
- [ ] CORS, cabeceras de seguridad y variables de entorno al día

### Google Play y App Store
- [ ] `npm run cap:sync` funciona (iOS se compila fuera de Windows)
- [ ] Permisos nuevos declarados y explicados (`AndroidManifest.xml`, `Info.plist`)
- [ ] Siguen disponibles: borrar cuenta, privacidad y términos, reportar y bloquear
- [ ] Política de privacidad actualizada si cambian los datos personales o los SDKs
