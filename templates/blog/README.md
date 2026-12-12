# Plantilla blog / CMS

Base pelona + kit con la pantalla **Entradas**: crear con editor de código (Markdown), categorías, estados publicada/programada/borrador y tabla paginada. Datos simulados en JS (`ThowiSim` no aplica aquí: estado local de la página); al llevarla a proyecto real se sustituye por la API sin cambiar la interfaz.

```bash
cp -r templates/blog mi-blog
cd mi-blog/app && cp .env.example .env  # ajusta APP_NAME y el PIN de setup
go build -o blog . && ./blog
```
