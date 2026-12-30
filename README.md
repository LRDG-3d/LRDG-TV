# LRDG-TV

## Configurar Firebase
1. En https://console.firebase.google.com crea un proyecto.
2. Activa el plan **Blaze** (pago por uso). Cloud Storage lo exige; tiene cuota sin coste según la región. Crea una alerta de presupuesto.
3. **Authentication** > Método de acceso > activa *Correo/contraseña*. En Usuarios, agrega tu cuenta.
4. **Firestore Database** > Crear base de datos (modo producción, base `(default)`).
5. **Storage** > Comenzar.
6. En Firestore crea la colección `admins` con un documento cuyo **ID sea el UID** de tu usuario (cópialo de Authentication). Añade un campo, por ejemplo `role: "admin"`.
7. Configuración del proyecto > Tus apps > Web (`</>`). Copia la configuración en `src/firebase-config.js`.

## Desarrollo local (Node 20 o superior)
    npm install
    npm run dev

## Publicar en GitHub Pages
1. Sube todo el contenido de esta carpeta a la raíz de LRDG-3d/LRDG-TV (rama `main`), incluida `.github/workflows/deploy.yml`.
2. Settings > Pages > Source: **GitHub Actions**.
3. Pestaña Actions: espera a que termine en verde.
Web: https://lrdg-3d.github.io/LRDG-TV/  (panel: /admin.html)

## Reglas
Pega `firestore.rules` y `storage.rules` en la consola de Firebase.
