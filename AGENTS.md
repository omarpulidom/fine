# Instrucciones para Fine

## Formato con Biome

- Después de crear o modificar archivos que Biome admite, ejecuta `bun run format`. El script usa la configuración de `biome.json` para determinar qué formatear.
- Antes de entregar el trabajo, verifica el formato con `bun run format:check`.
- Antes de cada commit, formatea los archivos preparados con `bun run format --staged --no-errors-on-unmatched`. Vuelve a preparar las correcciones de formato, revisa el diff del commit y verifica con `bun run format:check --staged --no-errors-on-unmatched`.

## TypeScript

- Ejecuta `bun ts` después de aplicar el formato, antes de entregar cambios y antes de cada commit. Si falla, corrige los errores que introdujiste y vuelve a ejecutarlo. Reporta cualquier error preexistente que siga pendiente.
