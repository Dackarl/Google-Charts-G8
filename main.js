// Cargar Google Charts
        google.charts.load('current', {
            'packages': ['corechart', 'scatter', 'bar']
        });

        let gameData = [];

        // Manejar la carga del archivo CSV
    const csvUrl = 'android_games_sales.csv';

    window.addEventListener('DOMContentLoaded', () => {
        google.charts.setOnLoadCallback(() => {
            loadCSVFromURL(csvUrl);
        });
    });

// Función para cargar el CSV desde URL
    function loadCSVFromURL(url) {
        fetch(url)
            .then(response => {
                if (!response.ok) {
                    throw new Error('No se pudo cargar el archivo');
                }
                return response.text();
            })
            .then(csv => {
                parseCSV(csv);
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Error al cargar el archivo: ' + error.message);
            });
    }

    window.addEventListener('DOMContentLoaded', () => {
        loadCSVFromURL(csvUrl);
    });

    function parseCSV(csv) {
        const lines = csv.split('\n');
        const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
            gameData = [];

            for (let i = 1; i < lines.length; i++) {
                if (lines[i].trim()) {
                    const values = lines[i].split(',').map(v => v.trim().replace(/"/g, ''));
                    const game = {};
                    headers.forEach((header, index) => {
                        game[header] = values[index] || '';
                    });
                    gameData.push(game);
                }
            }

            if (gameData.length > 0) {
                document.getElementById('statsSection').style.display = 'grid';
                document.getElementById('chartsSection').style.display = 'block';
                
                createStatsSummary();
                drawAllCharts();
            }
        }

        // --- Helpers de formato y normalización ---
        function formatCompact(n, digits = 1) {
        // Devuelve 1.2K, 3.4M, 2.1B (sin mentir con K fijo)
        if (n == null || isNaN(n)) return '—';
        const abs = Math.abs(n);
        if (abs >= 1e9) return (n / 1e9).toFixed(digits) + 'B';
        if (abs >= 1e6) return (n / 1e6).toFixed(digits) + 'M';
        if (abs >= 1e3) return (n / 1e3).toFixed(digits) + 'K';
        return Math.round(n).toString();
        }

        function formatInt(n) {
        // Miles con separador local (1.234.567)
        if (n == null || isNaN(n)) return '—';
        return new Intl.NumberFormat('es-ES').format(Math.round(n));
        }

        function normalizeRating(x) {
        // Lleva ratings “gigantes” a escala 0–10
        let v = parseFloat(String(x).replace(',', '.'));
        if (!isFinite(v)) return 0;
        if (v <= 10) return v;
        while (v > 10) v = v / 10;
        return v;
        }

        // --- Gráficos ---
        function createStatsSummary() {
        const totalGames = gameData.length;

        // Ventas: se mantienen como vienen en el CSV (no inventamos K), solo las formateamos
        const avgGlobalSalesRaw = gameData.reduce((sum, g) => sum + (parseFloat(g.Global_sales) || 0), 0) / totalGames;
        const maxSalesRaw = Math.max(...gameData.map(g => parseFloat(g.Global_sales) || 0));

        // Rating: lo normalizamos a 0–10 antes de promediar
        const avgUserRating = gameData.reduce((sum, g) => sum + normalizeRating(g.User_rating), 0) / totalGames;

        const statsHTML = `
            <div class="stat-card">
            <div class="stat-value">${formatInt(totalGames)}</div>
            <div class="stat-label">Total de Juegos</div>
            </div>
            <div class="stat-card">
            <div class="stat-value">${formatCompact(avgGlobalSalesRaw, 1)}</div>
            <div class="stat-label">Promedio Ventas Globales</div>
            </div>
            <div class="stat-card">
            <div class="stat-value">${avgUserRating.toFixed(1)}</div>
            <div class="stat-label">Rating Promedio (0–10)</div>
            </div>
            <div class="stat-card">
            <div class="stat-value">${formatCompact(maxSalesRaw, 1)}</div>
            <div class="stat-label">Máximas Ventas</div>
            </div>
        `;
        document.getElementById('statsSection').innerHTML = statsHTML;
        }

        // Orquestador: dibuja todas las gráficas si existen
        function drawAllCharts() {
        const fns = [
            'drawRegionSalesChart',
            'drawGlobalDistributionChart',
            'drawRatingTrendChart',
            'drawScatterChart',
            'drawTopGamesChart',
            'drawHeatmapChart'
        ];

        fns.forEach(name => {
            const fn = window[name];
            if (typeof fn === 'function') {
            try { fn(); } 
            catch (e) {
                console.error(`Error en ${name}:`, e);
                // opcional: muestra mensaje en el contenedor si quieres
            }
            } else {
            console.warn(`Función no definida: ${name}`);
            }
        });
        }


        // 1. Gráfico de barras - Ventas por Región
        function drawRegionSalesChart() {
        try {
            // 1) Tomar solo números válidos y calcular promedios seguros
            const onlyNums = arr => arr.map(v => parseFloat(v)).filter(Number.isFinite);
            const avg      = arr => (arr.length ? arr.reduce((s, v) => s + v, 0) / arr.length : 0);

            const us = avg(onlyNums(gameData.map(g => g.US_Sales)));
            const eu = avg(onlyNums(gameData.map(g => g.EU_sales)));
            const jp = avg(onlyNums(gameData.map(g => g.JP_sales)));
            const gl = avg(onlyNums(gameData.map(g => g.Global_sales)));

            // Si todo dio 0 y no hay datos válidos, mostramos mensaje en vez de dejar en blanco
            if (![us, eu, jp, gl].some(v => v > 0)) {
            document.getElementById('regionSalesChart').innerHTML =
                '<div class="loading">No hay datos numéricos válidos para esta gráfica.</div>';
            return;
            }

            // 2) Construir DataTable (evita NaN)
            const data = new google.visualization.DataTable();
            data.addColumn('string', 'Región');
            data.addColumn('number', 'Ventas Promedio');
            data.addRows([
            ['Estados Unidos', us],
            ['Europa',         eu],
            ['Japón',          jp],
            ['Global',         gl],
            ]);

            // 3) Opciones + ZOOM (arrastrar para hacer zoom / clic derecho para resetear)
            const options = {
            title: 'Ventas Promedio por Región',
            titleTextStyle: { fontSize: 16, bold: true },
            colors: ['#667eea', '#764ba2', '#f093fb', '#f5576c'],
            backgroundColor: 'transparent',
            legend: { position: 'bottom' },
            hAxis: { textStyle: { fontSize: 12 } },
            vAxis: { textStyle: { fontSize: 12 }, format: 'short' },
            chartArea: { width: '70%', height: '70%' },
            explorer: {
                actions: ['dragToZoom', 'rightClickToReset'],
                axis: 'horizontal',
                keepInBounds: true,
                maxZoomIn: 8
            }
            };

            const chart = new google.visualization.ColumnChart(
            document.getElementById('regionSalesChart')
            );
            chart.draw(data, options);
        } catch (err) {
            console.error('Error dibujando Ventas por región:', err);
            document.getElementById('regionSalesChart').innerHTML =
            '<div class="loading">Error al dibujar la gráfica.</div>';
        }
        }


        // 2. Gráfico circular - Distribución de Ventas
        function drawGlobalDistributionChart() {
            const totalUS = gameData.reduce((sum, g) => sum + (parseFloat(g.US_Sales) || 0), 0);
            const totalEU = gameData.reduce((sum, g) => sum + (parseFloat(g.EU_sales) || 0), 0);
            const totalJP = gameData.reduce((sum, g) => sum + (parseFloat(g.JP_sales) || 0), 0);

            const pieData = [
                ['Región', 'Ventas Totales'],
                ['Estados Unidos', totalUS],
                ['Europa', totalEU],
                ['Japón', totalJP]
            ];

            const data = google.visualization.arrayToDataTable(pieData);
            const options = {
                title: 'Distribución Global de Ventas',
                titleTextStyle: { fontSize: 16, bold: true },
                colors: ['#4299e1', '#48bb78', '#ed8936'],
                backgroundColor: 'transparent',
                pieHole: 0.3,
                legend: { position: 'bottom' }
            };

            const chart = new google.visualization.PieChart(document.getElementById('globalDistributionChart'));
            chart.draw(data, options);
        }

        // 3. LineChart con puntos — Top 5 User vs Critic (0–10), leyenda clara y etiquetas legibles
        function drawRatingTrendChart() {
        const norm = v => {
            let x = parseFloat(String(v).replace(',', '.'));
            if (!isFinite(x)) return NaN;
            while (x > 10) x /= 10;
            return x;
        };

        const rows = gameData.map(g => ({
            name: (g.title || 'Juego'),
            user: norm(g.User_rating),
            critic: norm(g.Critic_Rating)
        })).filter(r => Number.isFinite(r.user) && Number.isFinite(r.critic));

        if (!rows.length) {
            document.getElementById('ratingTrendChart').innerHTML =
            '<div class="loading">No hay datos válidos de ratings.</div>';
            return;
        }

        const top = rows.sort((a,b) => b.user - a.user).slice(0, 5);

        const data = new google.visualization.DataTable();
        data.addColumn('string', 'Juego');
        data.addColumn('number', 'Usuarios'); // nombres cortos → leyenda clara
        data.addColumn('number', 'Críticos');

        top.forEach(r => data.addRow([r.name, r.user, r.critic]));

        const options = {
            title: 'Top 5 — Usuarios vs Críticos (escala 0–10)',
            titleTextStyle: { fontSize: 16, bold: true },
            backgroundColor: 'transparent',
            colors: ['#667eea', '#f093fb'],
            legend: { position: 'bottom', alignment: 'center', textStyle: { fontSize: 12 } },
            pointSize: 6,
            lineWidth: 2,
            curveType: 'function',
            // etiquetas del eje X más legibles
            hAxis: { textStyle: { fontSize: 10 }, slantedText: true, slantedTextAngle: 65 },
            vAxis: { viewWindow: { min: 0, max: 10 }, ticks: [0,2,4,6,8,10] },
            // más espacio para que quepan las etiquetas completas
            chartArea: { left: 60, right: 20, top: 60, bottom: 120, width: '80%', height: '60%' },
            // zoom
            explorer: { actions: ['dragToZoom','rightClickToReset'], axis: 'both', keepInBounds: true, maxZoomIn: 8 },
            tooltip: { isHtml: true }
        };

        const chart = new google.visualization.LineChart(
            document.getElementById('ratingTrendChart')
        );
        chart.draw(data, options);
        }

        // 4. Gráfico de Dispersión — User Rating (0–10) vs Ventas Globales
        function drawScatterChart() {
        const norm = v => {
            let x = parseFloat(String(v).replace(',', '.'));
            if (!isFinite(x)) return NaN;
            while (x > 10) x /= 10;
            return x;
        };

        // preparar datos con normalización
        const rows = gameData.map(g => ({
            name: g.title || 'Sin nombre',
            user: norm(g.User_rating),
            sales: parseFloat(g.Global_sales) || 0
        })).filter(r => Number.isFinite(r.user) && Number.isFinite(r.sales));

        if (!rows.length) {
            document.getElementById('scatterChart').innerHTML =
            '<div class="loading">No hay datos válidos para User Rating vs Ventas.</div>';
            return;
        }

        // opcional: top 50 juegos por ventas
        const top = rows.sort((a,b) => b.sales - a.sales).slice(0, 50);

        const data = new google.visualization.DataTable();
        data.addColumn('number', 'User Rating');
        data.addColumn('number', 'Ventas Globales');
        data.addColumn({ type: 'string', role: 'tooltip' });

        top.forEach(r => {
            data.addRow([r.user, r.sales, `${r.name}\nUser: ${r.user}\nVentas: ${r.sales.toLocaleString()}`]);
        });

        const options = {
            title: 'Relación entre Valoración de Usuarios y Ventas Globales',
            titleTextStyle: { fontSize: 16, bold: true },
            backgroundColor: 'transparent',
            hAxis: {
            title: 'User Rating (0–10)',
            viewWindow: { min: 0, max: 10 },
            ticks: [0,2,4,6,8,10],
            textStyle: { fontSize: 12 }
            },
            vAxis: {
            title: 'Ventas Globales (K)',
            textStyle: { fontSize: 12 },
            format: 'short' // muestra 1K, 500K, etc.
            },
            legend: 'none',
            pointSize: 6,
            colors: ['#4299e1'],
            chartArea: { width: '72%', height: '70%' },
            tooltip: { isHtml: true },
            explorer: { actions: ['dragToZoom','rightClickToReset'], axis: 'both', keepInBounds: true, maxZoomIn: 8 }
        };

        const chart = new google.visualization.ScatterChart(
            document.getElementById('scatterChart')
        );
        chart.draw(data, options);
        }
            
        // 5. Gráfico de Barras - Top 10 Juegos
        function drawTopGamesChart() {
            const topGames = gameData
                .map(g => ({
                    name: g.title || 'Sin nombre',
                    sales: parseFloat(g.Global_sales) || 0
                }))
                .sort((a, b) => b.sales - a.sales)
                .slice(0, 10);

            const barData = [['Juego', 'Ventas Globales']];
            topGames.forEach(game => {
                barData.push([game.name.substring(0, 20), game.sales]);
            });

            const data = google.visualization.arrayToDataTable(barData);
            const options = {
                title: 'Top 10 Juegos por Ventas Globales',
                titleTextStyle: { fontSize: 16, bold: true },
                chartArea: { width: '50%' },
                colors: ['#f5576c'],
                backgroundColor: 'transparent',
                hAxis: { textStyle: { fontSize: 12 } },
                vAxis: { textStyle: { fontSize: 11 } }
            };

            const chart = new google.visualization.BarChart(document.getElementById('topGamesChart'));
            chart.draw(data, options);
        }

        // 6. Distribución por rangos de calificación de usuario (0–10) con cortes paramétricos (v2)
        function drawHeatmapChart() {
        // helper local con nombre distinto para evitar choques
        const normTo10_local = v => {
            let x = parseFloat(String(v).replace(',', '.'));
            if (!isFinite(x)) return NaN;
            while (x > 10) x /= 10;
            return x;
        };

        // Cortes SIN huecos ni solapes:
        const cuts = [0, 2, 4, 6, 8, 10];  // <- cambia aquí si quieres otros rangos
        const labels = cuts.slice(0, -1).map((c, i) => `${c}–${cuts[i + 1]}`);

        const counts   = Array(cuts.length - 1).fill(0);
        const salesSum = Array(cuts.length - 1).fill(0);

        gameData.forEach(g => {
            const r = normTo10_local(g.User_rating);
            const s = parseFloat(g.Global_sales) || 0;
            if (!Number.isFinite(r) || !Number.isFinite(s)) return;

            // [cuts[i], cuts[i+1]) y el último incluye el tope
            const idx = cuts.findIndex((c, i) =>
            i < cuts.length - 1 &&
            r >= cuts[i] &&
            (i === cuts.length - 2 ? r <= cuts[i + 1] : r < cuts[i + 1])
            );
            if (idx === -1) return;

            counts[idx]   += 1;
            salesSum[idx] += s;
        });

        const avgSales = salesSum.map((sum, i) => (counts[i] ? sum / counts[i] : 0));

        // Log para verificar que esta versión se ejecuta y ver tus números
        console.log('[Heatmap v2] labels:', labels);
        console.log('[Heatmap v2] counts:', counts);
        console.log('[Heatmap v2] avgSales:', avgSales);

        const data = new google.visualization.DataTable();
        data.addColumn('string', 'Rango de Rating (User)');
        data.addColumn('number', 'Cantidad de Juegos');
        data.addColumn('number', 'Ventas Promedio');
        labels.forEach((label, i) => data.addRow([label, counts[i], avgSales[i]]));

        const options = {
            title: 'Distribución (Bins paramétricos 0–10)',
            titleTextStyle: { fontSize: 16, bold: true },
            backgroundColor: 'transparent',
            legend: { position: 'bottom' },
            colors: ['#667eea', '#f5576c'],
            chartArea: { left: 70, right: 70, top: 60, bottom: 60, width: '70%', height: '65%' },
            hAxis: { title: 'Rangos de User Rating', textStyle: { fontSize: 12 } },
            vAxes: {
            0: { title: 'Cantidad de juegos', textStyle: { fontSize: 12 } },
            1: { title: 'Ventas promedio (K/M)', textStyle: { fontSize: 12 }, format: 'short' }
            },
            series: {
            0: { targetAxisIndex: 0 },
            1: { targetAxisIndex: 1 }
            },
            bar: { groupWidth: '70%' },
            explorer: { actions: ['dragToZoom', 'rightClickToReset'], axis: 'horizontal', keepInBounds: true, maxZoomIn: 8 }
        };

        new google.visualization.ColumnChart(
            document.getElementById('heatmapChart')
        ).draw(data, options);
        }

// Responsive charts
window.addEventListener('resize', function() {
    if (gameData.length > 0) {
        drawAllCharts();
            }
        });