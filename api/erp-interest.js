// Vercel Serverless Function: POST /api/erp-interest
// 1. Valida os dados de interesse no Sistema de Gestão IT Trust
// 2. Armazena na tabela public.interesse_sistema_gestao (Supabase)
// 3. Dispara e-mail automático personalizado ao cliente via Resend

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://kcyxgolqpxyxalxoxvwp.supabase.co';
const SUPABASE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_ANON_KEY ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtjeXhnb2xxcHh5eGFseG94dndwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzgyOTMwMjQsImV4cCI6MjA5Mzg2OTAyNH0.aiSoFiffjrx2WOW-7D6cpPxwmW1iVW-sNLY5wxkkH1E';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function isValidCNPJ(cnpjStr) {
  const digits = String(cnpjStr || '').replace(/\D/g, '');
  if (digits.length !== 14 || /^(\d)\1{13}$/.test(digits)) return false;
  const calc = (base, weights) => {
    let sum = 0;
    for (let i = 0; i < weights.length; i++) sum += parseInt(base[i], 10) * weights[i];
    const rem = sum % 11;
    return rem < 2 ? 0 : 11 - rem;
  };
  return (
    calc(digits.slice(0, 12), [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === parseInt(digits[12], 10) &&
    calc(digits.slice(0, 13), [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]) === parseInt(digits[13], 10)
  );
}

function isValidBrazilianMobile(phoneStr) {
  const digits = String(phoneStr || '').replace(/\D/g, '');
  if (digits.length !== 11) return false;
  const ddd = parseInt(digits.slice(0, 2), 10);
  if (ddd < 11 || ddd > 99) return false;
  if (digits[2] !== '9') return false;
  if (/^(\d)\1{8}$/.test(digits.slice(2))) return false;
  return true;
}

function isValidEmail(emailStr) {
  const cleaned = String(emailStr || '').trim();
  return cleaned.length >= 5 && cleaned.length <= 150 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleaned);
}

