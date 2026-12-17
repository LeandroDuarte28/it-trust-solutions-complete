const fs = require('fs');
const path = require('path');

// Carregar variáveis do .env local (ignorado pelo Git)
if (fs.existsSync(path.join(__dirname, '.env'))) {
  const envContent = fs.readFileSync(path.join(__dirname, '.env'), 'utf8');
  for (const line of envContent.split('\n')) {
    const [key, ...vals] = line.trim().split('=');
    if (key && vals.length > 0 && !process.env[key]) {
      process.env[key] = vals.join('=');
    }
  }
}

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const RESEND_READ_API_KEY = process.env.RESEND_READ_API_KEY || RESEND_API_KEY;
const RECIPIENT_EMAIL = 'tecnologia.duarte@gmail.com';
const SUPABASE_URL = 'https://kcyxgolqpxyxalxoxvwp.supabase.co';
const SUPABASE_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtjeXhnb2xxcHh5eGFseG94dndwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyOTMwMjQsImV4cCI6MjA5Mzg2OTAyNH0.aiSoFiffjrx2WOW-7D6cpPxwmW1iVW-sNLY5wxkkH1E';

const SUPABASE_DB_LIMIT_BYTES = 500 * 1024 * 1024; // 500 MB (Plano Gratuito)
const SUPABASE_STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024; // 1 GB (Plano Gratuito)
const RESEND_DAILY_LIMIT = 100; // 100 e-mails/dia (Plano Gratuito)
const RESEND_MONTHLY_LIMIT = 3000; // 3.000 e-mails/mês (Plano Gratuito)

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatNumberPt(num, maxDecimals = 1) {
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

function formatBytesToMB(bytes) {
  const mb = bytes / (1024 * 1024);
  if (mb === 0) return '0 MB';
  if (mb < 0.1) return `${formatNumberPt(mb, 2)} MB`;
  return `${formatNumberPt(mb, 1)} MB`;
}

function formatNowBRT() {
  return new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date());
}

function getDotColor(state) {
  if (state === 'ok') return '#14b8a6';
  if (state === 'warn') return '#f59e0b';
  if (state === 'error') return '#ef4444';
  return '#94a3b8';
}

function getBarColor(pct, unavailable = false) {
  if (unavailable) return '#cbd5e1';
  if (pct >= 90) return '#ef4444';
  if (pct >= 75) return '#f59e0b';
  return '#14b8a6';
}

async function checkHttpEndpoint(url, name, headers = {}) {
  const start = Date.now();
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(7000) });
    const latencyMs = Date.now() - start;
    const ok = res.ok;
    return {
      name,
      state: ok ? 'ok' : 'error',
      detail: ok ? `no ar · ${latencyMs} ms` : `erro HTTP ${res.status} · ${latencyMs} ms`,
      latencyMs,
    };
  } catch (err) {
    return {
      name,
      state: 'error',
      detail: 'fora do ar',
      latencyMs: null,
    };
  }
}

async function checkStatusPage(url, name) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) {
      return { name, state: 'warn', detail: `indisponível (${res.status})`, raw: null };
    }
    const data = await res.json();
    const indicator = data?.status?.indicator || 'none';
    const desc = (data?.status?.description || '').toLowerCase();

    if (indicator === 'none' || desc.includes('operational')) {
      return { name, state: 'ok', detail: 'operacional', raw: data };
    }
    if (indicator === 'minor' || indicator === 'maintenance') {
      return { name, state: 'warn', detail: 'instabilidade leve', raw: data };
    }
    return { name, state: 'error', detail: 'incidente ativo', raw: data };
  } catch {
    return { name, state: 'warn', detail: 'não verificado', raw: null };
  }
}

async function checkSupabaseDatabaseAndData() {
  const start = Date.now();
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/orcamentos?select=*`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      signal: AbortSignal.timeout(8000),
    });
    const latencyMs = Date.now() - start;
    if (!res.ok) {
      return {
        health: { name: 'Banco de dados (Supabase)', state: 'error', detail: `erro HTTP ${res.status}` },
        rows: [],
      };
    }
    const rows = await res.json();
    return {
      health: { name: 'Banco de dados (Supabase)', state: 'ok', detail: `consulta em ${latencyMs} ms` },
      rows: Array.isArray(rows) ? rows : [],
    };
  } catch {
    return {
      health: { name: 'Banco de dados (Supabase)', state: 'error', detail: 'fora do ar' },
      rows: [],
    };
  }
}

async function fetchInteressesSistemaGestao() {
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/interesse_sistema_gestao?select=*&order=created_at.desc`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      return { available: false, rows: [], status: res.status };
    }
    const rows = await res.json();
    return { available: true, rows: Array.isArray(rows) ? rows : [], status: res.status };
  } catch {
    return { available: false, rows: [], status: 0 };
  }
}

