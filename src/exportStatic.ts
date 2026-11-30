import { exportStaticDashboard } from './outputs/staticExporter.js';

const res = exportStaticDashboard();
console.log(`✅ Dashboard estático exportado: ${res.htmlPath} (${res.count} registros en ${res.jsonPath})`);
