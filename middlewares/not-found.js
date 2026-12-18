function isApiRequest(req) {
  const url = req.originalUrl || '';
  return url === '/api' || url.startsWith('/api/') || url.startsWith('/api?');
}

export function notFoundHandler(req, res) {
  const message = `The requested resource "${req.originalUrl}" was not found.`;

  if (isApiRequest(req)) {
    return res.status(404).json({
      error: 'NotFound',
      message,
    });
  }

  return res.status(404).render('error', {
    pageTitle: '404 - Page Not Found',
    activeNav: '',
    statusCode: 404,
    errorTitle: 'Page Not Found',
    message,
    errors: {},
  });
}