async function checkSupabaseUsage() {
  // 1. Tenta RPC get_system_usage (habilitada via migration SQL)
  try {
    const rpcRes = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_system_usage`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
      signal: AbortSignal.timeout(7000),
    });
    if (rpcRes.ok) {
      const usage = await rpcRes.json();
      if (usage && typeof usage.db_size_bytes === 'number') {
        return {
          dbBytes: usage.db_size_bytes,
          storageBytes: typeof usage.storage_size_bytes === 'number' ? usage.storage_size_bytes : 0,
          dbAvailable: true,
          storageAvailable: true,
        };
      }
    }
  } catch {
    // fallback abaixo
  }

  // 2. Fallback para Storage via /storage/v1/bucket (funciona com anon key)
  let storageBytes = 0;
  let storageAvailable = false;
  try {
    const bRes = await fetch(`${SUPABASE_URL}/storage/v1/bucket`, {
      headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
      signal: AbortSignal.timeout(7000),
    });
    if (bRes.ok) {
      const buckets = await bRes.json();
      if (Array.isArray(buckets)) {
        storageAvailable = true;
        if (buckets.length > 0) {
          for (const bucket of buckets) {
            try {
              const listRes = await fetch(`${SUPABASE_URL}/storage/v1/object/list/${encodeURIComponent(bucket.id)}`, {
                method: 'POST',
                headers: {
                  apikey: SUPABASE_KEY,
                  Authorization: `Bearer ${SUPABASE_KEY}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ prefix: '', limit: 1000 }),
                signal: AbortSignal.timeout(7000),
              });
              if (listRes.ok) {
                const objects = await listRes.json();
                if (Array.isArray(objects)) {
                  for (const obj of objects) {
                    storageBytes += Number(obj?.metadata?.size || 0);
                  }
                }
              }
            } catch {
              // ignora bucket sem permissão de listagem
            }
          }
        }
      }
    }
  } catch {
    // mantém storageAvailable = false
  }

  return {
    dbBytes: null,
    storageBytes,
    dbAvailable: false,
    storageAvailable,
  };
}

