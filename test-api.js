const http = require('http');

function post(path, body, token) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body || {});
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': data.length,
        ...(token ? { Authorization: 'Bearer ' + token } : {})
      }
    };
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.write(data);
    req.end();
  });
}

function get(path, token) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: 'GET',
      headers: { ...(token ? { Authorization: 'Bearer ' + token } : {}) }
    };
    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

async function test() {
  try {
    // Register new user
    const reg = await post('/api/auth/register', {
      username: 'testuser3',
      email: 'test3@test.com',
      password: 'password123'
    });
    console.log('REGISTER status:', reg.status);
    console.log('REGISTER body:', reg.body);

    // Login as new user
    const login = await post('/api/auth/login', { username: 'testuser3', password: 'password123' });
    console.log('LOGIN status:', login.status);
    const loginData = JSON.parse(login.body);
    console.log('LOGIN token:', loginData.token ? loginData.token.substring(0, 30) + '...' : 'none');
    const token = loginData.token;

    // Create community
    const create = await post('/api/communities', {
      name: 'it',
      title: 'IT and technology',
      description: 'Community about programming and IT',
      rules: '1. No spam.\n2. Be polite.'
    }, token);
    console.log('CREATE COMMUNITY status:', create.status);
    console.log('CREATE COMMUNITY body:', create.body);

    // List communities
    const list = await get('/api/communities', token);
    console.log('COMMUNITIES LIST:', list.body);

    // Subscribe to community id=2
    const sub = await post('/api/communities/2/subscribe', null, token);
    console.log('SUBSCRIBE status:', sub.status);
    console.log('SUBSCRIBE body:', sub.body);

    // Subscribe again (unsubscribe)
    const sub2 = await post('/api/communities/2/subscribe', null, token);
    console.log('UNSUBSCRIBE status:', sub2.status);
    console.log('UNSUBSCRIBE body:', sub2.body);
  } catch (e) {
    console.error('Error:', e.message);
  }
}

test();
