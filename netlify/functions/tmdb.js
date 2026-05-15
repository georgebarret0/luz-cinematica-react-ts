const TMDB_BASE_URL = 'https://api.themoviedb.org/3'

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: corsHeaders(),
    }
  }

  const token = process.env.TMDB_TOKEN || process.env.VITE_TMDB_TOKEN
  const apiKey = process.env.TMDB_API_KEY || process.env.VITE_TMDB_API_KEY
  const query = event.queryStringParameters || {}
  const path = query.path

  if (!path || !/^\/[a-zA-Z0-9/_-]+$/.test(path)) {
    return jsonResponse(400, { error: 'Invalid TMDb path' })
  }

  if (!token && !apiKey) {
    return jsonResponse(500, { error: 'TMDb credentials are not configured' })
  }

  const params = new URLSearchParams({
    language: query.language || 'pt-BR',
    include_adult: query.include_adult || 'false',
  })

  Object.entries(query).forEach(([key, value]) => {
    if (key !== 'path' && value) {
      params.set(key, value)
    }
  })

  if (!token && apiKey) {
    params.set('api_key', apiKey)
  }

  const response = await fetch(`${TMDB_BASE_URL}${path}?${params.toString()}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  })
  const body = await response.text()

  return {
    statusCode: response.status,
    headers: {
      ...corsHeaders(),
      'content-type': response.headers.get('content-type') || 'application/json; charset=utf-8',
      'cache-control': response.ok ? 'public, max-age=300' : 'no-store',
    },
    body,
  }
}

function jsonResponse(statusCode, payload) {
  return {
    statusCode,
    headers: {
      ...corsHeaders(),
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
    },
    body: JSON.stringify(payload),
  }
}

function corsHeaders() {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'content-type',
  }
}
