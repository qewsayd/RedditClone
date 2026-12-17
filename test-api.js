// Запуск: node test-api.js. Все запросы направлены во временный экземпляр API.
const assert = require('node:assert/strict');
const { spawn, execFileSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdtempSync, existsSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve, dirname, basename } = require('node:path');
const { once } = require('node:events');

const dir = mkdtempSync(join(tmpdir(), 'RedditClone-test-'));
const database = join(dir, 'test.db');
const dll = process.env.REDDIT_API_DLL
  ? resolve(process.env.REDDIT_API_DLL)
  : join(dir, 'build', 'bin', 'RedditClone.API', 'release', 'RedditClone.API.dll');
const secret = randomBytes(48).toString('base64');
const password = randomBytes(16).toString('hex');
let server, origin, checks = 0;

async function start() {
  let log = '';
  server = spawn('dotnet', [dll, '--urls', 'http://127.0.0.1:0'], {
    cwd: dir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: {
      ...process.env, ASPNETCORE_ENVIRONMENT: 'Development', Jwt__Key: secret,
      ConnectionStrings__Default: 'Data Source=' + database,
      Logging__LogLevel__Default: 'Warning', 'Logging__LogLevel__Microsoft.Hosting.Lifetime': 'Information'
    }
  });
  return new Promise((done, reject) => {
    const timer = setTimeout(() => reject(Error('Тестовый API не запустился. ' + log.slice(-900))), 30000);
    server.on('error', reject);
    server.on('exit', () => {
      clearTimeout(timer);
      reject(Error('Тестовый API завершился. ' + log.slice(-900)));
    });
    server.stderr.on('data', chunk => { log += chunk; });
    server.stdout.on('data', chunk => {
      log += chunk;
      const match = log.match(/Now listening on: (http:\/\/127\.0\.0\.1:\d+)/);
      if (match && existsSync(database)) {
        clearTimeout(timer);
        origin = match[1];
        done();
      }
    });
  });
}

async function stop() {
  if (!server || server.exitCode != null || server.signalCode != null) return;
  const closed = once(server, 'exit');
  server.kill();
  await closed;
}

async function request(path, user = null, body = undefined, status = 200, method = body === undefined ? 'GET' : 'POST') {
  const multipart = body instanceof FormData;
  const response = await fetch(origin + '/api/' + path, {
    method, signal: AbortSignal.timeout(12000),
    headers: {
      ...(!multipart && { 'Content-Type': 'application/json' }),
      ...(user ? { Authorization: 'Bearer ' + user.token } : {})
    },
    body: multipart ? body : JSON.stringify(body)
  });
  const result = await response.text();
  checks++;
  assert.equal(response.status, status, method + ' ' + path + ', HTTP ' + response.status +
    ', ожидался ' + status + '. ' + (response.ok ? '' : result.slice(0, 170)));
  assert.doesNotMatch(result, /"(passwordHash|email)"\s*:/i);
  if (response.ok && result) return JSON.parse(result);
}
const put = (path, user, params, status) => request(path, user, params, status, 'PUT');
const remove = (path, user, status) => request(path, user, undefined, status, 'DELETE');
const ids = items => items.map(x => x.id);

async function checkUpdates(write) {
  const stream = await fetch(origin + '/api/updates', { signal: AbortSignal.timeout(12000) });
  assert.equal(stream.status, 200);
  assert.match(stream.headers.get('content-type'), /^text\/event-stream/);
  const reader = stream.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  async function waitFor(value) {
    while (!buffer.includes('data: ' + value + '\n\n')) {
      const chunk = await reader.read();
      assert(!chunk.done, 'Соединение с обновлениями закрылось раньше времени');
      buffer += decoder.decode(chunk.value, { stream: true });
    }
  }
  try {
    await waitFor('connected');
    const result = await write();
    await waitFor('changed');
    checks++;
    return result;
  } finally { await reader.cancel(); }
}

async function account(username) {
  const email = username + '@example.com';
  await request('auth/register', null, { username, email, password });
  return request('auth/login', null, { username, password });
}

function upload(payload, ...files) {
  const form = new FormData();
  form.append('payload', JSON.stringify(payload));
  files.forEach((file, i) => form.append('files', file, 'photo-' + i + '.png'));
  return form;
}

