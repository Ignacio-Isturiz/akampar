# AKAMPAR V1

Marketplace de artículos deportivos usados para Colombia.

## Stack
- Expo + React Native
- Expo Router
- TypeScript
- Arquitectura preparada para conectar PostgreSQL/API posteriormente

La documentación oficial de Expo recomienda `create-expo-app` para proyectos nuevos y Expo Router para navegación basada en archivos.

## Ejecutar

Requisitos:
- Node.js 22.13+ para Expo SDK 57
- npm
- Expo Go en el teléfono, o un emulador iOS/Android

```bash
npx create-expo-app@latest akampar
cd akampar
```

Después reemplaza el contenido de `src/` y `app.json` por los archivos de este paquete.

Instala/ajusta las dependencias con:

```bash
npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants
```

Inicia:

```bash
npx expo start
```

## V1 incluida
- Splash / bienvenida
- Inicio / explorar
- Categorías, incluyendo **Tiro deportivo**
- Búsqueda y filtros básicos
- Detalle de producto
- Chat / negociación
- Publicar artículo
- Perfil
- Favoritos de demostración
- Datos mock para probar el flujo

## Próxima fase
1. API Node.js + TypeScript
2. PostgreSQL
3. Autenticación
4. Subida real de fotografías
5. Chat persistente
6. Ofertas persistentes
7. Moderación y reglas por categoría
8. Pagos/envíos
9. Panel administrativo
