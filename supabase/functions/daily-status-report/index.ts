// Supabase Edge Function: daily-status-report
// Executada diariamente às 08:00 AM e 16:00 BRT (11:00 e 19:00 UTC) para envio de saúde do sistema e propostas em aberto.

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const RECIPIENT_EMAIL = "tecnologia.duarte@gmail.com";
const SITE_URL = Deno.env.get("SITE_URL") || "https://www.ittrust.com.br";
const VERCEL_URL = Deno.env.get("VERCEL_URL") || "https://it-trust-solutions-complete.vercel.app";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";
const RESEND_READ_API_KEY = Deno.env.get("RESEND_READ_API_KEY") || RESEND_API_KEY;

const SUPABASE_DB_LIMIT_BYTES = 500 * 1024 * 1024;
const SUPABASE_STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024;
const RESEND_DAILY_LIMIT = 100;
const RESEND_MONTHLY_LIMIT = 3000;

function escapeHtml(str: unknown): string {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatNumberPt(num: number, maxDecimals = 1): string {
  return new Intl.NumberFormat("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

function formatBytesToMB(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb === 0) return "0 MB";
  if (mb < 0.1) return `${formatNumberPt(mb, 2)} MB`;
  return `${formatNumberPt(mb, 1)} MB`;
}

function formatNowBRT(): string {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date());
}

function getDotColor(state: string): string {
  if (state === "ok") return "#14b8a6";
  if (state === "warn") return "#f59e0b";
  if (state === "error") return "#ef4444";
  return "#94a3b8";
}

function getBarColor(pct: number, unavailable = false): string {
  if (unavailable) return "#cbd5e1";
  if (pct >= 90) return "#ef4444";
  if (pct >= 75) return "#f59e0b";
  return "#14b8a6";
}

async function checkHttpEndpoint(url: string, name: string, headers: Record<string, string> = {}) {
  const start = Date.now();
  try {
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(7000) });
    const latencyMs = Date.now() - start;
    return {
      name,
      state: res.ok ? "ok" : "error",
      detail: res.ok ? `no ar · ${latencyMs} ms` : `erro HTTP ${res.status} · ${latencyMs} ms`,
    };
  } catch {
    return { name, state: "error", detail: "fora do ar" };
  }
}

async function checkStatusPage(url: string, name: string) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
    if (!res.ok) return { name, state: "warn", detail: `indisponível (${res.status})` };
    const data = await res.json();
    const indicator = data?.status?.indicator || "none";
    const desc = (data?.status?.description || "").toLowerCase();
    if (indicator === "none" || desc.includes("operational")) return { name, state: "ok", detail: "operacional" };
    if (indicator === "minor" || indicator === "maintenance") return { name, state: "warn", detail: "instabilidade leve" };
    return { name, state: "error", detail: "incidente ativo" };
  } catch {
    return { name, state: "warn", detail: "não verificado" };
  }
}

