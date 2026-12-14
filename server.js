import http from 'node:http';
import { calculateTicketPrice } from './lib/calculator.js';
import { validateTicketInput } from './lib/validate.js';
import { appendCalculation, clearHistory, getHistory } from './lib/storage.js';
import {
  PayloadTooLargeError,
  parseQuery,
  sendHtml,
  sendJson,
  sendText,
} from './lib/http-utils.js';

const PORT = Number(process.env.PORT) || 3000;

function escapeCsvCell(value) {
  const str = value === undefined || value === null ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replaceAll('"', '""')}"`;
  }
  return str;
}

function buildHistoryCsv(records) {
  const headers = [
    'id',
    'createdAt',
    'basePrice',
    'quantity',
    'buyerType',
    'daysBeforeEvent',
    'discountedUnitPrice',
    'pricePerTicket',
    'subtotalBeforeFee',
    'serviceFee',
    'totalDiscountPercent',
    'discountsApplied',
    'total',
    'category',
  ];

  const rows = records.map((record) => {
    const { id, createdAt, input, result } = record;
    const discountCodes = Array.isArray(result.discountsApplied)
      ? result.discountsApplied.map((d) => d.code).join(';')
      : '';

    return [
      id,
      createdAt,
      input.basePrice,
      input.quantity,
      input.buyerType,
      input.daysBeforeEvent,
      result.discountedUnitPrice,
      result.pricePerTicket,
      result.subtotalBeforeFee,
      result.serviceFee,
      result.totalDiscountPercent,
      discountCodes,
      result.total,
      result.category,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\r\n');
}

function parseHistoryLimit(searchParams) {
  if (!searchParams.has('limit')) {
    return { ok: true, value: 20 };
  }

  const rawLimit = searchParams.get('limit').trim();
  if (rawLimit === '') {
    return { ok: false, error: 'Limit query parameter cannot be empty.' };
  }

  const parsedLimit = Number(rawLimit);
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1 || parsedLimit > 100) {
    return { ok: false, error: 'Limit must be an integer between 1 and 100.' };
  }

  return { ok: true, value: parsedLimit };
}

function renderFallbackStatusHtml(statusCode, title, message) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${statusCode} ${title}</title>
</head>
<body>
  <h1>${statusCode} ${title}</h1>
  <p>${message}</p>
  <footer>Yerassyl Irangait — Student ID: 251743</footer>
</body>
</html>`;
}

// Route handlers
async function handleApiCalculate(req, res, { query }) {
  const validation = validateTicketInput(query);
  if (!validation.ok) {
    sendJson(res, 400, {
      error: 'ValidationError',
      details: validation.errors,
    });
    return;
  }

  const result = calculateTicketPrice(validation.values);
  const savedRecord = await appendCalculation({
    input: validation.values,
    result,
  });

  sendJson(res, 200, {
    id: savedRecord.id,
    input: savedRecord.input,
    result: savedRecord.result,
    calculatedAt: savedRecord.createdAt,
  });
}

async function handleApiGetHistory(req, res, { searchParams }) {
  const limitCheck = parseHistoryLimit(searchParams);
  if (!limitCheck.ok) {
    sendJson(res, 400, {
      error: 'ValidationError',
      details: { limit: limitCheck.error },
    });
    return;
  }

  const records = await getHistory(limitCheck.value);
  sendJson(res, 200, records);
}

async function handleApiDeleteHistory(req, res) {
  await clearHistory();
  res.writeHead(204);
  res.end();
}

async function handleApiExportCsv(req, res) {
  const records = await getHistory(Number.MAX_SAFE_INTEGER);
  const csvContent = buildHistoryCsv(records);

  sendText(res, 200, csvContent, 'text/csv; charset=utf-8', {
    'Content-Disposition': 'attachment; filename="history.csv"',
  });
}

// Centralized Map router: "METHOD /path" -> handler
const routes = new Map([
  ['GET /api/calculate', handleApiCalculate],
  ['GET /api/history', handleApiGetHistory],
  ['DELETE /api/history', handleApiDeleteHistory],
  ['GET /api/history.csv', handleApiExportCsv],
]);

function getAllowedMethodsForPath(pathname) {
  const methods = [];
  for (const routeKey of routes.keys()) {
    const [method, path] = routeKey.split(' ');
    if (path === pathname) {
      methods.push(method);
    }
  }
  return methods;
}

const server = http.createServer(async (req, res) => {
  const startNs = process.hrtime.bigint();
  const timestamp = new Date().toISOString();

  res.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1_000_000;
    console.log(
      `${timestamp} ${req.method} ${req.url} ${res.statusCode} ${durationMs.toFixed(1)}ms`,
    );
  });

  const method = (req.method || 'GET').toUpperCase();
  const parsed = parseQuery(req.url || '/');
  const { pathname } = parsed;
  const isApiRequest = pathname.startsWith('/api/');

  try {
    const handler = routes.get(`${method} ${pathname}`);

    if (handler) {
      await handler(req, res, parsed);
      return;
    }

    const allowedMethods = getAllowedMethodsForPath(pathname);
    if (allowedMethods.length > 0) {
      const allowHeader = allowedMethods.join(', ');
      if (isApiRequest) {
        sendJson(
          res,
          405,
          {
            error: 'MethodNotAllowed',
            message: `Method ${method} is not allowed for ${pathname}.`,
            allow: allowedMethods,
          },
          { Allow: allowHeader },
        );
      } else {
        sendHtml(
          res,
          405,
          renderFallbackStatusHtml(
            405,
            'Method Not Allowed',
            `Method ${method} is not allowed for this resource.`,
          ),
          { Allow: allowHeader },
        );
      }
      return;
    }

    if (isApiRequest) {
      sendJson(res, 404, {
        error: 'NotFound',
        message: `Endpoint ${method} ${pathname} does not exist.`,
      });
    } else {
      sendHtml(
        res,
        404,
        renderFallbackStatusHtml(404, 'Not Found', `The requested path ${pathname} was not found.`),
      );
    }
  } catch (err) {
    if (err instanceof PayloadTooLargeError || err?.statusCode === 413) {
      if (isApiRequest) {
        sendJson(res, 413, {
          error: 'PayloadTooLarge',
          message: 'Request body exceeds the 10 KB limit.',
        });
      } else {
        sendHtml(
          res,
          413,
          renderFallbackStatusHtml(413, 'Payload Too Large', 'Request body exceeds the 10 KB limit.'),
        );
      }
      return;
    }

    console.error('[Server Error]', err);
    if (isApiRequest) {
      sendJson(res, 500, {
        error: 'InternalServerError',
        message: 'An unexpected server error occurred.',
      });
    } else {
      sendHtml(
        res,
        500,
        renderFallbackStatusHtml(
          500,
          'Internal Server Error',
          'An unexpected server error occurred.',
        ),
      );
    }
  }
});

server.listen(PORT, () => {
  console.log(`Server listening on http://localhost:${PORT}`);
});