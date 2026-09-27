import { createClientFromRequest } from 'npm:@base44/sdk@0.8.40';
import { isPremium } from '../../shared/premium.ts';

const HEADERS = [
  "Item", "Lender", "Borrower", "Status", "Loan Date", "Due Date",
  "Return Date", "Tag", "Condition Out", "Condition In", "Tracker",
  "Lease", "Lease Amount", "Notes"
];
const ACTIVE_SHEET = "Active Loans";
const HISTORY_SHEET = "Loan History";
const ACTIVE_STATUSES = ["active", "return_pending", "requested_back", "overdue"];
const HISTORY_STATUSES = ["returned", "lost", "stolen"];

function rowFromLoan(l) {
  return [
    l.item_name || "",
    l.lender_name || l.lender_email || "",
    l.borrower_name || l.borrower_email || "",
    l.status || "",
    l.loan_date || "",
    l.due_date || "",
    l.return_date || "",
    l.tag || "",
    l.condition_at_loan || "",
    l.condition_at_return || "",
    l.tracker_type || "",
    l.is_lease ? "Yes" : "No",
    l.lease_amount != null ? String(l.lease_amount) : "",
    l.notes || "",
  ];
}

async function sheetsToken(base44) {
  const { accessToken } = await base44.asServiceRole.connectors.getConnection("googlesheets");
  if (!accessToken) throw new Error("Google Sheets not connected");
  return accessToken;
}

async function sheetsApi(token, path, init = {}) {
  const res = await fetch(`https://sheets.googleapis.com/v4/spreadsheets${path}`, {
    ...init,
    headers: {
      "Authorization": `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Sheets API ${res.status}: ${text}`);
  }
  return res.status === 204 ? null : res.json();
}

function range(sheetName, cell) {
  return `${encodeURIComponent(sheetName)}!${cell}`;
}

async function createSpreadsheet(token, title) {
  return sheetsApi(token, "", {
    method: "POST",
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: ACTIVE_SHEET } },
        { properties: { title: HISTORY_SHEET } },
      ],
    }),
  });
}

async function writeSheet(token, spreadsheetId, sheetName, rows) {
  await sheetsApi(token, `/${spreadsheetId}/values/${range(sheetName, "A:Z")}:clear`, {
    method: "POST",
    body: JSON.stringify({}),
  });
  const values = [HEADERS, ...rows];
  await sheetsApi(token, `/${spreadsheetId}/values/${range(sheetName, "A1")}?valueInputOption=RAW`, {
    method: "PUT",
    body: JSON.stringify({ values }),
  });
}

async function appendRow(token, spreadsheetId, sheetName, row) {
  await sheetsApi(token, `/${spreadsheetId}/values/${range(sheetName, "A:Z")}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values: [row] }),
  });
}

// Append a completed loan to every party's configured sheet (automation mode).
async function handleAppend(base44, loan) {
  if (!loan || !loan.lender_email) return { skipped: true };
  const token = await sheetsToken(base44);
  const parties = [loan.lender_email, loan.borrower_email].filter(Boolean);
  const allCfg = await base44.asServiceRole.entities.SheetExportConfig.list();
  const configs = allCfg.filter((c) => parties.includes(c.user_email));
  let appended = 0;
  for (const cfg of configs) {
    try {
      await appendRow(token, cfg.spreadsheet_id, cfg.history_sheet || HISTORY_SHEET, rowFromLoan(loan));
      appended++;
    } catch (_e) { /* skip a failed sheet */ }
  }
  return { appended };
}

// Full export of the current admin's own loans (manual mode).
async function handleExport(base44, user) {
  const email = user.email;
  const allLoans = await base44.asServiceRole.entities.LoanItem.list("-created_date", 500);
  const mine = allLoans.filter((l) => l.lender_email === email || l.borrower_email === email);
  const activeRows = mine.filter((l) => ACTIVE_STATUSES.includes(l.status)).map(rowFromLoan);
  const historyRows = mine.filter((l) => HISTORY_STATUSES.includes(l.status)).map(rowFromLoan);

  const token = await sheetsToken(base44);
  const allCfg = await base44.asServiceRole.entities.SheetExportConfig.list();
  let cfg = allCfg.find((c) => c.user_email === email);

  let spreadsheetId;
  let spreadsheetUrl;
  if (cfg && cfg.spreadsheet_id) {
    spreadsheetId = cfg.spreadsheet_id;
    spreadsheetUrl = cfg.spreadsheet_url;
  } else {
    const created = await createSpreadsheet(token, `Cloud Klepto — ${user.full_name || email}`);
    spreadsheetId = created.spreadsheetId;
    spreadsheetUrl = created.spreadsheetUrl;
  }

  await writeSheet(token, spreadsheetId, cfg?.active_sheet || ACTIVE_SHEET, activeRows);
  await writeSheet(token, spreadsheetId, cfg?.history_sheet || HISTORY_SHEET, historyRows);

  if (cfg) {
    cfg = await base44.asServiceRole.entities.SheetExportConfig.update(cfg.id, {
      spreadsheet_id: spreadsheetId,
      spreadsheet_url: spreadsheetUrl,
    });
  } else {
    cfg = await base44.asServiceRole.entities.SheetExportConfig.create({
      user_email: email,
      spreadsheet_id: spreadsheetId,
      spreadsheet_url: spreadsheetUrl,
      active_sheet: ACTIVE_SHEET,
      history_sheet: HISTORY_SHEET,
    });
  }

  return {
    spreadsheet_url: spreadsheetUrl,
    active_count: activeRows.length,
    history_count: historyRows.length,
  };
}

Deno.serve(async (req) => {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));

    // Entity automation payload: { event, data, old_data, changed_fields, args }
    // Only the platform automation may use this branch: it injects function_args
    // (body.args) with the pre-shared secret. Ignore any client-supplied `data`
    // and fetch the loan authoritatively by id to prevent arbitrary row injection.
    if (body && body.event) {
      if (body.args?.secret !== Deno.env.get('AUTOMATION_SECRET')) {
        return Response.json({ error: "Unauthorized" }, { status: 401 });
      }
      let loan = null;
      if (body.event.entity_id) {
        loan = await base44.asServiceRole.entities.LoanItem.get(body.event.entity_id);
      }
      const result = await handleAppend(base44, loan);
      return Response.json(result);
    }

    const action = body.action;

    if (action === "export") {
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
      const userIsPremium = user.role === "admin" || await isPremium(base44, user.email);
      if (!userIsPremium) {
        return Response.json({
          error: "upgrade_required",
          message: "Google Sheets export is a Cloud Klepto Premium feature.",
        }, { status: 402 });
      }
      const result = await handleExport(base44, user);
      return Response.json(result);
    }

    if (action === "status") {
      const user = await base44.auth.me();
      if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });
      const allCfg = await base44.asServiceRole.entities.SheetExportConfig.list();
      const cfg = allCfg.find((c) => c.user_email === user.email);
      return Response.json({ configured: !!cfg, spreadsheet_url: cfg?.spreadsheet_url || null });
    }

    return Response.json({ error: "Unknown action" }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
});