async function checkResendHealthAndUsage() {
  const apiKey = RESEND_READ_API_KEY;
  const start = Date.now();

  let apiHealth = { name: 'API de e-mail (Resend)', state: 'warn', detail: 'chave ausente' };
  let quota = {
    available: false,
    reason: 'chave não configurada',
    dailySent: null,
    monthlySent: null,
  };

  if (apiKey) {
    try {
      const res = await fetch('https://api.resend.com/emails?limit=100', {
        headers: { Authorization: `Bearer ${apiKey}` },
        signal: AbortSignal.timeout(7000),
      });
      const latencyMs = Date.now() - start;
      const body = await res.json().catch(() => ({}));

      if (res.ok) {
        apiHealth = { name: 'API de e-mail (Resend)', state: 'ok', detail: `no ar · ${latencyMs} ms` };
        const emails = Array.isArray(body?.data) ? body.data : [];
        const now = new Date();
        const utcYear = now.getUTCFullYear();
        const utcMonth = now.getUTCMonth();
        const utcDate = now.getUTCDate();

        let dailySent = 0;
        let monthlySent = 0;
        for (const item of emails) {
          const dt = new Date(item.created_at);
          if (Number.isNaN(dt.getTime())) continue;
          if (dt.getUTCFullYear() === utcYear && dt.getUTCMonth() === utcMonth) {
            monthlySent++;
            if (dt.getUTCDate() === utcDate) {
              dailySent++;
            }
          }
        }
        quota = {
          available: true,
          reason: null,
          dailySent,
          monthlySent,
          truncated: emails.length >= 100,
        };
      } else if (res.status === 401 && body?.name === 'restricted_api_key') {
        // Chave válida, porém restrita apenas para envio (sending-only)
        apiHealth = { name: 'API de e-mail (Resend)', state: 'ok', detail: `no ar · ${latencyMs} ms` };
        quota = {
          available: false,
          reason: 'chave somente envio',
          dailySent: null,
          monthlySent: null,
        };
      } else {
        apiHealth = {
          name: 'API de e-mail (Resend)',
          state: 'error',
          detail: `erro ${res.status} · ${latencyMs} ms`,
        };
        quota = {
          available: false,
          reason: body?.message || `erro HTTP ${res.status}`,
          dailySent: null,
          monthlySent: null,
        };
      }
    } catch {
      apiHealth = { name: 'API de e-mail (Resend)', state: 'error', detail: 'fora do ar' };
      quota = {
        available: false,
        reason: 'falha de conexão',
        dailySent: null,
        monthlySent: null,
      };
    }
  }

  // Componentes ao vivo do Resend (Single Email, General API, SMTP, etc.)
  let componentsSummary = {
    available: false,
    operationalCount: 0,
    totalCount: 0,
    platformCheck: { name: 'Resend (plataforma)', state: 'warn', detail: 'não verificado' },
  };

  try {
    const sRes = await fetch('https://resend-status.com/api/v2/summary.json', {
      signal: AbortSignal.timeout(7000),
    });
    if (sRes.ok) {
      const summary = await sRes.json();
      const indicator = summary?.status?.indicator || 'none';
      const desc = (summary?.status?.description || '').toLowerCase();
      let state = 'error';
      let detail = 'incidente ativo';
      if (indicator === 'none' || desc.includes('operational')) {
        state = 'ok';
        detail = 'operacional';
      } else if (indicator === 'minor' || indicator === 'maintenance') {
        state = 'warn';
        detail = 'instabilidade leve';
      }

      const components = Array.isArray(summary?.components) ? summary.components : [];
      const operationalCount = components.filter(c => c.status === 'operational').length;

      componentsSummary = {
        available: components.length > 0,
        operationalCount,
        totalCount: components.length,
        platformCheck: { name: 'Resend (plataforma)', state, detail },
      };
    }
  } catch {
    // mantém fallback
  }

  return { apiHealth, quota, componentsSummary };
}

function renderHealthRow(item) {
  const dotColor = getDotColor(item.state);
  return `
    <div style="background: #f4f7fa; border-radius: 10px; padding: 11px 14px; margin-bottom: 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
        <tr>
          <td style="vertical-align: middle; width: 20px; padding-right: 8px;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background-color: ${dotColor};"></span>
          </td>
          <td style="vertical-align: middle; color: #0c2340; font-size: 13.5px; font-weight: 700; line-height: 1.3;">
            ${escapeHtml(item.name)}
          </td>
          <td style="vertical-align: middle; text-align: right; white-space: nowrap; padding-left: 10px; color: #64748b; font-size: 12.5px; font-weight: 500;">
            ${escapeHtml(item.detail)}
          </td>
        </tr>
      </table>
    </div>
  `;
}

function renderUsageBar({ label, rightText, percent, unavailable = false, barColorOverride = null }) {
  const clampedPct = Math.max(0, Math.min(100, Number(percent) || 0));
  const fillColor = barColorOverride || getBarColor(clampedPct, unavailable);
  const fillWidth = unavailable ? '0%' : `${clampedPct}%`;
  const minWidthStyle = unavailable ? '' : 'min-width: 8px;';

  return `
    <div style="margin-bottom: 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 6px;">
        <tr>
          <td style="vertical-align: middle; color: #0c2340; font-size: 13px; font-weight: 700;">
            ${escapeHtml(label)}
          </td>
          <td style="vertical-align: middle; text-align: right; color: #64748b; font-size: 12.5px; font-weight: 500;">
            ${escapeHtml(rightText)}
          </td>
        </tr>
      </table>
      <div style="width: 100%; height: 7px; background-color: #e2e8f0; border-radius: 999px; overflow: hidden;">
        <div style="height: 7px; width: ${fillWidth}; ${minWidthStyle} background-color: ${fillColor}; border-radius: 999px;"></div>
      </div>
    </div>
  `;
}

