# Actualizaciones OTA de Fine

Fine usa EAS Update con canales `preview` y `production`. La versión de runtime se calcula con `fingerprint`, de modo que una actualización solo llega a builds con código nativo compatible.

## Primera build

Las builds anteriores a esta configuración no reciben estas OTA. Instala una nueva build que ya incluya `updates.url`, el canal y el runtime. Los scripts de `package.json` seleccionan explícitamente el perfil y el entorno correctos:

```sh
bun run build:prev:ios
bun run build:prod:ios
```

Para Android, usa los scripts equivalentes `build:prev:android` y `build:prod:android`.

## Publicar cambios de JavaScript o recursos

Revisa primero el cambio en el canal `preview`:

```sh
bun run ota:preview --message "Describe the update"
```

Cuando estés conforme, publícalo para la build de TestFlight o producción:

```sh
bun run ota:production --message "Describe the update"
```

Expo revisa automáticamente si hay una actualización al abrir la app. Normalmente descarga la actualización y la aplica en el siguiente inicio. Publicar una OTA no cambia por sí mismo una build que todavía no tiene EAS Update configurado.

Los cambios de código nativo, librerías nativas, permisos o configuración nativa requieren una build nueva. `fingerprint` separa sus OTA de las builds anteriores.

Las variables `EXPO_PUBLIC_SUPABASE_URL` y `EXPO_PUBLIC_SUPABASE_KEY` están configuradas en los entornos EAS `development`, `preview` y `production`. Los scripts OTA usan `--environment` para incluir los mismos valores que las builds. Nunca agregues una secret key o `service_role` a una variable `EXPO_PUBLIC_`.