function buildClientConfirmationEmail(data) {
  const firstName = String(data.contato || 'Gestor').trim().split(/\s+/)[0];
  const modulosHtml = (data.modulos_interesse || [])
    .map(
      (mod) => `
        <li style="margin-bottom: 6px; color: #334155; font-size: 13.5px; line-height: 1.45;">
          <span style="color: #2563eb; font-weight: 700; margin-right: 6px;">✓</span>${escapeHtml(mod)}
        </li>
      `
    )
    .join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Recebemos seu interesse — Sistema de Gestão IT Trust</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f1f5f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;">
  <div style="width: 100%; background-color: #f1f5f9; padding: 20px 10px;">
    <div style="max-width: 600px; margin: 0 auto; background: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0;">

      <!-- Header -->
      <div style="background: linear-gradient(135deg, #0f172a, #2563eb); padding: 28px 24px; color: #ffffff;">
        <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; opacity: 0.85; margin-bottom: 6px;">
          IT Trust Solutions • Sistema de Gestão
        </div>
        <h1 style="margin: 0; font-size: 22px; font-weight: 800; letter-spacing: -0.02em;">
          Recebemos seu interesse, ${escapeHtml(firstName)}!
        </h1>
        <p style="margin: 8px 0 0 0; font-size: 13.5px; opacity: 0.92;">
          Protocolo de atendimento: <strong>${escapeHtml(data.protocolo)}</strong>
        </p>
      </div>

      <!-- Body -->
      <div style="padding: 26px 24px; color: #334155;">
        <p style="margin: 0 0 14px 0; font-size: 15px; line-height: 1.6; color: #0f172a;">
          Olá, <strong>${escapeHtml(data.contato)}</strong>!
        </p>

        <p style="margin: 0 0 16px 0; font-size: 14.5px; line-height: 1.65;">
          Agradecemos por demonstrar interesse no <strong>Sistema de Gestão da IT Trust Solutions</strong> para a empresa
          <strong>${escapeHtml(data.empresa)}</strong>.
        </p>

        <!-- Destaque principal solicitado -->
        <div style="background: #eff6ff; border: 1px solid #bfdbfe; border-left: 4px solid #2563eb; border-radius: 8px; padding: 16px 18px; margin: 20px 0;">
          <div style="font-size: 14.5px; font-weight: 700; color: #1e3a8a; margin-bottom: 6px;">
            Próximos passos para o seu acesso
          </div>
          <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #1e40af;">
            Nossa equipe técnica já recebeu o perfil da sua operação e está preparando o ambiente ideal para os módulos escolhidos.
            <strong>Dentro de alguns dias você receberá neste e-mail todas as informações para acesso ao sistema.</strong>
          </p>
        </div>

        <!-- Resumo do cadastro -->
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 16px 18px; margin-bottom: 20px;">
          <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-bottom: 10px;">
            Resumo do seu cadastro
          </div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse; font-size: 13.5px; color: #334155;">
            <tr>
              <td style="padding: 4px 0; color: #64748b; width: 42%;">Empresa:</td>
              <td style="padding: 4px 0; font-weight: 600; color: #0f172a;">${escapeHtml(data.empresa)}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">CNPJ:</td>
              <td style="padding: 4px 0; font-weight: 600; color: #0f172a;">${escapeHtml(data.cnpj)}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">WhatsApp:</td>
              <td style="padding: 4px 0; font-weight: 600; color: #0f172a;">${escapeHtml(data.celular)}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Ramo de atividade:</td>
              <td style="padding: 4px 0; font-weight: 600; color: #0f172a;">${escapeHtml(data.ramo_atividade)}</td>
            </tr>
            <tr>
              <td style="padding: 4px 0; color: #64748b;">Usuários previstos:</td>
              <td style="padding: 4px 0; font-weight: 600; color: #0f172a;">${escapeHtml(data.qtd_funcionarios)} funcionário(s)</td>
            </tr>
          </table>

          <div style="margin-top: 12px; padding-top: 12px; border-top: 1px solid #e2e8f0;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #64748b; margin-bottom: 8px;">
              Módulos selecionados
            </div>
            <ul style="list-style: none; padding: 0; margin: 0;">
              ${modulosHtml}
            </ul>
          </div>
        </div>

        <p style="margin: 0 0 18px 0; font-size: 13.5px; line-height: 1.6; color: #475569;">
          Caso queira adiantar alguma dúvida ou conversar com um especialista antes do envio do acesso, fale conosco diretamente pelo WhatsApp:
        </p>

        <div style="text-align: center; margin: 20px 0;">
          <a href="https://wa.me/5511920900742" style="display: inline-block; background: linear-gradient(135deg, #2563eb, #4f46e5); color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 8px;">
            Falar no WhatsApp • (11) 92090-0742
          </a>
        </div>

        <!-- Rodapé -->
        <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 11.5px; color: #94a3b8; text-align: center; line-height: 1.6;">
          <strong style="color: #64748b;">IT Trust Solutions</strong><br>
          Av. Paulista, 1106 - Bela Vista • São Paulo - SP, 01310-914<br>
          <a href="https://www.ittrust.com.br" style="color: #2563eb; text-decoration: none;">www.ittrust.com.br</a> • contato@ittrust.com.br
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (req.method !== 'POST') {
    res.statusCode = 405;
    res.end(JSON.stringify({ error: 'Método não permitido. Use POST.' }));
    return;
  }

  let body = req.body;
  if (!body || typeof body === 'string') {
    try {
      body = body ? JSON.parse(body) : {};
    } catch {
      res.statusCode = 400;
      res.end(JSON.stringify({ error: 'Payload JSON inválido.' }));
      return;
    }
  }

  const empresa = String(body.empresa || '').trim();
  const cnpj = String(body.cnpj || '').trim();
  const contato = String(body.contato || '').trim();
  const email_contato = String(body.email_contato || '').trim().toLowerCase();
  const celular = String(body.celular || '').trim();
  const ramo_atividade = String(body.ramo_atividade || '').trim();
  const utiliza_sistema = Boolean(body.utiliza_sistema);
  const sistema_atual = utiliza_sistema ? String(body.sistema_atual || '').trim() : null;
  const modulos_interesse = Array.isArray(body.modulos_interesse)
    ? body.modulos_interesse.map((m) => String(m).trim()).filter(Boolean)
    : [];
  const qtd_funcionarios = Number(body.qtd_funcionarios);
  const aceita_comunicacoes = Boolean(body.aceita_comunicacoes);

  // Consistência server-side
  if (empresa.length < 2) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Nome da empresa inválido.' }));
    return;
  }
  if (!isValidCNPJ(cnpj)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'CNPJ inválido.' }));
    return;
  }
  if (contato.length < 3) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Nome do contato inválido.' }));
    return;
  }
  if (!isValidEmail(email_contato)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'E-mail de contato inválido.' }));
    return;
  }
  if (!isValidBrazilianMobile(celular)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'WhatsApp inválido.' }));
    return;
  }
  if (ramo_atividade.length < 2) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Ramo de atividade inválido.' }));
    return;
  }
  if (utiliza_sistema && (!sistema_atual || sistema_atual.length < 2)) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Informe qual sistema é utilizado atualmente.' }));
    return;
  }
  if (modulos_interesse.length === 0) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Selecione pelo menos 1 módulo de interesse.' }));
    return;
  }
  if (!Number.isInteger(qtd_funcionarios) || qtd_funcionarios < 1 || qtd_funcionarios > 100000) {
    res.statusCode = 400;
    res.end(JSON.stringify({ error: 'Quantidade de funcionários inválida.' }));
    return;
  }

  const now = new Date();
  const ano = now.getFullYear();
  const mes = String(now.getMonth() + 1).padStart(2, '0');
  const randomId = Math.floor(1000 + Math.random() * 9000);
  const protocolo = body.protocolo || `ERP-${ano}${mes}-${randomId}`;

  const payload = {
    empresa,
    cnpj,
    contato,
    email_contato,
    celular,
    ramo_atividade,
    utiliza_sistema,
    sistema_atual,
    modulos_interesse,
    qtd_funcionarios,
    aceita_comunicacoes,
    protocolo,
  };

  // 1. Salvar no Supabase
  try {
    const sbRes = await fetch(`${SUPABASE_URL}/rest/v1/interesse_sistema_gestao?apikey=${SUPABASE_KEY}`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    });

    if (!sbRes.ok) {
      const errBody = await sbRes.json().catch(() => ({}));
      if (sbRes.status === 404 || errBody.code === 'PGRST205') {
        res.statusCode = 500;
        res.end(
          JSON.stringify({
            error:
              'Tabela "interesse_sistema_gestao" ainda não criada no Supabase. Execute a migration SQL 20261217_create_interesse_sistema_gestao.sql no SQL Editor do Supabase.',
          })
        );
        return;
      }
      res.statusCode = 500;
      res.end(JSON.stringify({ error: errBody.message || `Erro Supabase (${sbRes.status})` }));
      return;
    }
  } catch (err) {
    res.statusCode = 502;
    res.end(JSON.stringify({ error: `Falha ao conectar ao Supabase: ${err.message}` }));
    return;
  }

  // 2. Enviar e-mail automático personalizado ao cliente via Resend
  const resendApiKey = process.env.RESEND_API_KEY;
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'IT Trust Solutions <onboarding@resend.dev>';
  const emailHtml = buildClientConfirmationEmail(payload);

  let emailSent = false;
  let emailId = null;
  let emailWarning = null;

  if (!resendApiKey) {
    emailWarning = 'RESEND_API_KEY não configurada no ambiente do servidor.';
  } else {
    try {
      const mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [email_contato],
          reply_to: 'contato@ittrust.com.br',
          subject: `Recebemos seu interesse no Sistema de Gestão IT Trust • Protocolo ${protocolo}`,
          html: emailHtml,
        }),
      });
      const mailJson = await mailRes.json().catch(() => ({}));
      if (mailRes.ok) {
        emailSent = true;
        emailId = mailJson.id || null;
      } else {
        emailWarning =
          mailJson.message ||
          `Resend retornou HTTP ${mailRes.status}. Verifique se o domínio ittrust.com.br está verificado no Resend para envios a clientes externos.`;
      }
    } catch (err) {
      emailWarning = `Falha ao enviar e-mail via Resend: ${err.message}`;
    }
  }

  res.statusCode = 200;
  res.end(
    JSON.stringify({
      success: true,
      protocolo,
      emailSent,
      emailId,
      emailWarning,
    })
  );
}

module.exports = handler;
module.exports.buildClientConfirmationEmail = buildClientConfirmationEmail;