async function buildReport() {
  console.log('Coletando métricas de saúde do sistema (Vercel, Supabase, GitHub e Resend)...');

  const runnerLabel = process.env.GITHUB_ACTIONS
    ? 'GitHub Actions (este envio)'
    : 'Rotina agendada (este envio)';

  const [
    siteCheck,
    vercelDeployCheck,
    sbDbResult,
    erpInteressesResult,
    sbAuthCheck,
    sbPlatformCheck,
    vercelPlatformCheck,
    githubPlatformCheck,
    sbUsage,
    resendResult,
  ] = await Promise.all([
    checkHttpEndpoint('https://www.ittrust.com.br', 'Site Institucional (Vercel)'),
    checkHttpEndpoint('https://it-trust-solutions-complete.vercel.app', 'Deployment Canônico (Vercel)'),
    checkSupabaseDatabaseAndData(),
    fetchInteressesSistemaGestao(),
    checkHttpEndpoint(`${SUPABASE_URL}/auth/v1/health`, 'API & Auth (Supabase)', { apikey: SUPABASE_KEY }),
    checkStatusPage('https://status.supabase.com/api/v2/status.json', 'Supabase (plataforma)'),
    checkStatusPage('https://www.vercel-status.com/api/v2/status.json', 'Vercel (plataforma)'),
    checkStatusPage('https://www.githubstatus.com/api/v2/status.json', 'GitHub (plataforma)'),
    checkSupabaseUsage(),
    checkResendHealthAndUsage(),
  ]);

  const runnerCheck = {
    name: runnerLabel,
    state: 'ok',
    detail: 'executando',
  };

  const healthItems = [
    siteCheck,
    vercelDeployCheck,
    sbDbResult.health,
    sbAuthCheck,
    runnerCheck,
    resendResult.apiHealth,
    sbPlatformCheck,
    vercelPlatformCheck,
    githubPlatformCheck,
    resendResult.componentsSummary.platformCheck,
  ];

  // Uso do Plano Gratuito do Supabase
  const dbPct = sbUsage.dbAvailable
    ? (sbUsage.dbBytes / SUPABASE_DB_LIMIT_BYTES) * 100
    : 0;
  const dbRightText = sbUsage.dbAvailable
    ? `${formatBytesToMB(sbUsage.dbBytes)} de 500 MB (${formatNumberPt(dbPct, 1)}%)`
    : 'Ativar RPC SQL · limite 500 MB';

  const storagePct = sbUsage.storageAvailable
    ? (sbUsage.storageBytes / SUPABASE_STORAGE_LIMIT_BYTES) * 100
    : 0;
  const storageRightText = sbUsage.storageAvailable
    ? `${formatBytesToMB(sbUsage.storageBytes)} de 1 GB (${formatNumberPt(storagePct, 1)}%)`
    : 'Indisponível · limite 1 GB';

  // Uso do Plano Gratuito do Resend
  const resendDailyPct = resendResult.quota.available
    ? (resendResult.quota.dailySent / RESEND_DAILY_LIMIT) * 100
    : 0;
  const resendDailyText = resendResult.quota.available
    ? `${formatNumberPt(resendResult.quota.dailySent, 0)} de 100 e-mails (${formatNumberPt(resendDailyPct, 1)}%)`
    : `Limite 100/dia (${resendResult.quota.reason})`;

  const resendMonthlyPct = resendResult.quota.available
    ? (resendResult.quota.monthlySent / RESEND_MONTHLY_LIMIT) * 100
    : 0;
  const resendMonthlyPrefix = resendResult.quota.truncated ? '≥ ' : '';
  const resendMonthlyText = resendResult.quota.available
    ? `${resendMonthlyPrefix}${formatNumberPt(resendResult.quota.monthlySent, 0)} de 3.000 e-mails (${formatNumberPt(resendMonthlyPct, 1)}%)`
    : `Limite 3.000/mês (${resendResult.quota.reason})`;

  const resendCompPct = resendResult.componentsSummary.available
    ? (resendResult.componentsSummary.operationalCount / resendResult.componentsSummary.totalCount) * 100
    : 0;
  const resendCompText = resendResult.componentsSummary.available
    ? `${resendResult.componentsSummary.operationalCount} de ${resendResult.componentsSummary.totalCount} operacionais (${formatNumberPt(resendCompPct, 0)}%)`
    : 'Não verificado';
  const resendCompColor = !resendResult.componentsSummary.available
    ? '#cbd5e1'
    : resendCompPct === 100
      ? '#14b8a6'
      : resendCompPct >= 70
        ? '#f59e0b'
        : '#ef4444';

  // Dados de Propostas / Orçamentos
  const rows = sbDbResult.rows;
  const total = rows.length;
  const pendentes = rows.filter(r => (r.status || 'Pendente') === 'Pendente');
  const respondidos = rows.filter(r => r.status === 'Respondido');

  const cardsHtml = pendentes.length > 0
    ? pendentes.map(p => `
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.04);">
        <div style="margin-bottom: 8px;">
          <span style="font-weight: 700; color: #2563eb; font-size: 13px; background: #eff6ff; padding: 3px 8px; border-radius: 6px; display: inline-block; margin-right: 6px; margin-bottom: 4px;">#${escapeHtml(p.protocolo || '-')}</span>
          <span style="background: #e0f2fe; color: #0369a1; padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: 600; display: inline-block; margin-right: 6px; margin-bottom: 4px;">${escapeHtml(p.segmento || 'Geral')}</span>
          <span style="background: #fef3c7; color: #b45309; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; display: inline-block; margin-bottom: 4px;">PENDENTE</span>
        </div>
        <div style="font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 4px;">${escapeHtml(p.empresa || 'Empresa não informada')}</div>
        <div style="font-size: 13px; color: #64748b; margin-bottom: 10px;">
          👤 <strong>${escapeHtml(p.contato || 'Contato')}</strong> &nbsp;•&nbsp; 📱 <a href="tel:${escapeHtml(p.celular || '')}" style="color: #2563eb; text-decoration: none;">${escapeHtml(p.celular || '-')}</a>
        </div>
        <div style="background: #f8fafc; border-left: 3px solid #2563eb; padding: 10px 12px; border-radius: 4px; font-size: 13px; color: #334155; line-height: 1.5; word-break: break-word;">
          <div style="font-weight: 600; color: #475569; font-size: 11px; text-transform: uppercase; margin-bottom: 4px;">Descrição da Necessidade:</div>
          ${escapeHtml(p.problema || 'Nenhum detalhe informado')}
        </div>
      </div>
    `).join('')
    : `
      <div style="padding: 16px; text-align: center; color: #0f766e; font-size: 13px; font-weight: 600; background: #f0fdfa; border-radius: 10px; border: 1px solid #99f6e4;">
        ✓ Nenhum orçamento pendente no momento! Todas as propostas foram respondidas.
      </div>
    `;

  // Dados de Interesse no Sistema de Gestão (ERP)
  const erpRows = erpInteressesResult.rows;
  const erpTotal = erpRows.length;
  const erpPendentes = erpRows.filter(r => (r.status || 'Pendente') === 'Pendente');
  const erpContatados = erpRows.filter(r => r.status && r.status !== 'Pendente');

  const erpCardsHtml = !erpInteressesResult.available
    ? `
      <div style="padding: 14px; text-align: center; color: #64748b; font-size: 12.5px; background: #f8fafc; border-radius: 10px; border: 1px dashed #cbd5e1;">
        Tabela <strong>interesse_sistema_gestao</strong> aguardando criação no Supabase (execute a migration SQL <code>20261217_create_interesse_sistema_gestao.sql</code>).
      </div>
    `
    : erpRows.length > 0
      ? erpRows.map(item => {
          const modulos = Array.isArray(item.modulos_interesse)
            ? item.modulos_interesse
            : (item.modulos_interesse ? [String(item.modulos_interesse)] : []);
          const sistemaInfo = item.utiliza_sistema
            ? `Sim (${item.sistema_atual || 'não informado'})`
            : 'Não utiliza';
          const isPendente = (item.status || 'Pendente') === 'Pendente';
          return `
            <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-bottom: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.04);">
              <div style="margin-bottom: 8px;">
                <span style="font-weight: 700; color: #4f46e5; font-size: 12px; background: #eef2ff; padding: 3px 8px; border-radius: 6px; display: inline-block; margin-right: 6px; margin-bottom: 4px;">#${escapeHtml(item.protocolo || '-')}</span>
                <span style="background: #e0f2fe; color: #0369a1; padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: 600; display: inline-block; margin-right: 6px; margin-bottom: 4px;">${escapeHtml(item.ramo_atividade || 'Geral')}</span>
                <span style="background: ${isPendente ? '#fef3c7' : '#dcfce7'}; color: ${isPendente ? '#b45309' : '#15803d'}; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; display: inline-block; margin-bottom: 4px;">${escapeHtml((item.status || 'Pendente').toUpperCase())}</span>
              </div>
              <div style="font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 4px;">🏢 ${escapeHtml(item.empresa || 'Empresa não informada')}</div>
              <div style="font-size: 12.5px; color: #64748b; margin-bottom: 6px;">
                👤 <strong>${escapeHtml(item.contato || '-')}</strong> &nbsp;•&nbsp; 📱 <a href="tel:${escapeHtml(item.celular || '')}" style="color: #2563eb; text-decoration: none;">${escapeHtml(item.celular || '-')}</a> &nbsp;•&nbsp; 👥 <strong>${escapeHtml(item.qtd_funcionarios ?? '-')}</strong> usuário(s)
              </div>
              <div style="font-size: 12px; color: #475569; margin-bottom: 6px;">
                ✉️ <a href="mailto:${escapeHtml(item.email_contato || '')}" style="color: #2563eb; text-decoration: none;">${escapeHtml(item.email_contato || '-')}</a> &nbsp;•&nbsp; <strong>Aceita comunicações:</strong> ${item.aceita_comunicacoes ? 'Sim' : 'Não'}
              </div>
              <div style="font-size: 12px; color: #475569; margin-bottom: 8px;">
                <strong>CNPJ:</strong> ${escapeHtml(item.cnpj || '-')} &nbsp;•&nbsp; <strong>Já usa sistema:</strong> ${escapeHtml(sistemaInfo)}
              </div>
              <div style="background: #f8fafc; border-left: 3px solid #4f46e5; padding: 8px 12px; border-radius: 4px; font-size: 12.5px; color: #334155; line-height: 1.5;">
                <div style="font-weight: 600; color: #475569; font-size: 11px; text-transform: uppercase; margin-bottom: 3px;">Módulos de Interesse (${modulos.length}):</div>
                ${escapeHtml(modulos.join(' • ') || '-')}
              </div>
            </div>
          `;
        }).join('')
      : `
        <div style="padding: 16px; text-align: center; color: #475569; font-size: 13px; font-weight: 500; background: #f8fafc; border-radius: 10px; border: 1px solid #e2e8f0;">
          Nenhuma empresa registrou interesse no Sistema de Gestão até o momento.
        </div>
      `;

  const generatedAt = formatNowBRT();
  const issuesCount = healthItems.filter(i => i.state === 'error').length;

  const html = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <title>Relatório Diário - IT Trust Solutions</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f1f5f9;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      -webkit-text-size-adjust: 100%;
    }
    .wrapper {
      width: 100%;
      table-layout: fixed;
      background-color: #f1f5f9;
      padding: 16px 8px;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
      background: #ffffff;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
    }
    @media only screen and (max-width: 480px) {
      .wrapper {
        padding: 8px 4px !important;
      }
      .container {
        border-radius: 8px !important;
      }
      .header-content {
        padding: 20px 16px !important;
      }
      .body-content {
        padding: 18px 14px !important;
      }
      .kpi-col {
        display: block !important;
        width: 100% !important;
        margin-bottom: 8px !important;
        box-sizing: border-box !important;
      }
      .kpi-spacer {
        display: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">

      <!-- Header -->
      <div class="header-content" style="background: linear-gradient(135deg, #0c2340, #1d4ed8); padding: 24px 20px; color: #ffffff;">
        <h1 style="margin: 0; font-size: 20px; font-weight: 800; letter-spacing: -0.02em;">IT Trust Solutions</h1>
        <p style="margin: 4px 0 0 0; opacity: 0.92; font-size: 13px;">Relatório Diário (08:00 e 16:00) • Saúde do Sistema e Propostas</p>
        <p style="margin: 6px 0 0 0; opacity: 0.78; font-size: 11.5px;">Verificado em ${generatedAt} (Horário de Brasília)</p>
      </div>

      <div class="body-content" style="padding: 22px 20px;">

        <!-- Seção Saúde do Sistema -->
        <div style="margin-bottom: 14px;">
          <span style="display: inline-block; font-size: 16px; font-weight: 800; color: #0c2340; padding-bottom: 6px; border-bottom: 2px solid #14b8a6;">
            Saúde do sistema
          </span>
        </div>

        <div style="margin-bottom: 20px;">
          ${healthItems.map(renderHealthRow).join('')}
        </div>

        <!-- Uso do Plano Gratuito do Supabase -->
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-top: 18px; margin-bottom: 12px;">
          USO DO PLANO GRATUITO DO SUPABASE
        </div>
        <div style="margin-bottom: 20px;">
          ${renderUsageBar({
            label: 'Banco de dados',
            rightText: dbRightText,
            percent: dbPct,
            unavailable: !sbUsage.dbAvailable,
          })}
          ${renderUsageBar({
            label: 'Arquivos (Storage)',
            rightText: storageRightText,
            percent: storagePct,
            unavailable: !sbUsage.storageAvailable,
          })}
        </div>

        <!-- Uso e Saúde do Plano Gratuito do Resend -->
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-top: 18px; margin-bottom: 12px;">
          USO E INDICADORES DO RESEND (PLANO GRATUITO)
        </div>
        <div style="margin-bottom: 24px;">
          ${renderUsageBar({
            label: 'Serviços Resend (API · Envio · SMTP)',
            rightText: resendCompText,
            percent: resendCompPct,
            unavailable: !resendResult.componentsSummary.available,
            barColorOverride: resendCompColor,
          })}
          ${renderUsageBar({
            label: 'Envios hoje (cota diária)',
            rightText: resendDailyText,
            percent: resendDailyPct,
            unavailable: !resendResult.quota.available,
          })}
          ${renderUsageBar({
            label: 'Envios no mês (cota mensal)',
            rightText: resendMonthlyText,
            percent: resendMonthlyPct,
            unavailable: !resendResult.quota.available,
          })}
        </div>

        <!-- Divisória -->
        <div style="border-top: 1px solid #e2e8f0; margin: 20px 0;"></div>

        <!-- Seção Indicadores de Propostas -->
        <div style="margin-bottom: 12px;">
          <span style="display: inline-block; font-size: 15px; font-weight: 800; color: #0c2340; padding-bottom: 5px; border-bottom: 2px solid #2563eb;">
            Indicadores de propostas
          </span>
        </div>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 22px;">
          <tr>
            <td class="kpi-col" style="padding: 12px; background: #eff6ff; border-radius: 8px; text-align: center; border: 1px solid #bfdbfe; width: 32%;">
              <div style="font-size: 24px; font-weight: 800; color: #1d4ed8; line-height: 1.1;">${total}</div>
              <div style="font-size: 11px; color: #1e40af; font-weight: 700; text-transform: uppercase; margin-top: 4px;">Total</div>
            </td>
            <td class="kpi-spacer" style="width: 2%;"></td>
            <td class="kpi-col" style="padding: 12px; background: #fff7ed; border-radius: 8px; text-align: center; border: 1px solid #fed7aa; width: 32%;">
              <div style="font-size: 24px; font-weight: 800; color: #c2410c; line-height: 1.1;">${pendentes.length}</div>
              <div style="font-size: 11px; color: #9a3412; font-weight: 700; text-transform: uppercase; margin-top: 4px;">Em Aberto</div>
            </td>
            <td class="kpi-spacer" style="width: 2%;"></td>
            <td class="kpi-col" style="padding: 12px; background: #f0fdf4; border-radius: 8px; text-align: center; border: 1px solid #bbf7d0; width: 32%;">
              <div style="font-size: 24px; font-weight: 800; color: #15803d; line-height: 1.1;">${respondidos.length}</div>
              <div style="font-size: 11px; color: #166534; font-weight: 700; text-transform: uppercase; margin-top: 4px;">Respondidas</div>
            </td>
          </tr>
        </table>

        <!-- Seção Lista de Orçamentos -->
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-bottom: 10px;">
          ORÇAMENTOS EM ABERTO (${pendentes.length})
        </div>
        <div style="margin-bottom: 22px;">
          ${cardsHtml}
        </div>

        <!-- Divisória -->
        <div style="border-top: 1px solid #e2e8f0; margin: 20px 0;"></div>

        <!-- Seção Interesse no Sistema de Gestão (ERP) -->
        <div style="margin-bottom: 12px;">
          <span style="display: inline-block; font-size: 15px; font-weight: 800; color: #0c2340; padding-bottom: 5px; border-bottom: 2px solid #4f46e5;">
            Interesse no Sistema de Gestão
          </span>
        </div>

        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 18px;">
          <tr>
            <td class="kpi-col" style="padding: 12px; background: #eef2ff; border-radius: 8px; text-align: center; border: 1px solid #c7d2fe; width: 32%;">
              <div style="font-size: 24px; font-weight: 800; color: #4338ca; line-height: 1.1;">${erpTotal}</div>
              <div style="font-size: 11px; color: #3730a3; font-weight: 700; text-transform: uppercase; margin-top: 4px;">Empresas</div>
            </td>
            <td class="kpi-spacer" style="width: 2%;"></td>
            <td class="kpi-col" style="padding: 12px; background: #fff7ed; border-radius: 8px; text-align: center; border: 1px solid #fed7aa; width: 32%;">
              <div style="font-size: 24px; font-weight: 800; color: #c2410c; line-height: 1.1;">${erpPendentes.length}</div>
              <div style="font-size: 11px; color: #9a3412; font-weight: 700; text-transform: uppercase; margin-top: 4px;">Pendentes</div>
            </td>
            <td class="kpi-spacer" style="width: 2%;"></td>
            <td class="kpi-col" style="padding: 12px; background: #f0fdf4; border-radius: 8px; text-align: center; border: 1px solid #bbf7d0; width: 32%;">
              <div style="font-size: 24px; font-weight: 800; color: #15803d; line-height: 1.1;">${erpContatados.length}</div>
              <div style="font-size: 11px; color: #166534; font-weight: 700; text-transform: uppercase; margin-top: 4px;">Contatadas</div>
            </td>
          </tr>
        </table>

        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-bottom: 10px;">
          EMPRESAS INTERESSADAS NO SISTEMA (${erpTotal})
        </div>
        <div style="margin-bottom: 16px;">
          ${erpCardsHtml}
        </div>

        <!-- Rodapé -->
        <div style="margin-top: 24px; padding-top: 14px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #94a3b8; text-align: center; line-height: 1.5;">
          Enviado automaticamente para <strong>${RECIPIENT_EMAIL}</strong> todos os dias às <strong>08:00 AM e 16:00</strong> (Horário de Brasília).<br>
          © ${new Date().getFullYear()} IT Trust Solutions.
        </div>

      </div>
    </div>
  </div>
</body>
</html>`;

  const subjectPrefix = issuesCount > 0 ? `[ALERTA • ${issuesCount} serviço(s)] ` : '';
  const subject = `${subjectPrefix}[IT Trust Solutions] Relatório Diário • ${pendentes.length} Propostas | ${erpTotal} Interesse(s) Gestão`;

  return { html, subject, healthItems, pendentesCount: pendentes.length, erpTotal };
}

async function sendEmail() {
  if (!RESEND_API_KEY) {
    console.error('ERRO: RESEND_API_KEY não encontrada nas variáveis de ambiente nem no .env');
    process.exit(1);
  }

  const { html, subject } = await buildReport();

  // Salvar preview local atualizado (compatível com Linux e Windows)
  const previewPath = path.join(__dirname, 'email-preview.html');
  try {
    fs.writeFileSync(previewPath, html);
    console.log('Arquivo email-preview.html atualizado.');
  } catch (err) {
    console.warn('Aviso: Não foi possível salvar email-preview.html:', err.message);
  }

  console.log(`Disparando e-mail via Resend para ${RECIPIENT_EMAIL}...`);
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'IT Trust Monitor <onboarding@resend.dev>',
      to: [RECIPIENT_EMAIL],
      subject,
      html,
    }),
  });

  const dailyQuotaHeader = response.headers.get('x-resend-daily-quota');
  const monthlyQuotaHeader = response.headers.get('x-resend-monthly-quota');
  if (dailyQuotaHeader || monthlyQuotaHeader) {
    console.log(`Cota Resend retornada nos headers -> diária: ${dailyQuotaHeader ?? 'N/D'}/100 | mensal: ${monthlyQuotaHeader ?? 'N/D'}/3000`);
  }

  const resJson = await response.json();
  console.log('Resposta do Resend:', JSON.stringify(resJson, null, 2));

  if (!response.ok) {
    throw new Error(`Falha no envio: ${JSON.stringify(resJson)}`);
  }

  console.log('E-mail enviado com sucesso! ID:', resJson.id);
}

if (require.main === module) {
  sendEmail().catch(err => {
    console.error('Erro ao enviar:', err);
    process.exit(1);
  });
}

module.exports = { buildReport, sendEmail };
