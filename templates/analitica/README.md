# Plantilla dashboard de analítica

Base pelona + kit con la pantalla **Analítica**: KPIs, línea de visitas/registros de 30 días, donut de fuentes y embudo de conversión con meters. Datos simulados en JS; al llevarla a proyecto real se sustituye por la API sin cambiar la interfaz.

```bash
cp -r templates/analitica mi-analitica
cd mi-analitica/app && cp .env.example .env  # ajusta APP_NAME y el PIN de setup
go build -o analitica . && ./analitica
```
