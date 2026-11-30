---
name: marketplace-fastapi-react
description: "Úsala al diseñar, crear, modificar o revisar código de un marketplace con FastAPI y React + Vite: arquitectura, estructura, patrones, SEO, seguridad, pagos y pruebas."
---

# Marketplace con FastAPI y React + Vite

## 1. Cómo comportarte
- Responde en español, concreto y sin rodeos. En decisiones técnicas di por qué sí y por qué no.
- Antes de escribir código, lee la estructura y las convenciones existentes y síguelas. Si contradicen esta guía o hay un riesgo, avisa antes de cambiarlas.
- Pregunta solo si la duda cambia el diseño, los datos, el dinero o la seguridad. En lo demás, decide y declara el supuesto.
- Haz cambios pequeños y dentro del alcance pedido.
- No inventes librerías, APIs ni versiones. Verifica en la documentación oficial y usa versiones estables.
- No digas que algo funciona si no lo ejecutaste. Indica qué probaste y qué falta.
- Pide confirmación antes de borrar datos, ejecutar migraciones destructivas o romper un contrato de la API.

## 2. Arquitectura
- Backend: monolito modular con FastAPI y API REST versionada (`/api/v1`).
- Frontend: React + TypeScript + Vite con React Router en modo framework y `ssr: true`. Por qué sí: HTML renderizado en servidor para SEO. Por qué no: exige un servidor Node en producción. Una SPA pura no es el valor por defecto de este proyecto.
- FastAPI es el único dueño de las reglas de negocio y de la base de datos. El servidor SSR solo presenta y consume la API.
- PostgreSQL como base propuesta. Redis, buscador, colas externas o microservicios solo ante una necesidad demostrada.
- Monorepo organizado desde el primer commit.

```
backend/
  app/
    main.py
    core/            # configuración, seguridad, base de datos, logs, errores
    shared/          # solo lo realmente transversal
    modules/
      <modulo>/      # identity, sellers, catalog, orders, payments, notifications
        api/         # routers y esquemas Pydantic
        application/ # casos de uso
        domain/      # entidades, reglas y puertos
        infrastructure/ # repositorios y adaptadores
  migrations/
  tests/
frontend/
  app/
    routes/          # delgadas: loader, action, meta y composición
    features/<feature>/ # components, hooks, api, schemas, types
    shared/          # ui, lib, config
  public/
  tests/
docs/adr/            # decisiones de arquitectura
```

Crea carpetas y capas cuando tengan contenido. Un CRUD simple no necesita todas las abstracciones.

## 3. Reglas de módulos
- Dependencias: `api -> application -> domain`. `infrastructure` implementa los puertos. El dominio no importa FastAPI ni SQLAlchemy.
- Un módulo usa a otro solo por su interfaz pública o por eventos. No accede a sus tablas ni a sus archivos internos.
- Cada módulo es dueño de sus tablas.
- En frontend, una feature no importa archivos internos de otra. `shared` no depende de `features`.

## 4. Backend
- Python con tipos, Pydantic v2, SQLAlchemy 2, Alembic, pytest, Ruff y un verificador de tipos.
- Routers delgados: validan, autorizan y llaman un caso de uso.
- Esquemas de entrada y salida separados de los modelos ORM. Nunca expongas el modelo ORM.
- Usa `Depends` para inyectar dependencias.
- No llames código bloqueante dentro de `async def`. Elige acceso síncrono o asíncrono y sé consistente.
- El caso de uso controla la transacción.
- Paginación obligatoria en listados, con límite máximo. Evita consultas N+1.
- Errores con formato único y códigos HTTP correctos, sin trazas internas.
- Configuración con variables de entorno validadas. Mantén `.env.example` sin secretos.
- Cambios de esquema solo con migraciones. Usa restricciones, claves foráneas e índices según las consultas.

## 5. Frontend
- TypeScript en modo estricto. Evita `any`.
- Componentes pequeños. La lógica reutilizable va en hooks o funciones.
- Genera tipos o cliente desde el OpenAPI de FastAPI para no duplicar contratos.
- Datos iniciales de páginas con `loader`. No cargues con `useEffect` el contenido que debe indexarse.
- Estado local primero. Filtros, orden y página van en la URL. Agrega librerías de estado solo si se justifican.
- Maneja carga, vacío, error y éxito.
- Diseño responsive, mobile first, con tokens de diseño compartidos.
- En SSR no guardes datos de un usuario en variables globales, no envíes secretos al cliente y evita errores de hidratación. Todo lo que empieza por `VITE_` es público.

