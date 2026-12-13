# Prueba de velocidad (`speedtest`)

Ventana tipo Speedtest en un solo archivo autocontenido
(`assets/speedtest.js`, incluye CSS e iconos SVG): detecta ping,
animación de velocímetro en bajada y subida, resultados finales
con IP e ISP.

```js
ThowiSpeed.open(); // simulado
ThowiSpeed.open({
  pingUrl: '/speed/ping',          // GET ligero, se mide el tiempo
  downloadUrl: '/speed/download',  // GET de un archivo grande
  uploadUrl: '/speed/upload',      // POST, se mide el envío
  ipInfo: { ip: '189.203.10.4', isp: 'Mi proveedor' }
});
```

Sin endpoints la medición es simulada y la ventana lo dice.