function renderHealthRow(item: { name: string; state: string; detail: string }) {
  return `
    <div style="background: #f4f7fa; border-radius: 10px; padding: 11px 14px; margin-bottom: 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
        <tr>
          <td style="vertical-align: middle; width: 20px; padding-right: 8px;">
            <span style="display: inline-block; width: 10px; height: 10px; border-radius: 50%; background-color: ${getDotColor(item.state)};"></span>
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

function renderUsageBar(opts: { label: string; rightText: string; percent: number; unavailable?: boolean; barColorOverride?: string | null }) {
  const clampedPct = Math.max(0, Math.min(100, Number(opts.percent) || 0));
  const fillColor = opts.barColorOverride || getBarColor(clampedPct, opts.unavailable);
  const fillWidth = opts.unavailable ? "0%" : `${clampedPct}%`;
  const minWidthStyle = opts.unavailable ? "" : "min-width: 8px;";

  return `
    <div style="margin-bottom: 14px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; margin-bottom: 6px;">
        <tr>
          <td style="vertical-align: middle; color: #0c2340; font-size: 13px; font-weight: 700;">
            ${escapeHtml(opts.label)}
          </td>
          <td style="vertical-align: middle; text-align: right; color: #64748b; font-size: 12.5px; font-weight: 500;">
            ${escapeHtml(opts.rightText)}
          </td>
        </tr>
      </table>
      <div style="width: 100%; height: 7px; background-color: #e2e8f0; border-radius: 999px; overflow: hidden;">
        <div style="height: 7px; width: ${fillWidth}; ${minWidthStyle} background-color: ${fillColor}; border-radius: 999px;"></div>
      </div>
    </div>
  `;
}

serve(async () => {
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseServiceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    const sbStart = Date.now();
    const { data: allRows, error: dbErr } = await supabase
      .from("orcamentos")
      .select("protocolo, created_at, empresa, contato, celular, segmento, problema, tipo_solucao, status")
      .order("created_at", { ascending: false });
    const sbLatency = Date.now() - sbStart;

    const sbDbHealth = dbErr
      ? { name: "Banco de dados (Supabase)", state: "error", detail: "erro na consulta" }
      : { name: "Banco de dados (Supabase)", state: "ok", detail: `consulta em ${sbLatency} ms` };

    const [siteCheck, vercelDeployCheck, sbAuthCheck, sbPlatformCheck, vercelPlatformCheck, githubPlatformCheck] =
      await Promise.all([
        checkHttpEndpoint(SITE_URL, "Site Institucional (Vercel)"),
        checkHttpEndpoint(VERCEL_URL, "Deployment Canônico (Vercel)"),
        checkHttpEndpoint(`${supabaseUrl}/auth/v1/health`, "API & Auth (Supabase)", { apikey: supabaseServiceKey }),
        checkStatusPage("https://status.supabase.com/api/v2/status.json", "Supabase (plataforma)"),
        checkStatusPage("https://www.vercel-status.com/api/v2/status.json", "Vercel (plataforma)"),
        checkStatusPage("https://www.githubstatus.com/api/v2/status.json", "GitHub (plataforma)"),
      ]);

    // Interesse no Sistema de Gestão (ERP)
    const { data: erpRowsRaw, error: erpErr } = await supabase
      .from("interesse_sistema_gestao")
      .select("protocolo, created_at, empresa, cnpj, contato, email_contato, celular, ramo_atividade, utiliza_sistema, sistema_atual, modulos_interesse, qtd_funcionarios, aceita_comunicacoes, status")
      .order("created_at", { ascending: false });
    const erpRows = Array.isArray(erpRowsRaw) ? erpRowsRaw : [];
    const erpPendentes = erpRows.filter((r: any) => (r.status || "Pendente") === "Pendente");
    const erpContatados = erpRows.filter((r: any) => r.status && r.status !== "Pendente");

    const erpCardsHtml = erpErr
      ? `<div style="padding:14px;text-align:center;color:#64748b;font-size:12.5px;background:#f8fafc;border-radius:10px;border:1px dashed #cbd5e1;">Tabela interesse_sistema_gestao ainda não criada no Supabase.</div>`
      : erpRows.length > 0
        ? erpRows
            .map((item: any) => {
              const modulos = Array.isArray(item.modulos_interesse) ? item.modulos_interesse : [];
              const sistemaInfo = item.utiliza_sistema ? `Sim (${item.sistema_atual || "não informado"})` : "Não utiliza";
              return `
          <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:14px;margin-bottom:12px;">
            <div style="margin-bottom:6px;">
              <span style="font-weight:700;color:#4f46e5;font-size:12px;background:#eef2ff;padding:3px 8px;border-radius:6px;display:inline-block;margin-right:6px;">#${escapeHtml(item.protocolo || "-")}</span>
              <span style="background:#e0f2fe;color:#0369a1;padding:3px 8px;border-radius:6px;font-size:12px;font-weight:600;display:inline-block;">${escapeHtml(item.ramo_atividade || "Geral")}</span>
            </div>
            <div style="font-size:15px;font-weight:700;color:#0f172a;margin-bottom:4px;">🏢 ${escapeHtml(item.empresa || "-")}</div>
            <div style="font-size:12.5px;color:#64748b;margin-bottom:6px;">👤 <strong>${escapeHtml(item.contato || "-")}</strong> • 📱 ${escapeHtml(item.celular || "-")} • 👥 ${escapeHtml(item.qtd_funcionarios ?? "-")} usuário(s)</div>
            <div style="font-size:12px;color:#475569;margin-bottom:6px;">✉️ ${escapeHtml(item.email_contato || "-")} • <strong>Comunicações:</strong> ${item.aceita_comunicacoes ? "Sim" : "Não"}</div>
            <div style="font-size:12px;color:#475569;margin-bottom:8px;"><strong>CNPJ:</strong> ${escapeHtml(item.cnpj || "-")} • <strong>Já usa sistema:</strong> ${escapeHtml(sistemaInfo)}</div>
            <div style="background:#f8fafc;border-left:3px solid #4f46e5;padding:8px 12px;border-radius:4px;font-size:12.5px;color:#334155;">${escapeHtml(modulos.join(" • ") || "-")}</div>
          </div>`;
            })
            .join("")
        : `<div style="padding:16px;text-align:center;color:#475569;font-size:13px;background:#f8fafc;border-radius:10px;border:1px solid #e2e8f0;">Nenhuma empresa registrou interesse no Sistema de Gestão até o momento.</div>`;

    // Uso do Supabase via RPC get_system_usage
    const { data: usageRpc } = await supabase.rpc("get_system_usage");
    const dbAvailable = usageRpc && typeof usageRpc.db_size_bytes === "number";
    const dbBytes = dbAvailable ? Number(usageRpc.db_size_bytes) : 0;
    const storageBytes = dbAvailable ? Number(usageRpc.storage_size_bytes || 0) : 0;

    // Resend API & Plataforma
    let resendApiHealth = { name: "API de e-mail (Resend)", state: "warn", detail: "chave ausente" };
    let resendQuota = { available: false, reason: "chave não configurada", dailySent: 0, monthlySent: 0 };
    if (RESEND_READ_API_KEY) {
      const rStart = Date.now();
      try {
        const rRes = await fetch("https://api.resend.com/emails?limit=100", {
          headers: { Authorization: `Bearer ${RESEND_READ_API_KEY}` },
          signal: AbortSignal.timeout(7000),
        });
        const rLat = Date.now() - rStart;
        const rBody = await rRes.json().catch(() => ({}));
        if (rRes.ok) {
          resendApiHealth = { name: "API de e-mail (Resend)", state: "ok", detail: `no ar · ${rLat} ms` };
          const emails = Array.isArray(rBody?.data) ? rBody.data : [];
          const now = new Date();
          let dailySent = 0;
          let monthlySent = 0;
          for (const item of emails) {
            const dt = new Date(item.created_at);
            if (dt.getUTCFullYear() === now.getUTCFullYear() && dt.getUTCMonth() === now.getUTCMonth()) {
              monthlySent++;
              if (dt.getUTCDate() === now.getUTCDate()) dailySent++;
            }
          }
          resendQuota = { available: true, reason: "", dailySent, monthlySent };
        } else if (rRes.status === 401 && rBody?.name === "restricted_api_key") {
          resendApiHealth = { name: "API de e-mail (Resend)", state: "ok", detail: `no ar · ${rLat} ms` };
          resendQuota = { available: false, reason: "chave somente envio", dailySent: 0, monthlySent: 0 };
        } else {
          resendApiHealth = { name: "API de e-mail (Resend)", state: "error", detail: `erro ${rRes.status}` };
          resendQuota = { available: false, reason: `erro HTTP ${rRes.status}`, dailySent: 0, monthlySent: 0 };
        }
      } catch {
        resendApiHealth = { name: "API de e-mail (Resend)", state: "error", detail: "fora do ar" };
      }
    }

    let resendPlatformCheck = { name: "Resend (plataforma)", state: "warn", detail: "não verificado" };
    let resendCompOp = 0;
    let resendCompTotal = 0;
    try {
      const sRes = await fetch("https://resend-status.com/api/v2/summary.json", { signal: AbortSignal.timeout(7000) });
      if (sRes.ok) {
        const summary = await sRes.json();
        const indicator = summary?.status?.indicator || "none";
        const desc = (summary?.status?.description || "").toLowerCase();
        resendPlatformCheck = {
          name: "Resend (plataforma)",
          state: indicator === "none" || desc.includes("operational") ? "ok" : indicator === "minor" ? "warn" : "error",
          detail: indicator === "none" || desc.includes("operational") ? "operacional" : "instabilidade",
        };
        const comps = Array.isArray(summary?.components) ? summary.components : [];
        resendCompTotal = comps.length;
        resendCompOp = comps.filter((c: any) => c.status === "operational").length;
      }
    } catch {
      // ignore
    }

    const healthItems = [
      siteCheck,
      vercelDeployCheck,
      sbDbHealth,
      sbAuthCheck,
      { name: "Funções do Supabase (este envio)", state: "ok", detail: "executando" },
      resendApiHealth,
      sbPlatformCheck,
      vercelPlatformCheck,
      githubPlatformCheck,
      resendPlatformCheck,
    ];

    const rows = Array.isArray(allRows) ? allRows : [];
    const pendentes = rows.filter((r: any) => (r.status || "Pendente") === "Pendente");
    const respondidos = rows.filter((r: any) => r.status === "Respondido");

    const dbPct = dbAvailable ? (dbBytes / SUPABASE_DB_LIMIT_BYTES) * 100 : 0;
    const storagePct = dbAvailable ? (storageBytes / SUPABASE_STORAGE_LIMIT_BYTES) * 100 : 0;
    const resendDailyPct = resendQuota.available ? (resendQuota.dailySent / RESEND_DAILY_LIMIT) * 100 : 0;
    const resendMonthlyPct = resendQuota.available ? (resendQuota.monthlySent / RESEND_MONTHLY_LIMIT) * 100 : 0;
    const resendCompPct = resendCompTotal > 0 ? (resendCompOp / resendCompTotal) * 100 : 0;

    const listaOrcamentosHtml =
      pendentes.length > 0
        ? pendentes
            .map(
              (p: any) => `
          <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 10px; padding: 14px; margin-bottom: 12px;">
            <div style="margin-bottom: 8px;">
              <span style="font-weight: 700; color: #2563eb; font-size: 13px; background: #eff6ff; padding: 3px 8px; border-radius: 6px; display: inline-block; margin-right: 6px;">#${escapeHtml(p.protocolo || "-")}</span>
              <span style="background: #e0f2fe; color: #0369a1; padding: 3px 8px; border-radius: 6px; font-size: 12px; font-weight: 600; display: inline-block; margin-right: 6px;">${escapeHtml(p.segmento || "Geral")}</span>
              <span style="background: #fef3c7; color: #b45309; padding: 3px 8px; border-radius: 6px; font-size: 11px; font-weight: 700; display: inline-block;">PENDENTE</span>
            </div>
            <div style="font-size: 15px; font-weight: 700; color: #0f172a; margin-bottom: 4px;">${escapeHtml(p.empresa || "Empresa não informada")}</div>
            <div style="font-size: 13px; color: #64748b; margin-bottom: 10px;">
              👤 <strong>${escapeHtml(p.contato || "Contato")}</strong> &nbsp;•&nbsp; 📱 ${escapeHtml(p.celular || "-")}
            </div>
            <div style="background: #f8fafc; border-left: 3px solid #2563eb; padding: 10px 12px; border-radius: 4px; font-size: 13px; color: #334155; line-height: 1.5;">
              ${escapeHtml(p.problema || "Nenhum detalhe informado")}
            </div>
          </div>`
            )
            .join("")
        : `<div style="padding: 16px; text-align: center; color: #0f766e; font-size: 13px; font-weight: 600; background: #f0fdfa; border-radius: 10px; border: 1px solid #99f6e4;">✓ Nenhum orçamento pendente no momento! Todas as propostas foram respondidas.</div>`;

    const emailHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Relatório Diário - IT Trust Solutions</title></head>
<body style="margin:0;padding:16px 8px;background:#f1f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <div style="max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:linear-gradient(135deg,#0c2340,#1d4ed8);padding:24px 20px;color:#fff;">
      <h1 style="margin:0;font-size:20px;font-weight:800;">IT Trust Solutions</h1>
      <p style="margin:4px 0 0 0;opacity:0.92;font-size:13px;">Relatório Diário (08:00 e 16:00) • Saúde do Sistema e Propostas</p>
      <p style="margin:6px 0 0 0;opacity:0.78;font-size:11.5px;">Verificado em ${formatNowBRT()} (Horário de Brasília)</p>
    </div>
    <div style="padding:22px 20px;">
      <div style="margin-bottom:14px;"><span style="display:inline-block;font-size:16px;font-weight:800;color:#0c2340;padding-bottom:6px;border-bottom:2px solid #14b8a6;">Saúde do sistema</span></div>
      <div style="margin-bottom:20px;">${healthItems.map(renderHealthRow).join("")}</div>

      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;margin:18px 0 12px 0;">USO DO PLANO GRATUITO DO SUPABASE</div>
      ${renderUsageBar({ label: "Banco de dados", rightText: dbAvailable ? `${formatBytesToMB(dbBytes)} de 500 MB (${formatNumberPt(dbPct, 1)}%)` : "Ativar RPC SQL · limite 500 MB", percent: dbPct, unavailable: !dbAvailable })}
      ${renderUsageBar({ label: "Arquivos (Storage)", rightText: dbAvailable ? `${formatBytesToMB(storageBytes)} de 1 GB (${formatNumberPt(storagePct, 1)}%)` : "Ativar RPC SQL · limite 1 GB", percent: storagePct, unavailable: !dbAvailable })}

      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;margin:18px 0 12px 0;">USO E INDICADORES DO RESEND (PLANO GRATUITO)</div>
      ${renderUsageBar({ label: "Serviços Resend (API · Envio · SMTP)", rightText: resendCompTotal > 0 ? `${resendCompOp} de ${resendCompTotal} operacionais (${formatNumberPt(resendCompPct, 0)}%)` : "Não verificado", percent: resendCompPct, unavailable: resendCompTotal === 0, barColorOverride: resendCompPct === 100 ? "#14b8a6" : "#f59e0b" })}
      ${renderUsageBar({ label: "Envios hoje (cota diária)", rightText: resendQuota.available ? `${resendQuota.dailySent} de 100 e-mails (${formatNumberPt(resendDailyPct, 1)}%)` : `Limite 100/dia (${resendQuota.reason})`, percent: resendDailyPct, unavailable: !resendQuota.available })}
      ${renderUsageBar({ label: "Envios no mês (cota mensal)", rightText: resendQuota.available ? `${resendQuota.monthlySent} de 3.000 e-mails (${formatNumberPt(resendMonthlyPct, 1)}%)` : `Limite 3.000/mês (${resendQuota.reason})`, percent: resendMonthlyPct, unavailable: !resendQuota.available })}

      <div style="border-top:1px solid #e2e8f0;margin:20px 0;"></div>
      <div style="margin-bottom:12px;"><span style="display:inline-block;font-size:15px;font-weight:800;color:#0c2340;padding-bottom:5px;border-bottom:2px solid #2563eb;">Indicadores de propostas</span></div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:22px;">
        <tr>
          <td style="padding:12px;background:#eff6ff;border-radius:8px;text-align:center;border:1px solid #bfdbfe;width:32%;"><div style="font-size:24px;font-weight:800;color:#1d4ed8;">${rows.length}</div><div style="font-size:11px;color:#1e40af;font-weight:700;text-transform:uppercase;margin-top:4px;">Total</div></td>
          <td style="width:2%;"></td>
          <td style="padding:12px;background:#fff7ed;border-radius:8px;text-align:center;border:1px solid #fed7aa;width:32%;"><div style="font-size:24px;font-weight:800;color:#c2410c;">${pendentes.length}</div><div style="font-size:11px;color:#9a3412;font-weight:700;text-transform:uppercase;margin-top:4px;">Em Aberto</div></td>
          <td style="width:2%;"></td>
          <td style="padding:12px;background:#f0fdf4;border-radius:8px;text-align:center;border:1px solid #bbf7d0;width:32%;"><div style="font-size:24px;font-weight:800;color:#15803d;">${respondidos.length}</div><div style="font-size:11px;color:#166534;font-weight:700;text-transform:uppercase;margin-top:4px;">Respondidas</div></td>
        </tr>
      </table>

      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;margin-bottom:10px;">ORÇAMENTOS EM ABERTO (${pendentes.length})</div>
      ${listaOrcamentosHtml}

      <div style="border-top:1px solid #e2e8f0;margin:20px 0;"></div>
      <div style="margin-bottom:12px;"><span style="display:inline-block;font-size:15px;font-weight:800;color:#0c2340;padding-bottom:5px;border-bottom:2px solid #4f46e5;">Interesse no Sistema de Gestão</span></div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin-bottom:18px;">
        <tr>
          <td style="padding:12px;background:#eef2ff;border-radius:8px;text-align:center;border:1px solid #c7d2fe;width:32%;"><div style="font-size:24px;font-weight:800;color:#4338ca;">${erpRows.length}</div><div style="font-size:11px;color:#3730a3;font-weight:700;text-transform:uppercase;margin-top:4px;">Empresas</div></td>
          <td style="width:2%;"></td>
          <td style="padding:12px;background:#fff7ed;border-radius:8px;text-align:center;border:1px solid #fed7aa;width:32%;"><div style="font-size:24px;font-weight:800;color:#c2410c;">${erpPendentes.length}</div><div style="font-size:11px;color:#9a3412;font-weight:700;text-transform:uppercase;margin-top:4px;">Pendentes</div></td>
          <td style="width:2%;"></td>
          <td style="padding:12px;background:#f0fdf4;border-radius:8px;text-align:center;border:1px solid #bbf7d0;width:32%;"><div style="font-size:24px;font-weight:800;color:#15803d;">${erpContatados.length}</div><div style="font-size:11px;color:#166534;font-weight:700;text-transform:uppercase;margin-top:4px;">Contatadas</div></td>
        </tr>
      </table>
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#64748b;margin-bottom:10px;">EMPRESAS INTERESSADAS NO SISTEMA (${erpRows.length})</div>
      ${erpCardsHtml}

      <div style="margin-top:24px;padding-top:14px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;text-align:center;line-height:1.5;">
        Enviado automaticamente para <strong>${RECIPIENT_EMAIL}</strong> todos os dias às <strong>08:00 AM e 16:00</strong> (Horário de Brasília).<br>
        © ${new Date().getFullYear()} IT Trust Solutions.
      </div>
    </div>
  </div>
</body>
</html>`;

    if (RESEND_API_KEY) {
      const emailRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: "IT Trust Monitor <onboarding@resend.dev>",
          to: [RECIPIENT_EMAIL],
          subject: `[IT Trust Solutions] Relatório Diário • ${pendentes.length} Propostas | ${erpRows.length} Interesse(s) Gestão`,
          html: emailHtml,
        }),
      });
      const emailData = await emailRes.json();
      return new Response(JSON.stringify({ success: true, emailData }), {
        headers: { "Content-Type": "application/json" },
        status: 200,
      });
    }

    return new Response(JSON.stringify({ success: true, message: "Simulado (RESEND_API_KEY não informada)" }), {
      headers: { "Content-Type": "application/json" },
      status: 200,
    });
  } catch (error: any) {
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { "Content-Type": "application/json" },
      status: 500,
    });
  }
});
