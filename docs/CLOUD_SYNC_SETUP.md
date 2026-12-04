# Sincronización personal de Fine

Fine conserva los datos en el teléfono y sincroniza **una sola copia vigente** en Supabase. Esta copia se actualiza al cambiar datos, al iniciar sesión y al volver a abrir la app. No hay copias históricas ni un respaldo diario independiente: un borrado que se sincronice también se reflejará en la nube.

## Configuración inicial

1. Crea un proyecto en [Supabase](https://supabase.com/dashboard). Conserva la contraseña de la base de datos fuera del repositorio.
2. Ejecuta [la migración SQL](../supabase/migrations/20261126000000_finance_state.sql) en el SQL Editor. La tabla usa RLS y cada usuario solo puede leer o escribir su propia fila.
3. Agrega las variables de `.env.example` a tu `.env.local` existente y pon la **Project URL** y la **publishable key** del proyecto. Nunca pongas la `service_role` o secret key en la app.
4. En Authentication > Providers habilita Google y configura sus credenciales OAuth. En Authentication > URL Configuration agrega `fine://cloud-auth` a Redirect URLs. En Google Cloud registra la URL de callback que muestra Supabase para Google.
5. Genera una nueva build de desarrollo/TestFlight: las librerías nativas requieren recompilar. La app abre en la pantalla de entrada de Fine; inicia sesión con Google. El icono de configuración de la pantalla principal permite consultar la última sincronización, sincronizar y cerrar sesión.

La primera sesión sube los datos locales si no hay copia en la nube. Un dispositivo nuevo descarga esa copia al iniciar sesión con la misma cuenta de Google.

Si dos dispositivos modifican el mismo dato antes de sincronizar, Fine conserva los cambios locales y muestra un conflicto. Se puede escoger la versión del dispositivo o la de la nube desde **Sincronización**. Las modificaciones independientes se combinan automáticamente cuando las referencias entre cuentas, tarjetas y movimientos siguen siendo válidas.

La app requiere una sesión de Google. Una sesión ya guardada permite usar los datos locales sin conexión y sincronizarlos al recuperar Internet; sin una sesión o sin configurar Supabase, no se puede entrar. El estado de sincronización se muestra en Configuración. Al usar Supabase Free, revisa la política vigente de pausas de proyecto antes de depender de la copia remota.
