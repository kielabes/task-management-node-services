const axios = require('axios');
const logger = require('../config/logger');

const laravel = axios.create({
  baseURL: process.env.LARAVEL_API_URL || 'http://localhost:8000/api',
  timeout: 5000,
});

let serviceToken = null;
let serviceTokenExpiresAt = 0;

/**
 * Scheduled jobs run without a logged-in user, so they authenticate as a
 * seeded service account (defaults to the admin test user) to call
 * Laravel endpoints that require auth:api. The token is cached in-memory
 * and refreshed shortly before it expires.
 */
async function getServiceToken() {
  if (serviceToken && Date.now() < serviceTokenExpiresAt) {
    return serviceToken;
  }

  const email = process.env.LARAVEL_SERVICE_EMAIL || 'admin@test.com';
  const password = process.env.LARAVEL_SERVICE_PASSWORD || 'password123';

  const { data } = await laravel.post('/auth/login', { email, password });

  serviceToken = data.token;
  // Refresh 60s before actual expiry as a safety margin.
  serviceTokenExpiresAt = Date.now() + Math.max((data.expires_in - 60) * 1000, 30000);

  return serviceToken;
}

/**
 * Calls a Laravel endpoint as the background service account.
 */
async function callAsService(method, path, data = undefined) {
  const token = await getServiceToken();

  return laravel.request({
    method,
    url: path,
    data,
    headers: { Authorization: `Bearer ${token}` },
  });
}

/**
 * Calls a Laravel endpoint forwarding the end user's own bearer token,
 * so Laravel's own authorization rules apply.
 */
async function callAsUser(method, path, userToken, data = undefined) {
  return laravel.request({
    method,
    url: path,
    data,
    headers: { Authorization: `Bearer ${userToken}` },
  });
}

/**
 * Calls a Laravel endpoint protected by the shared internal-service key
 * (e.g. the task archive endpoint).
 */
async function callInternal(method, path, data = undefined) {
  return laravel.request({
    method,
    url: path,
    data,
    headers: { 'X-Internal-Key': process.env.LARAVEL_INTERNAL_KEY },
  });
}

module.exports = { laravel, getServiceToken, callAsService, callAsUser, callInternal };