async function checkImage(url, status) {
  assert.match(url, /^\/api\/images\//);
  const response = await fetch(origin + url);
  checks++;
  assert.equal(response.status, status);
  if (status === 200) assert.equal(response.headers.get('content-type'), 'image/png');
  await response.arrayBuffer();
}

async function checkGallery(communityId, author, guest, moderator, sample) {
  const file = new Blob([Buffer.from(sample.split(',')[1], 'base64')], { type: 'image/png' });
  const link = 'https://example.com/image.jpg';
  const fields = { title: 'Галерея', communityId };
  const body = { ...fields, imageUrls: ['upload', link, 'upload'] };
  await request('posts', author, upload(body, file), 400);
  await request('posts', author, upload(body, file, new Blob(['text'], { type: 'image/png' })), 400);
  await request('posts', author, upload(body, file, new Blob([file, Buffer.alloc(5 * 1024 * 1024)], { type: 'image/png' })), 400);
  await request('posts', author, { ...fields, imageUrls: Array(11).fill(sample) }, 400);
  await request('posts', author, { ...fields, imageUrls: [null] }, 400);
  assert.deepEqual(await request('posts?q=' + encodeURIComponent(fields.title)), []);
  const post = await request('posts', author, upload(body, file, file));
  const [first, external, last] = post.imageUrls;
  assert.equal(post.imageUrl, first);
  assert.equal(external, link);
  assert.notEqual(first, last);
  await checkImage(first, 200);
  await checkImage(last, 200);
  const path = 'posts/' + post.id;
  assert.deepEqual((await request('posts?limit=1'))[0].imageUrls, post.imageUrls);
  await put(path, guest, { ...fields, imageUrls: [] }, 403);
  await request('posts', author, { ...fields, imageUrls: [first] }, 400);
  await put(path, author, { ...fields, imageUrls: [first, first] }, 400);
  assert.deepEqual((await put(path, author, { ...fields, imageUrl: first })).imageUrls, post.imageUrls);
  const edit = await put(path, author, upload({ ...fields, imageUrls: [last, 'upload'] }, file));
  assert.equal(edit.imageUrl, last);
  assert.equal(edit.imageUrls[0], last);
  await checkImage(first, 404);
  await checkImage(edit.imageUrls[1], 200);
  assert.deepEqual((await put(path, author, fields)).imageUrls, edit.imageUrls);

  const params = { postId: post.id, content: 'Два снимка', imageUrls: ['upload', 'upload'] };
  await request('comments', guest, { ...params, imageUrls: [last] }, 400);
  await request('comments', guest, { ...params, imageUrls: Array(6).fill(sample) }, 400);
  await request('comments', guest, { ...params, content: ' ', imageUrls: [sample] }, 400);
  const root = await request('comments', guest, upload(params, file, file));
  const commentPath = 'comments/' + root.id;
  assert.equal(root.imageUrls.length, 2);
  const profile = await request('users/' + guest.userId + '/comments');
  assert.deepEqual(profile.find(c => c.id === root.id).imageUrls, root.imageUrls);
  const reply = await request('comments', author, {
    ...params, parentCommentId: root.id, content: 'Ответ', imageUrls: Array(5).fill(sample)
  });
  assert.equal(reply.imageUrls.length, 5);
  await put(commentPath, moderator, { content: 'Чужое', imageUrls: [] }, 403);
  const saved = await put(commentPath, guest, { content: 'Без замены фото' });
  assert.deepEqual(saved.imageUrls, root.imageUrls);
  const updated = await put(commentPath, guest, upload({ ...params, imageUrls: ['upload', root.imageUrls[0]] }, file));
  await checkImage(root.imageUrls[1], 404);
  assert.equal(updated.imageUrls[1], root.imageUrls[0]);
  await remove(commentPath, moderator);
  const [deleted] = await request('comments/post/' + post.id);
  assert(deleted.isDeleted);
  assert.deepEqual(deleted.imageUrls, []);
  assert.deepEqual(deleted.replies[0].imageUrls, reply.imageUrls);
  for (const url of updated.imageUrls) await checkImage(url, 404);
  const leaf = await request('comments', author, { ...params, imageUrls: [sample] });
  await remove('comments/' + leaf.id, author);
  await checkImage(leaf.imageUrls[0], 404);
  const ten = await request('posts', author, { ...fields, imageUrls: Array(10).fill(sample) });
  assert.equal(ten.imageUrls.length, 10);
  const cleared = await put('posts/' + ten.id, author, { ...fields, imageUrls: [] });
  assert.equal(cleared.imageUrl, null);
  assert.deepEqual(cleared.imageUrls, []);
  await checkImage(ten.imageUrls[0], 404);
  await remove('posts/' + ten.id, author);
  console.log('✓ Фотографии в постах, комментариях и ответах, порядок, лимиты, модерация');

  await stop();
  await start();
  assert.deepEqual((await request(path)).imageUrls, edit.imageUrls);
  assert.deepEqual((await request('comments/' + reply.id)).imageUrls, reply.imageUrls);
  const remaining = [...edit.imageUrls, ...reply.imageUrls];
  for (const url of remaining) await checkImage(url, 200);
  await remove(path, moderator);
  for (const url of remaining) await checkImage(url, 404);
  console.log('✓ Сохранность галерей после перезапуска и удаление файлов вместе с обсуждением');
}

async function test() {
  if (!existsSync(dll)) {
    execFileSync('dotnet', ['build', join(__dirname, 'src', 'RedditClone.API'), '-c', 'Release',
      '--artifacts-path', join(dir, 'build'), '--nologo'], { windowsHide: true, stdio: 'inherit' });
  }
  await start();
  assert.deepEqual(await request('health'), { status: 'ok' });
  const owner = await account('developer');
  const author = await account('reader');
  const mod = await account('curator');
  const guest = await account('member');
  await request('auth/login', null, { username: 'demo', password }, 401);
  await request('auth/login', null, { username: 'reader', password: 'wrong' }, 401);
  await request('auth/register', null, { username: 'Reader', email: 'new@example.com', password }, 400);
  await request('auth/register', null, { username: 'another', email: 'READER@example.com', password }, 400);
  await request('auth/register', null, { username: ' ', email: 'invalid', password: '' }, 400);
  await request('auth/me', null, undefined, 401);
  assert.equal((await request('auth/me', author)).id, author.userId);
  const avatar = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
  const self = await put('users/me', author, { bio: '  Привет! ', avatarUrl: avatar });
  assert.equal(self.bio, 'Привет!');
  assert.equal((await request('users/' + author.userId)).isMe, false);
  assert.equal((await fetch(origin + self.avatarUrl)).headers.get('content-type'), 'image/png');
  console.log('✓ Регистрация, вход, публичный профиль и загрузка аватара');

  const group = await request('communities', owner, { name: 'design', title: 'Дизайн' });
  const other = await request('communities', owner, { name: 'books', title: 'Книги' });
  const route = 'communities/' + group.id;
  await request('communities', author, { name: 'DESIGN', title: 'Дубль' }, 400);
  await put(route, guest, { title: 'Чужое' }, 403);
  const updated = await put(route, owner, { title: 'Иллюстрация', rules: 'Соблюдайте правила' });
  assert.equal(updated.rules, 'Соблюдайте правила');
  assert.equal(updated.isOwner, true);
  await request('posts?feed=subscribed', null, undefined, 401);
  assert.deepEqual(await request('posts?feed=subscribed', guest), []);
  await request(route + '/subscribe', guest, {});
  await request('communities/' + other.id + '/subscribe', guest, {});
  assert.equal((await request('communities', guest)).filter(c => c.isSubscribed).length, 2);
  assert.equal((await request(route)).subscriberCount, 1);
  assert.equal((await request(route, guest)).isSubscribed, true);
  console.log('✓ Настройки и независимые подписки');

  const postBody = { title: 'Первый рисунок', communityId: group.id, content: 'Карандаш', imageUrl: avatar, linkUrl: 'https://example.com' };
  await request('posts', null, postBody, 401);
  await request('posts', author, { ...postBody, title: ' ' }, 400);
  await request('posts', author, { ...postBody, linkUrl: 'javascript:void(0)' }, 400);
  await request('posts', author, { ...postBody, imageUrl: 'data:image/png;base64,YSB0ZXh0' }, 400);
  const post = await checkUpdates(() => request('posts', author, postBody));
  assert.deepEqual(post.imageUrls, [post.imageUrl]);
  const postPath = 'posts/' + post.id;
  const second = await request('posts', author, { title: 'Роман', communityId: other.id });
  assert.equal((await fetch(origin + post.imageUrl)).status, 200);
  assert.equal(post.canEdit, true);
  await put(postPath, owner, postBody, 403);
  await remove(postPath, guest, 403);
  const edit = await put(postPath, author, { ...postBody, title: 'Акварель', imageUrl: post.imageUrl });
  assert.equal(edit.authorId, author.userId);
  assert.equal(edit.imageUrl, post.imageUrl);
  assert.deepEqual(ids(await request('posts?q=' + encodeURIComponent('АКВАРЕЛЬ'))), [post.id]);
  assert.deepEqual(ids(await request('posts?feed=subscribed', guest)), [second.id, post.id]);
  await request('communities/' + other.id + '/subscribe', guest, {});
  assert.deepEqual(ids(await request('posts?feed=subscribed', guest)), [post.id]);
  assert.deepEqual(ids(await request(route + '/posts')), [post.id]);
  await request(postPath + '/save', guest, {});
  assert.deepEqual(ids(await request('posts?feed=saved', guest)), [post.id]);
  assert.deepEqual(ids(await request('posts?feed=saved', author)), []);
  console.log('✓ Лента подписок, публикации, файлы, поиск и закладки');

  const vote = (user, value, status) => request('votes/post/' + post.id, user, { value }, status);
  await vote(null, 1, 401);
  await vote(guest, 99, 400);
  await vote(guest, 0, 400);
  assert.deepEqual(await vote(guest, 1), { score: 1, userVote: 1 });
  assert.deepEqual(await vote(guest, -1), { score: -1, userVote: -1 });
  assert.deepEqual(await vote(guest, -1), { score: 0, userVote: 0 });
  await Promise.all([vote(guest, 1), vote(owner, 1)]);
  const popular = await request('posts?sort=popular&limit=1', guest);
  assert.equal(popular[0].id, post.id);
  assert.equal(popular[0].score, 2);
  assert.equal(popular[0].userVote, 1);
  await Promise.all([vote(author, 1), vote(author, 1)]);
  assert.equal((await request(postPath)).score, 2);
  console.log('✓ Смена и отмена голоса, одновременные голоса, сортировка');

  const comment = (user, content, parentCommentId, postId = post.id, status) =>
    request('comments', user, { postId, parentCommentId, content }, status);
  const root = await comment(guest, 'Первый комментарий');
  const reply = await comment(owner, 'Ответ', root.id);
  const nested = await comment(author, 'Ещё ответ', reply.id);
  const thread = () => request('comments/post/' + post.id, guest);
  await comment(guest, 'Не к тому посту', root.id, second.id, 400);
  await comment(guest, ' ', root.id, post.id, 400);
  await request('votes/comment/' + reply.id, guest, { value: 1 });
  assert.equal((await thread())[0].replies[0].userVote, 1);
  assert.equal((await request(postPath)).commentCount, 3);
  assert.equal((await request('users/' + guest.userId + '/comments')).length, 1);
  await put('comments/' + reply.id, guest, { content: 'Чужой ответ' }, 403);
  await put('comments/' + nested.id, author, { content: 'Отредактировано' });
  assert.equal((await thread())[0].replies[0].replies[0].content, 'Отредактировано');
  await remove('comments/' + root.id, mod, 403);
  await request(route + '/moderators', guest, { username: mod.username }, 403);
  const team = await request(route + '/moderators', owner, { username: mod.username });
  assert.deepEqual(ids(team), [mod.userId]);
  assert.equal((await request(route, mod)).canModerate, true);
  assert.equal((await request(postPath, mod)).canDelete, true);
  assert.equal((await request(postPath, mod)).canEdit, false);
  await remove('posts/' + second.id, mod, 403);
  await remove('comments/' + root.id, mod);
  const tombstone = (await thread())[0];
  assert.equal(tombstone.isDeleted, true);
  assert.equal(tombstone.author, null);
  assert.equal(tombstone.content, '');
  assert.equal(tombstone.replies[0].id, reply.id);
  assert.equal((await request(postPath)).commentCount, 2);
  await request('votes/comment/' + root.id, guest, { value: 1 }, 404);
  await remove(route + '/moderators/' + mod.userId, owner);
  await remove(postPath, mod, 403);
  console.log('✓ Ветки обсуждений, права владельца, назначение и отзыв модератора');

  const chain = [await comment(author, 'Начало ветки', null, second.id)];
  for (let i = 1; i <= 16; i++) {
    chain.push(await comment(author, 'Ответ ' + i, chain.at(-1).id, second.id));
  }
  await comment(author, 'Лишний уровень', chain.at(-1).id, second.id, 400);
  const fullThread = () => request('comments/post/' + second.id);
  let node = (await fullThread())[0];
  for (const item of chain) {
    assert.equal(node.id, item.id);
    node = node.replies[0];
  }
  assert.equal(node, undefined);
  for (const item of chain) await remove('comments/' + item.id, author);
  assert.deepEqual(await fullThread(), []);
  console.log('✓ Ветка из 16 ответов, ограничение глубины и очистка удалённых родителей');

  await checkGallery(group.id, author, guest, owner, avatar);
  await checkImage(self.avatarUrl, 200);
  assert.equal((await request(route, guest)).isSubscribed, true);
  assert.equal((await request(postPath, guest)).isSaved, true);
  assert.equal((await request('auth/me', author)).id, author.userId);
  await remove(postPath, owner);
  await request(postPath, author, undefined, 404);
  assert.equal((await fetch(origin + post.imageUrl)).status, 404);
  assert.deepEqual(await request('posts?feed=saved', guest), []);
  assert.equal((await request('users/' + author.userId)).postCount, 1);
  await remove('posts/' + second.id, author);
  console.log('✓ Повторный запуск и удаление поста с изображением, голосами и ответами');
  console.log('Проверено запросов API:', checks);
}

test().catch(error => {
  console.error(error);
  process.exitCode = 1;
}).finally(async () => {
  await stop();
  // Убираем только каталог, созданный mkdtempSync для этого запуска.
  if (dirname(resolve(dir)) === resolve(tmpdir()) && /^RedditClone-test-[a-zA-Z0-9]{6}$/.test(basename(dir))) {
    rmSync(dir, { recursive: true, force: true, maxRetries: 4, retryDelay: 200 });
  }
});
