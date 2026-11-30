# LzPlay! — sitio web modular

Sitio estático inspirado en el tema Blogger **Blog de Pelis HD**, dividido en apartados conectados (inicio, listados, detalle, filtros).

## Cómo verlo

Abre `index.html` en el navegador, o desde esta carpeta:

```bash
npx serve .
```

## Estructura

```
BlogDePeli/
├── index.html              # Inicio (hero, carrusel, top 10, tabs)
├── pages/
│   ├── peliculas.html      # Listado de películas (+ ?genre= ?platform=)
│   ├── series.html
│   ├── anime.html
│   └── detalle.html        # Ficha (?id=...)
├── css/                    # Estilos por apartado
├── js/                     # Lógica por apartado
└── data/content.js         # Datos demo
```

## Conexiones

- Menú y barra móvil → listados e inicio
- Cards / Top 10 / hero → `detalle.html?id=...`
- Géneros y plataformas → listados filtrados
- Desde detalle → listado del mismo tipo y relacionados
