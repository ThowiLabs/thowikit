# design

Sistema de diseño estándar de ThowiLabs (Apple dark): fondo negro, azul
`#2997ff`/`#0071e3`, Roboto, texto `#f5f5f7`/`#a1a1a6`, paneles
`#131316`/`#1d1d20`, bordes `#2e2e33`, radios grandes, kicker en
mayúsculas con tracking, chips en píldora. Nada de neón.

Sirve `design.CSS()` y enlázalo **después** del CSS base de tu panel:
remapea sus tokens al estándar y aporta los componentes `tk-*`
(tarjetas, donuts, terminal, tablas, chips, plantillas).

Así ningún proyecto nuevo necesita un diseño nuevo: nace viéndose igual.