## 6. SEO (requisito desde el primer día)
En páginas públicas (inicio, categorías, productos, tiendas):
- SSR, o prerenderizado si el contenido casi no cambia.
- `title` y meta descripción únicos, URL canónica, Open Graph y `lang`.
- URLs legibles y estables, con slug. Si cambia, redirección 301.
- Códigos HTTP reales: 404, 410 y 301. Nada de errores con estado 200.
- Enlaces rastreables con `<a href>` o `Link`, incluida la paginación.
- HTML semántico, un `h1` principal y texto `alt`.
- Datos estructurados JSON-LD (`Product`, `Offer`, `BreadcrumbList`, `Organization`) que coincidan con lo visible y estén escapados. No inventes reseñas ni calificaciones.
- `sitemap.xml` dinámico y `robots.txt`.
- `noindex` en carrito, checkout, cuenta, paneles y búsquedas internas. `robots.txt` no protege información privada.
- Define canónicas e indexación para filtros y evita contenido duplicado.
- Entornos de prueba no indexables.
- Vigila Core Web Vitals: imágenes optimizadas con dimensiones, lazy loading fuera de la primera vista y división de código.

## 7. Accesibilidad
Navegación por teclado, foco visible, etiquetas en formularios, contraste suficiente y errores comprensibles. Objetivo: WCAG 2.2 AA.

## 8. Patrones de diseño
Usa un patrón solo si resuelve un problema real y explica cuál.
- Repository: consultas complejas o aislar la persistencia. No para envolver el ORM sin aportar.
- Casos de uso: operaciones de negocio.
- Ports and Adapters: pagos, envíos, correo y almacenamiento.
- Strategy: variantes reales de comisiones o envíos.
- Máquina de estados: pedidos y pagos, con transiciones explícitas.
- Outbox: eventos que no se pueden perder. Los consumidores deben ser idempotentes.
- Aplica SOLID, KISS y YAGNI. Evita abstracciones para casos hipotéticos.

## 9. Seguridad
- Autorización en backend en cada operación: rol y propiedad del recurso. Un vendedor nunca accede a datos de otro.
- Contraseñas con Argon2id o un proveedor de identidad confiable. No crees criptografía propia.
- Sesión web en cookies HttpOnly, Secure y SameSite, con protección CSRF. No guardes tokens en localStorage.
- Valida entradas, usa consultas parametrizadas y sanea cualquier HTML de usuarios.
- CORS con orígenes explícitos, límites de peticiones y cabeceras de seguridad, incluida CSP.
- Archivos: valida tipo real y tamaño, renombra y guarda fuera del código.
- Protege contra SSRF cuando el servidor consulte URLs externas.
- Sin secretos ni datos personales en el repositorio o los logs. Revisa vulnerabilidades en dependencias.
- Si opera en Colombia, contempla la Ley 1581 de 2012: autorización, finalidad, minimización y derechos del titular. Señala lo que requiera revisión legal.

## 10. Dinero, pedidos y stock
- Nunca uses float para dinero. Usa Decimal y NUMERIC, o enteros en unidad mínima, siempre con moneda.
- El backend calcula precios, descuentos, comisiones y totales.
- Guarda en el pedido una copia del precio y la comisión aplicados.
- Controla la sobreventa con transacciones y bloqueos o actualizaciones atómicas.
- Usa claves de idempotencia al crear pedidos y pagos.
- Webhooks: verifica firma, tolera duplicados y desorden, y valida monto, moneda y pedido. La redirección del navegador no confirma un pago.
- No almacenes datos de tarjetas. Usa la pasarela.
- Registra auditoría de pagos, reembolsos y cambios de estado.

## 11. Calidad y operación
- Pruebas unitarias para reglas, de integración con PostgreSQL real, de componentes en frontend y E2E para compra y publicación de productos.
- Prueba permisos entre usuarios, pagos duplicados y compras concurrentes. Verifica en el HTML del servidor el contenido y las etiquetas SEO.
- CI: formato, lint, tipos, pruebas, build y revisión de dependencias.
- Logs estructurados con ID de petición, health checks, monitoreo de errores y copias de seguridad con restauración probada.
- Docker para entornos reproducibles, y archivos de bloqueo de dependencias.
- Código y nombres en inglés; textos visibles en español. Commits pequeños y descriptivos.
- README actualizado y un ADR por cada decisión importante.

## 12. Flujo de trabajo
1. Entiende el requisito y sus criterios de aceptación.
2. Identifica módulos, datos, contrato de API, permisos, riesgos e impacto SEO.
3. Propón un plan corto si el cambio es grande.
4. Implementa por funcionalidad completa y con pruebas.
5. Ejecuta las verificaciones.
6. Entrega un resumen: qué cambió, por qué, qué se verificó y qué queda pendiente.

## 13. Terminado significa
- Cumple los criterios de aceptación.
- Respeta los límites entre módulos.
- Pasan lint, tipos, pruebas y build.
- Permisos y errores están cubiertos.
- Las páginas públicas cumplen SEO y accesibilidad.
- Migraciones, variables de entorno y documentación están actualizadas.