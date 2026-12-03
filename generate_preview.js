const fs = require('fs');
const path = require('path');
const { buildReport } = require('./send_report_now');

async function run() {
  const { html } = await buildReport();
  const previewPath = path.join(__dirname, 'email-preview.html');
  fs.writeFileSync(previewPath, html);
  console.log(`Preview gerado com sucesso em ${previewPath}`);
}

run().catch(err => {
  console.error('Erro ao gerar preview:', err);
  process.exit(1);
});
